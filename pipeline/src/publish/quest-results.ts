import { isMoney, unitsOf } from "../rules/money.ts";
import type { Action, Node, Quest, RewardSet } from "../../../contract/generated/snapshot.ts";
import { paidBy } from "../rules/quest-rewards.ts";
import type { QuestRun } from "../rules/quest-run.ts";
import { isRuin } from "../rules/standings.ts";
import type { CastLink, Link, QuestNote, QuestReward } from "./document.ts";
import { amountOf, grouped, oneOf } from "./numbers.ts";
import { note, type QuestFacts } from "./quest-facts.ts";
import type { StepReader, Task } from "./quest-steps.ts";
import { type Move, NO_GRAPH, type OtherEnd, type QuestScene } from "./quest-ways.ts";
import { listed, shownText, unique } from "./text.ts";
import { type TradeChange, tradeText } from "./trade.ts";

/** What a player notices of a way, to compare it with another one. */
export interface Result {
  readonly isLost: boolean;
  readonly gains: ReadonlyMap<string, QuestReward>;
  readonly changes: readonly QuestNote[];
  /** The achievements of the platform, by the names that the game gives them. */
  readonly awards: readonly string[];
  /** What the journal says at the end. */
  readonly closing: readonly string[];
  /** The stages of the quest that it goes through. */
  readonly phases: ReadonlySet<number>;
  /** The numbers of the rewards that the quest gives. */
  readonly sets: ReadonlySet<number>;
  readonly tasks: readonly Task[];
}

/** How much a way changes what factions and people think of the player, by their ids. */
export interface StandingChanges {
  /** The game shows some of these to nobody. */
  readonly factions: ReadonlyMap<string, number>;
  readonly people: ReadonlyMap<string, number>;
}
export function standingBy(
  moves: readonly Move[],
  quest: Pick<Quest, "id" | "objects">,
): StandingChanges {
  const [factions, people] = [new Map<string, number>(), new Map<string, number>()];
  const rate = (found: Map<string, number>, id: string | undefined, by: number): void => {
    if (id !== undefined) found.set(id, (found.get(id) ?? 0) + by);
  };
  for (const event of moves.flatMap(({ events }) => events)) {
    if (event.kind === "rewards" && event.questId === quest.id)
      for (const paid of paidBy(quest, event.set)) {
        if (paid.kind === "faction") rate(factions, paid.faction.id, paid.amount);
        if (paid.kind === "person") for (const { id } of paid.people) rate(people, id, paid.amount);
      }
    if (event.kind === "action" && event.action.kind === "changeFactionStanding")
      rate(factions, event.action.subjects[0]?.id, event.action.amount ?? 0);
  }
  return { factions, people };
}

/** Works out what a player gains and loses by a way. */
/** The money and the XP of one end. */
export interface Pay {
  readonly coins: number;
  readonly experience: number;
}
export class ResultReader {
  readonly #quest: Quest;

  constructor(
    private readonly facts: QuestFacts,
    private readonly scene: QuestScene,
    private readonly steps: StepReader,
  ) {
    this.#quest = scene.quest;
  }

  /** The ends of the quest that none of these results is about, each by the move that leads there. */
  otherEnds(shown: readonly Result[]): OtherEnd[] {
    const { quest } = this.scene;
    const awards = new Set(shown.flatMap((one) => one.awards));
    const told = new Set(shown.flatMap(({ closing }) => closing));
    return [
      ...this.facts
        .achievementsAbout(quest)
        .filter(({ name }) => !awards.has(name))
        .map(({ name, check }) => ({
          isIt: ({ run }: Move) => this.facts.achievements(run, quest).includes(name),
          about: this.scene.rules.namesIn(check, { key: "", quest, graph: NO_GRAPH }),
        })),
      ...this.#endLines(told).map((line) => ({
        isIt: ({ events }: Move) => this.steps.journal(events, true).includes(line),
        about: null,
      })),
      ...this.#endSets(new Set(shown.flatMap(({ sets }) => [...sets]))),
    ];
  }

  /** The ends that hand over rewards which none of the others gives. */
  #endSets(known: ReadonlySet<number>): OtherEnd[] {
    const { quest } = this.scene;
    return ["succeeded", "failed"].flatMap((state) =>
      this.#endSteps(state).flatMap(({ kind, questPart }) => {
        const number = questPart?.rewardSet;
        if (kind !== "giveRewards" || number == null || known.has(number)) return [];
        return [
          {
            isIt: ({ events }: Move) =>
              events.some(
                (event) =>
                  event.kind === "rewards" &&
                  event.questId === quest.id &&
                  event.set.number === number,
              ),
            about: null,
            isLost: state === "failed",
          },
        ];
      }),
    );
  }

  /** What the journal says at ends that none of these lines tells about. */
  #endLines(told: ReadonlySet<string>): string[] {
    const lines = this.#endSteps("succeeded").flatMap(({ kind, questPart }) => {
      if (kind !== "addJournalEntry") return [];
      const line = this.steps.said(this.scene.rules.object(questPart)?.journalEntry ?? null);
      return line === null || told.has(line) ? [] : [line];
    });
    return [...new Set(lines)];
  }

  /** What happens together with an end, before the player has anything to say again. */
  #endSteps(state: string): Action[] {
    const { rules, talks, quest } = this.scene;
    const scopes = [
      ...(quest.graph === null ? [] : [{ key: `quest ${quest.id}`, quest, graph: quest.graph }]),
      ...talks,
    ];
    return scopes.flatMap(({ graph }) => {
      const ends = ({ actions }: Node) =>
        actions.some(
          (action) =>
            action.kind === "setQuestState" &&
            action.value === state &&
            (action.questPart?.quest.id ?? quest.id) === quest.id &&
            rules.canHappen(action),
        );
      // Between the line and the end, the player has nothing to say any more.
      const around = (start: Node, isBack: boolean): Node[] => {
        const seen = new Set([start]);
        for (const node of seen)
          for (const { from, to } of graph.edges)
            if ((isBack ? to : from) === node.id) {
              const next = graph.nodes.find(({ id }) => id === (isBack ? from : to));
              if (next !== undefined && next.replies.length === 0) seen.add(next);
            }
        return [...seen];
      };
      return graph.nodes.flatMap((node) => {
        const own = node.actions.filter(
          (action) =>
            (action.kind === "addJournalEntry" || action.kind === "giveRewards") &&
            rules.canHappen(action),
        );
        // The game can also write the line once the quest is over.
        const isAfter = around(node, true).some(
          ({ id, trigger }) =>
            trigger?.kind === "questState" &&
            trigger.questPart?.quest.id === quest.id &&
            graph.edges.some(
              ({ from, port }) =>
                from === id && port === (state === "succeeded" ? "On Succeed" : "On Fail"),
            ),
        );
        const isAtEnd =
          own.length > 0 && (isAfter || [...around(node, false), ...around(node, true)].some(ends));
        return isAtEnd ? own : [];
      });
    });
  }

  result(moves: readonly Move[], from: QuestRun): Result {
    const events = moves.flatMap((move) => move.events);
    const last = moves.at(-1)?.run ?? from;
    return {
      isLost: last.stateOf(this.#quest.id) === "failed",
      gains: this.gains(moves),
      changes: this.#changes(moves, last),
      awards: this.facts.achievements(last, this.#quest),
      closing: this.steps.journal(
        (moves.at(-1)?.events ?? []).filter((e) => e.kind !== "journal" || e.task === null),
        true,
      ),
      phases: new Set(
        events.flatMap((event) =>
          event.kind === "phase" && event.questId === this.#quest.id ? [event.phase] : [],
        ),
      ),
      sets: new Set(
        events.flatMap((event) =>
          event.kind === "rewards" && event.questId === this.#quest.id ? [event.set.number] : [],
        ),
      ),
      tasks: this.steps.tasks(moves.slice(1), moves[0]?.run ?? from, moves[0]?.events ?? []),
    };
  }

  gains(moves: readonly Move[]): Map<string, QuestReward> {
    const { context } = this.facts;
    const { coins, experience, items } = this.paid(moves);
    const standing = new Map<string, number>();
    const rate = (name: string | null, by: number) => {
      if (name !== null) standing.set(name, (standing.get(name) ?? 0) + by);
    };
    const { factions, people } = standingBy(moves, this.#quest);
    for (const [id, by] of factions) {
      const row = context.loaded.rows.faction.get(id);
      rate(row?.shownToPlayer === true ? shownText(row.name) : null, by);
    }
    for (const [id, by] of people) rate(this.facts.nameOf(id), by);
    const { steps } = context.loaded.rules.standings;
    const gains: QuestReward[] = [
      ...this.pay([{ coins, experience }]),
      ...[...items.values()].map(({ link, count }) => ({
        text: amountOf(link.name, count),
        item: link,
        standing: null,
      })),
      ...[...standing].flatMap(([name, by]) =>
        by === 0
          ? []
          : [
              {
                text: isRuin(steps, by)
                  ? `Reputation with ${name} down to ${steps[0]!.name}`
                  : `${by > 0 ? "+" : ""}${grouped(by)} reputation with ${name}`,
                item: null,
                standing: { faction: name, by },
              },
            ],
      ),
      ...this.tradeIn(moves).map((change) => ({
        text: tradeText(change),
        item: null,
        standing: null,
      })),
    ];
    return new Map(gains.map((gain) => [gain.text, gain]));
  }

  /** Money and XP over several ends, as far as each of them brings some. */
  pay(ends: readonly Pay[]): QuestReward[] {
    const [coins, experience] = [ends.map((one) => one.coins), ends.map((one) => one.experience)];
    return [
      ...(coins.every((count) => count > 0) ? [this.facts.coins(coins)] : []),
      ...(experience.every((count) => count > 0)
        ? [{ text: `${oneOf(experience)} XP`, item: null, standing: null }]
        : []),
    ];
  }

  /** What the moves hand over. */
  paid(moves: readonly Move[]): Pay & {
    readonly items: ReadonlyMap<string, { readonly link: Link; readonly count: number }>;
  } {
    const { context } = this.facts;
    let coins = 0;
    let experience = 0;
    const items = new Map<string, { link: Link; count: number }>();
    const give = (id: string, count: number): void => {
      const link = context.link(id);
      const { rows } = context.loaded;
      const row = rows.item.get(id);
      if (row !== undefined && isMoney(row)) coins += count * unitsOf(rows, id);
      else if (link !== null && rows.item.get(id)?.questItem !== true)
        items.set(id, { link, count: (items.get(id)?.count ?? 0) + count });
    };
    const reward = (set: RewardSet): void => {
      for (const paid of paidBy(this.#quest, set))
        switch (paid.kind) {
          case "money":
            coins += paid.amount;
            break;
          case "experience":
            experience += paid.amount;
            break;
          case "items":
            for (const { ref, count } of paid.items) give(ref.id, count);
            break;
          case "person":
          case "faction":
            // `standingBy` adds them to what the steps change.
            break;
        }
    };
    for (const move of moves)
      for (const event of move.events) {
        if (event.kind === "rewards" && event.questId === this.#quest.id) reward(event.set);
        if (event.kind !== "action") continue;
        const { kind, who, subjects, amount } = event.action;
        if (kind === "giveItem" && who?.role === "player")
          for (const { id } of subjects) give(id, Math.max(amount ?? 1, 1));
        if (kind === "changeMoney" && who?.role === "player") coins += Math.max(amount ?? 0, 0);
        if (kind === "giveExperience" && who?.role === "player") experience += amount ?? 0;
      }
    return { coins, experience, items };
  }

  /** What happens to the prices and the goods of merchants. */
  tradeIn(moves: readonly Move[]): TradeChange[] {
    const changes = moves.flatMap(({ events }) =>
      events.flatMap((event) => {
        if (event.kind !== "action" || event.action.value !== "True") return [];
        const { kind, subjects, name } = event.action;
        const id = subjects[0]?.id ?? "";
        if (kind === "switchDiscount") return this.facts.prices(id);
        return kind === "switchShopStock" ? this.facts.newStock(id, name) : [];
      }),
    );
    return unique(changes, (change) => tradeText(change));
  }

  /** What else is different afterwards. */
  #changes(moves: readonly Move[], last: QuestRun): QuestNote[] {
    const { facts } = this;
    const lines = new Map<string, QuestNote>();
    const add = (line: QuestNote) => lines.set(line.text, line);
    const killed = new Map<string, CastLink | null>();
    for (const [at, { events, act }] of moves.entries()) {
      for (const event of events) {
        if (event.kind === "state" && event.questId !== this.#quest.id) {
          const link = facts.link(facts.context.loaded.rows.quest.get(event.questId));
          if (link !== null && event.state === "failed")
            add(note(`The quest "${link.name}" fails.`));
        }
        if (event.kind !== "action") continue;
        const { kind } = event.action;
        if (kind === "startFight" && at === 0 && act.kind === "talk") {
          const who = this.steps.stepOf(moves[0]!, last, null).people[0];
          add(
            who === undefined
              ? note("It comes to a fight.")
              : note(`${who.name} attacks you.`, [who.page]),
          );
        }
        if (kind === "kill") {
          const dead = this.steps.dead(
            this.scene.rules.peopleIn(event.action.who, event.scope.quest),
          );
          for (const { name, page } of dead) killed.set(name, page);
        }
      }
    }
    if (killed.size > 0) {
      const whose = [...killed.keys()];
      const text = `${listed(whose, "and")} ${killed.size > 1 ? "die" : "dies"}.`;
      add(note(text, [...killed.values()], { kind: "death", whose }));
    }
    return [...lines.values()];
  }
}

const textsOf = ({ changes }: Result): string[] => changes.map(({ text }) => text);

/**
 * Whether a way misses something that the main one has. What only adds something is no choice, and neither is a
 * shorter way to the same end.
 */
export function isApart(main: Result, other: Result): boolean {
  if (other.isLost !== main.isLost) return true;
  const misses = <T>(one: Iterable<T>, two: Iterable<T>) => {
    const has = new Set(two);
    return [...one].some((entry) => !has.has(entry));
  };
  return (
    misses(main.gains.keys(), other.gains.keys()) ||
    misses(main.awards, other.awards) ||
    misses(main.closing, other.closing) ||
    misses(textsOf(main), textsOf(other))
  );
}

export const keyOfResult = ({ isLost, gains, changes, awards, closing }: Result): string =>
  JSON.stringify([
    isLost,
    [...gains.keys()].sort(),
    changes.map(({ text }) => text).sort(),
    [...awards].sort(),
    [...closing].sort(),
  ]);
