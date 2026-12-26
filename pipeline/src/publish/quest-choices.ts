import type { Action, Check, Graph, Quest } from "../../../contract/generated/snapshot.ts";
import type { QuestRun } from "../rules/quest-run.ts";
import type {
  CountedTalk,
  QuestAfter,
  QuestDeed,
  QuestNote,
  QuestOption,
  QuestStep,
} from "./document.ts";
import { note, type QuestFacts } from "./quest-facts.ts";
import { isApart, keyOfResult, type Result, type ResultReader } from "./quest-results.ts";
import { plural, type StepReader } from "./quest-steps.ts";
import {
  asksForQuest,
  costOfMove,
  isOver,
  isUnskilled,
  type Move,
  nameOfMove,
  type OtherEnd,
  type QuestScene,
  QuestWays,
  type Way,
} from "./quest-ways.ts";
import { listed, said, unique } from "./text.ts";
import { UNNAMED } from "./unnamed.ts";

export type Talk = Extract<Move["act"], { readonly kind: "talk" }>;

export interface Alternative {
  readonly move: Move;
  readonly way: Way;
  readonly result: Result;
  /** Other moves with the same result. */
  readonly same: readonly Move[];
  /** Where it begins and what has to come before, for an end that lies on no way beside the main one. */
  readonly early?: { readonly from: QuestRun; readonly text: string | null };
  /** The deaths that open it, each with the easiest talk after it. */
  readonly kills?: readonly Kill[];
}
interface Kill {
  readonly people: readonly string[];
  readonly move: Move;
}

/** What someone gives or changes when a player talks to them after the end. */
export interface LaterTalk {
  readonly people: QuestAfter["people"];
  /** What it does to the prices and the goods of merchants. */
  readonly trade: readonly string[];
  /** Null when the trade is all that it changes. */
  readonly payment: QuestAfter | null;
}

const repliesOf = ({ act }: Move): readonly string[] => (act.kind === "talk" ? act.replies : []);

/** What tells one end from another, whatever a player gets for it. */
const keyOfEnd = (result: Result): string => keyOfResult({ ...result, gains: new Map() });

/** A good end that the page shows, with the reply that leads there. */
interface End {
  readonly way: Way;
  readonly run: QuestRun;
  readonly label: string;
}

/** Finds where a player can go another way, and words what they can say or do there. */
export class ChoiceReader {
  readonly #quest: Quest;
  /** The moves that do the same as the move of the main way at that number. */
  readonly #equal = new Map<number, Move[]>();
  /** Everyone whose death the search knows, alone or as a group. */
  readonly deaths: readonly (readonly string[])[];

  constructor(
    private readonly facts: QuestFacts,
    private readonly ways: QuestWays,
    private readonly start: Way,
    private readonly steps: StepReader,
    private readonly results: ResultReader,
    scene: QuestScene,
  ) {
    this.#quest = scene.quest;
    this.deaths = scene.happenings.flatMap((act) => (act.kind === "death" ? [act.people] : []));
  }

  /**
   * The ways that lead elsewhere than the main one, by the move of the main way in whose place they come. A
   * way that is open for long stands where it is open for the last time.
   */
  choices(main: Way, runs: readonly QuestRun[]): Map<number, Alternative[]> {
    const found = new Map<number, Alternative[]>();
    this.#equal.clear();
    const seen = new Set<string>();
    for (let at = main.moves.length - 1; at >= 0; at--) {
      const run = runs[at];
      const own = main.moves[at];
      if (run === undefined || own === undefined) continue;
      const rest = this.results.result(main.moves.slice(at), run);
      const open = this.ways
        .movesFrom(run)
        .flatMap((move) => (move === own ? [] : (this.#follow(move, run) ?? [])));
      const options: Alternative[] = [];
      const later = new Set<string>();
      for (const option of this.#withoutAsides(open, run)) {
        const { move, result } = option;
        const name = nameOfMove(move);
        // What a player can still do for the same result later on stands there.
        const same = `${keyOfScope(move) ?? name}\n${keyOfResult(result)}`;
        if (seen.has(name) || seen.has(same)) continue;
        // Replies in one conversation rule each other out. What else only adds something is no choice.
        const isSameTalk = keyOfScope(move) !== null && keyOfScope(move) === keyOfScope(own);
        if (!this.#leadsOn(move, run)) continue;
        if (!isApart(rest, result) && !(isSameTalk && isApart(result, rest))) {
          const task = this.steps.taskOf(own, run)?.title;
          // Whoever does another task first still has this one to do. That is an order and no other way.
          const isInstead =
            !option.way.moves.slice(1).some((later) => nameOfMove(later) === nameOfMove(own)) &&
            !result.tasks.some(({ step: { title } }) => title === task);
          if (task !== undefined && isInstead)
            this.#equal.set(at, [...(this.#equal.get(at) ?? []), move]);
          continue;
        }
        options.push(option);
        later.add(name).add(same);
      }
      for (const one of later) seen.add(one);
      // The ways to one result are one option. The easiest stands first.
      const apart = new Map<string, Alternative>();
      for (const option of options.toSorted(byEase)) {
        const key = keyOfResult(option.result);
        if (options.some((other) => isLessDeadly(other, option))) continue;
        const known = apart.get(key);
        apart.set(
          key,
          known === undefined ? option : { ...known, same: [...known.same, option.move] },
        );
      }
      if (apart.size > 0) found.set(at, [...apart.values()]);
    }
    return found;
  }

  /** Whether a move does a task, ends a stage or ends the quest, and not only prepares something. */
  #leadsOn(move: Move, from: QuestRun): boolean {
    const { id } = this.#quest;
    return (
      move.run.stateOf(id) !== from.stateOf(id) ||
      move.run.phaseOf(id) !== from.phaseOf(id) ||
      move.events.some((event) => event.kind === "objective" && event.questId === id)
    );
  }

  /** Nobody chooses to fail a check, and what a player does for another quest is told there. */
  #isFair({ needs, act }: Move): boolean {
    const owner = act.kind === "death" ? null : act.scope.quest;
    if (owner !== null && owner.id !== this.#quest.id && this.facts.link(owner) !== null)
      return false;
    const isFailing = needs.some(isUnskilled);
    const isForeign = asksForQuest(needs);
    const isTimed = act.kind === "trigger" && act.node.trigger?.kind === "time";
    return !isFailing && !isForeign && !isTimed;
  }

  /** Whether a step asks for something that another way to the same result doesn't. */
  hasOtherNeeds(main: Way, at: number): boolean {
    const own = main.moves[at];
    const from = at === 0 ? this.start.run : main.moves[at - 1]?.run;
    if (own === undefined || from === undefined) return false;
    const needs = this.facts.conditions(own.needs, (check) =>
      this.ways.standingsFor(from, own, check),
    );
    return needs.length > 0 && this.options(main, at, []).some(({ ways }) => ways.length > 1);
  }

  /**
   * A step with its options. What a player can do in several places stands where most of it is, and the rest
   * says where else.
   */
  withOptions(step: QuestStep, main: Way, at: number, others: readonly Alternative[]): QuestStep {
    const from = at === 0 ? this.start.run : main.moves[at - 1]?.run;
    const options = this.options(main, at, others);
    const spots = [main.moves[at], ...others.map(({ move }) => move)].flatMap((move) =>
      move === undefined || from === undefined ? [] : [this.steps.stepOf(move, from, null)],
    );
    const byPlace = [...Map.groupBy(spots, ({ place }) => place?.name)];
    const [, [most] = []] = byPlace.toSorted(([, a], [, b]) => b.length - a.length)[0] ?? [];
    const isAnywhere = step.people.length === 0 && byPlace.length > 1 && most != null;
    const own = isAnywhere
      ? { ...step, place: most.place, spots: most.spots, unconfirmed: most.unconfirmed }
      : step;
    return {
      ...own,
      // Each way says what it needs.
      conditions: [],
      choice: {
        options: options.map((option) => ({
          ...option,
          ways: option.ways.map((way) => {
            const isThere = way.place?.name === own.place?.name;
            return {
              ...way,
              place: isThere ? null : way.place,
              unconfirmed: isThere || own.unconfirmed !== null ? null : way.unconfirmed,
            };
          }),
        })),
      },
    };
  }

  options(main: Way, at: number, others: readonly Alternative[]): QuestOption[] {
    const own = main.moves[at];
    const from = at === 0 ? this.start.run : main.moves[at - 1]?.run;
    if (own === undefined || from === undefined) return [];
    const way = { moves: main.moves.slice(at), run: main.run };
    const all: Alternative[] = [
      {
        move: own,
        way,
        result: this.results.result(way.moves, from),
        same: this.#equal.get(at) ?? [],
      },
      ...others,
    ];
    return this.#optionsOf(all, from, false).map((option, index) => {
      const one = all[index];
      if (one === undefined || one.early !== undefined) return option;
      return {
        ...option,
        counted: option.counted === null ? null : this.#withLimit(option.counted, one, from),
        outcome: [...option.outcome, ...this.#gainsForDeaths(one, from)],
      };
    });
  }

  /** The results of a step that a player also gets with a reply that only someone's death opens. */
  afterDeaths(main: Way, at: number, others: readonly Alternative[]): Alternative[] {
    const own = main.moves[at];
    const from = at === 0 ? this.start.run : main.moves[at - 1]?.run;
    if (from === undefined || own?.act.kind !== "talk") return [];
    // Two replies that lead to one state stay apart here.
    const repliesIn = (run: QuestRun) => [...this.ways.repliesAt(run, own, 0).values()].flat();
    const known = new Set(repliesIn(from).map(nameOfMove));
    const wanted = new Set(
      [
        this.results.result(main.moves.slice(at), from),
        ...others.flatMap((one) => (one.early === undefined ? [one.result] : [])),
      ].map(keyOfResult),
    );
    const found = new Map<string, Alternative & { readonly kills: Kill[] }>();
    const told = new Set(
      others.flatMap(({ move, same }) =>
        [move, ...same].flatMap(({ act }) => (act.kind === "death" ? [act.people.join()] : [])),
      ),
    );
    for (const people of this.deaths) {
      if (told.has(people.join()) || people.every((id) => from.isDead(id))) continue;
      if (this.#endsQuest(people, from)) continue;
      const [run] = from
        .after((one) => {
          one.happens({ kind: "death", people });
        })
        .map((one) => one.run);
      if (run === undefined) continue;
      const seen = new Set<string>();
      for (const move of repliesIn(run).toSorted((a, b) => costOfMove(a) - costOfMove(b))) {
        // What a player adds after the same words is no other way.
        const isLonger = own.act.replies.every((reply, index) => repliesOf(move)[index] === reply);
        if (known.has(nameOfMove(move)) || isLonger) continue;
        const result = this.results.result([move], run);
        const key = keyOfResult(result);
        if (!wanted.has(key) || seen.has(key)) continue;
        seen.add(key);
        const same = found.get(key);
        if (same !== undefined) same.kills.push({ people, move });
        else
          found.set(key, {
            move,
            way: { moves: [move], run: move.run },
            result,
            same: [],
            early: { from: run, text: null },
            kills: [{ people, move }],
          });
      }
    }
    return [...found.values()];
  }

  /** Each death as a deed, with the replies that it opens. */
  #killsOf(kills: readonly Kill[]): QuestDeed[] {
    const alone = kills.flatMap(({ people }) => (people.length === 1 ? people : []));
    return kills
      .toSorted((a, b) => a.people.length - b.people.length)
      .map(({ people, move }): QuestDeed => {
        const leader = people.length > 1 ? people.find((id) => alone.includes(id)) : undefined;
        const name = leader === undefined ? "" : this.#namesOf([leader]);
        const them = this.facts.pronounOf(name, "object");
        const rest = this.#namesOf(people.filter((id) => id !== leader));
        const text = `Everyone with ${them}: ${rest}.`;
        return {
          kind: "kill",
          before: [],
          label: leader === undefined ? this.#namesOf(people) : `${name} and everyone with ${them}`,
          then: repliesOf(move).flatMap((reply) => said(reply) ?? []),
          place: null,
          conditions:
            leader === undefined
              ? []
              : [
                  {
                    kind: "needs",
                    text,
                    short: text,
                    ...UNNAMED,
                    people: this.steps
                      .dead(people.filter((id) => id !== leader))
                      .map(({ name: one }) => one),
                  },
                ],
          pages: this.steps.dead(people).flatMap(({ page }) => page ?? []),
          unconfirmed: null,
        };
      });
  }

  /** How many deaths of a group rule out an ending for which a talk counts the replies. */
  #withLimit(counted: CountedTalk, { move, early }: Alternative, from: QuestRun): CountedTalk {
    if (early !== undefined) return counted;
    const limits = this.deaths.flatMap((people) => {
      if (people.length === 1 || this.#endsQuest(people, from)) return [];
      const most = this.#deathsUntil(people, false, (some) => this.#isOpenAfter(some, move, from));
      if (most === null) return [];
      return most === 1
        ? ` You also can't have killed any ${this.#groupOf(people, 2)}.`
        : ` You also can't have killed more than ${most - 1} ${this.#groupOf(people, most - 1)}.`;
    });
    return { ...counted, rule: `${counted.rule}${limits.join("")}` };
  }

  /** Whether the quest is over once these people are dead, which the page tells as an option. */
  #endsQuest(people: readonly string[], from: QuestRun): boolean {
    return from
      .after((run) => {
        run.happens({ kind: "death", people });
      })
      .some(({ run }) => isOver(run.stateOf(this.#quest.id)));
  }

  /** Whether the same talk still comes to the same after some deaths, with whatever replies. */
  #isOpenAfter(people: readonly string[], move: Move, from: QuestRun): boolean {
    const wanted = keyOfEnd(this.results.result([move], from));
    return this.#endsAfter(people, move, from).some((result) => keyOfEnd(result) === wanted);
  }

  /** What the same talk can come to after some deaths. */
  #endsAfter(people: readonly string[], move: Move, from: QuestRun): Result[] {
    return from
      .after((run) => {
        run.happens({ kind: "death", people });
      })
      .flatMap(({ run }) =>
        this.ways
          .movesFrom(run)
          .filter((one) => keyOfScope(one) === keyOfScope(move))
          .map((one) => this.results.result([one], run)),
      );
  }

  /** What a player gets more for the same reply when some of a group are dead. */
  #gainsForDeaths({ move, way }: Alternative, from: QuestRun): QuestNote[] {
    if (keyOfScope(move) === null || way.moves.length > 1) return [];
    const own = this.results.result([move], from);
    return this.deaths.flatMap((people) => {
      if (people.length === 1 || this.#endsQuest(people, from)) return [];
      const moreAfter = (some: readonly string[]) => {
        const same = this.#endsAfter(some, move, from).find((one) => keyOfEnd(one) === keyOfEnd(own)); // prettier-ignore
        const now = [...(same?.gains.keys() ?? [])].filter((gain) => !own.gains.has(gain));
        const before = [...own.gains.keys()].filter((gain) => same?.gains.has(gain) !== true);
        return now.length === 0 ? null : { now, before };
      };
      const least = this.#deathsUntil(people, true, (some) => moreAfter(some) !== null);
      const more = least === null ? null : moreAfter(people.slice(0, least));
      if (least === null || more === null) return [];
      const { now, before } = more;
      // Two numbers of one thing name it once.
      const tail = now.length === 1 ? (/ .+$/.exec(now[0] ?? "")?.[0] ?? "") : "";
      const less = before.map((gain) => (tail !== "" && gain.endsWith(tail) ? gain.slice(0, -tail.length) : gain)); // prettier-ignore
      const instead = less.length === 0 ? "" : ` instead of ${listed(less, "and")}`;
      const dead = least === 1 ? `one ${this.#groupOf(people, 1)}` : `${least} ${this.#groupOf(people, least)}`; // prettier-ignore
      const pages = this.steps.dead(people).map(({ page }) => page);
      return [
        note(`You get ${listed(now, "and")}${instead} if you've killed at least ${dead}.`, pages),
      ];
    });
  }

  /** The number of deaths in a group that opens or closes something, whoever dies first. Null for none. */
  #deathsUntil(
    people: readonly string[],
    opens: boolean,
    isOpen: (some: readonly string[]) => boolean,
  ): number | null {
    const counts = [people, people.toReversed()].map((order) => {
      const index = order.findIndex((_, at) => isOpen(order.slice(0, at + 1)) === opens);
      return index < 0 ? null : index + 1;
    });
    const known = counts.flatMap((count) => count ?? []);
    if (known.length < counts.length) return null;
    return opens ? Math.max(...known) : Math.min(...known);
  }

  #namesOf(people: readonly string[]): string {
    return listed(
      this.steps
        .dead(people)
        .map(({ name, count }) => (count > 1 ? `${count} ${plural(name)}` : name)),
      "and",
    );
  }

  /** One name for a group whose members share the beginning of theirs, such as `Red Foxes`. */
  #groupOf(people: readonly string[], count: number): string {
    const names = this.steps.dead(people).map(({ name }) => name.split(" "));
    const [first = []] = names;
    const end = first.findIndex((word, at) => names.some((name) => name[at] !== word));
    const shared = end < 0 ? first : first.slice(0, end);
    if (shared.length === 0) return `of ${this.#namesOf(people)}`;
    return count === 1 ? shared.join(" ") : plural(shared.join(" "));
  }

  /** The ways to end the quest at once while nobody has given it to the player yet. */
  early(): { readonly options: readonly QuestOption[]; readonly moves: readonly Move[] } {
    const from = this.ways.begin();
    const byResult = new Map<string, Alternative>();
    const open = this.ways
      .movesFrom(from)
      .filter((move) => move.run.stateOf(this.#quest.id) === "succeeded" && this.#isFair(move));
    for (const move of open.toSorted((a, b) => costOfMove(a) - costOfMove(b))) {
      const result = this.results.result([move], from);
      const key = keyOfResult(result);
      const known = byResult.get(key);
      byResult.set(
        key,
        known === undefined
          ? { move, way: { moves: [move], run: move.run }, result, same: [] }
          : { ...known, same: [...known.same, move] },
      );
    }
    const all = [...byResult.values()];
    return { options: this.#optionsOf(all, from, true), moves: all.map(({ move }) => move) };
  }

  /** What a player can ask for before they accept the quest, such as a better pay. */
  bargains(main: Way): string[] {
    const { ways, start, results } = this;
    const own = start.moves.at(-1);
    if (own === undefined || own.act.kind !== "talk") return [];
    const { scope } = own.act;
    const from = start.moves.at(-2)?.run ?? ways.begin();
    const usual = results.gains([own, ...main.moves]);
    const found = new Map<string, string>();
    for (const move of ways.movesFrom(from).toSorted((a, b) => costOfMove(a) - costOfMove(b))) {
      const { act, run, needs } = move;
      if (act.kind !== "talk" || act.scope.key !== scope.key || !this.#isFair(move)) continue;
      if (run.stateOf(this.#quest.id) !== "started") continue;
      if (!needs.some(({ check, holds }) => holds && check.kind === "trait")) continue;
      // With the same words, the trait pays off later and not by what the player says here.
      if (act.replies.at(-1) === own.act.replies.at(-1)) continue;
      const way = ways.mainWay(run);
      if (way === null) continue;
      const gains = results.gains([move, ...way.moves]);
      const more = [...gains.keys()].filter((key) => !usual.has(key));
      const less = [...usual.keys()].filter((key) => !gains.has(key));
      const words = said(withAmounts(act.replies.at(-1) ?? "", scope.graph));
      const key = [...more, ...less].join();
      if (more.length === 0 || words === null || found.has(key)) continue;
      const asked = this.facts.conditions(needs, () => []).map(({ text }) => ` ${text}`);
      const instead = less.length === 0 ? "" : ` instead of ${listed(less, "and")}`;
      const answer = words.replaceAll('"', "'").replace(/\.$/, "");
      found.set(
        key,
        `You get ${listed(more, "and")}${instead} if you say "${answer}" before you accept.${asked.join("")}`,
      );
    }
    return [...found.values()];
  }

  /** With `isAlone`, each option says all that comes of it, also what the others bring as well. */
  #optionsOf(all: readonly Alternative[], from: QuestRun, isAlone: boolean): QuestOption[] {
    const going = all.filter(({ result }) => !result.isLost);
    const isShared = (has: (result: Result) => boolean) =>
      !isAlone && going.every(({ result }) => has(result));
    const isEnd = ({ move }: Alternative) => isOver(move.run.stateOf(this.#quest.id));
    return all.map((one) => {
      const { move, result, same } = one;
      const alike = [move, ...same].filter(
        (each, index, moves) =>
          index === 0 ||
          each.act.kind !== "talk" ||
          !this.#putsOff(each, moves, one.early?.from ?? from),
      );
      const { isLost } = result;
      const others = all.flatMap((other) => (other === one ? [] : [other.move]));
      const option = {
        ways:
          one.kills !== undefined
            ? this.#killsOf(one.kills)
            : withOneTalk(
                withOneVictim(
                  unique(
                    isAlone
                      ? alike.flatMap((each) =>
                          each.act.kind === "talk"
                            ? [withItsPoint(this.#spoken(each, firstTold(each.act), from))]
                            : this.#deeds(each, from, others, alike),
                        )
                      : alike.flatMap((each) =>
                          this.#deeds(each, one.early?.from ?? from, others, alike),
                        ),
                    ({ kind, label }) => `${kind} ${label}`,
                  ),
                ),
              ),
        ends: isEnd(one) && !all.every(isEnd),
        note: isAlone ? this.#asked(alike) : (one.early?.text ?? null),
        counted: this.#countedOf(move, others),
        answer: null,
        outcome: [
          ...(isLost ? [note("The quest fails.")] : []),
          ...result.changes.filter(
            ({ text }) =>
              isLost || !isShared((other) => other.changes.some((line) => line.text === text)),
          ),
          // Where every end has an achievement of its own, that tells nobody which is which.
          ...(going.some((other) => other.result.awards.length === 0) &&
          result.awards.some((name) => isLost || !isShared((other) => other.awards.includes(name)))
            ? [note("You get a Steam achievement.")]
            : []),
        ],
        changes: [],
        journal: result.closing.filter(
          (line) => isLost || !isShared((other) => other.closing.includes(line)),
        ),
        steps: result.tasks
          .filter(({ phase }) => phase !== null && !isShared((other) => other.phases.has(phase)))
          .map(({ step }) => step),
        rewards: [...result.gains]
          .filter(([key]) => isLost || !isShared((other) => other.gains.has(key)))
          .map(([, gain]) => gain),
      };
      const isPlain =
        option.outcome.length + option.journal.length + option.steps.length === 0 &&
        option.rewards.length === 0;
      if (!isPlain) return option;
      const answer = this.#answerTo(move);
      const answers = all.flatMap((other) => (other === one ? [] : [this.#answerTo(other.move)]));
      return {
        ...option,
        answer: answers.includes(answer) ? null : answer,
        // Nothing else would stand there.
        outcome: !isEnd(one)
          ? [note("The quest goes on.")]
          : answer === null || answers.includes(answer)
            ? [note("The quest ends.")]
            : [],
      };
    });
  }

  /**
   * An end that asks for something that nobody on the main way does, with what that is. The page shows it at
   * the talk that decides about the end. Null when no way leads there.
   */
  endBeside(
    main: Way,
    end: OtherEnd,
  ): { at: number; option: Alternative; titles: readonly string[] } | null {
    const { ways, start } = this;
    const way = ways.wayToEnd(start.run, end);
    const move = way?.moves.at(-1);
    if (way === null || move === undefined) return null;
    const from = way.moves.at(-2)?.run ?? start.run;
    const known = new Set(main.moves.map(nameOfMove));
    // Only what the end can't do without.
    let needed = way.moves.slice(0, -1);
    for (const one of needed) {
      const fewer = needed.filter((other) => other !== one);
      const last = ways.replay(start.run, [...fewer, move]);
      if (last !== null && end.isIt(last)) needed = fewer;
    }
    const before = needed.flatMap((one, index) => {
      if (known.has(nameOfMove(one))) return [];
      const least =
        one.act.kind === "death"
          ? (this.#deathsUntil(one.act.people, true, (people) => {
              const fewer = { ...one, act: { kind: "death" as const, people } };
              const last = ways.replay(start.run, [...needed.with(index, fewer), move]);
              return last !== null && end.isIt(last);
            }) ?? one.act.people.length)
          : null;
      const text = this.#told(one, needed[index - 1]?.run ?? start.run, least);
      return text === null ? [] : [text];
    });
    const same = main.moves.findLastIndex((one) => keyOfScope(one) === keyOfScope(move));
    const titles = needed.flatMap((one, index) =>
      known.has(nameOfMove(one))
        ? []
        : this.steps.tasksOf(one, needed[index - 1]?.run ?? start.run).map(({ title }) => title),
    );
    return {
      titles,
      at: same < 0 ? main.moves.length - 1 : same,
      option: {
        move,
        way: { moves: [move], run: move.run },
        result: this.results.result([move], from),
        same: [],
        early: {
          from,
          text: before.length === 0 ? null : `Before that, ${listed(before, "and")}.`,
        },
      },
    };
  }

  /** The things that a player has to have for all of these talks. */
  #asked(moves: readonly Move[]): string | null {
    const [first = [], ...others] = moves.map(({ needs }) =>
      needs.flatMap(({ check, holds }) =>
        holds !== check.negated && (check.kind === "item" || check.kind === "equipped")
          ? check.subjects.flatMap(({ id }) => this.steps.itemName(id) ?? [])
          : [],
      ),
    );
    const names = [...new Set(first)].filter((name) => others.every((all) => all.includes(name)));
    return names.length === 0 ? null : `You need ${listed(names, "and")} for it.`;
  }

  /** A deed as a part of a sentence. */
  #told(
    move: Move,
    from: QuestRun,
    /** How many of a group have to die. */
    least: number | null,
  ): string | null {
    const { act } = move;
    const { people, place } = this.steps.stepOf(move, from, null);
    const [someone] = people;
    if (act.kind === "death")
      return least === act.people.length
        ? `kill ${this.#namesOf(act.people)}`
        : `kill at least ${least} ${this.#groupOf(act.people, least ?? 2)}`;
    if (act.kind === "talk") {
      const words = this.steps.said(act.replies[0] ?? "");
      if (someone === undefined) return null;
      return words === null
        ? `talk to ${someone.name}`
        : `say "${words.replaceAll('"', "'")}" to ${someone.name}`;
    }
    return place === null ? null : `go to ${place.name}`;
  }

  /** Every good end that the page shows, with the title of the option that leads there. */
  endsOf(main: Way, choices: ReadonlyMap<number, readonly Alternative[]>): End[] {
    const last = Math.max(...choices.keys(), 0);
    const titles = new Map<Move, string>();
    for (const [at, all] of choices)
      for (const [index, { ways, counted }] of this.options(main, at, all).entries()) {
        const move = index === 0 ? main.moves[at] : all[index - 1]?.move;
        const [deed] = ways;
        if (move === undefined || deed === undefined) continue;
        const label = counted?.title ?? deed.label;
        titles.set(move, deed.kind === "kill" ? `Kill ${label}` : label);
      }
    const own = main.moves[last];
    return [
      { way: main, run: main.run, label: (own && titles.get(own)) ?? "" },
      ...[...choices.values()].flat().flatMap(({ move, way, result }) => {
        const run = way.moves.at(-1)?.run;
        return result.isLost || run === undefined
          ? []
          : [{ way, run, label: titles.get(move) ?? "" }];
      }),
    ];
  }

  /** Whether a talk only puts off one of these moves, which do something for the quest at once. */
  #putsOff(talk: Move, moves: readonly Move[], from: QuestRun): boolean {
    return !this.#leadsOn(talk, from) && moves.some((move) => this.#leadsOn(move, from));
  }

  /**
   * How a conversation reaches its result when it counts the replies for each side. The graph compares its
   * own counters then, and no single reply decides.
   */
  #countedOf({ act }: Move, beside: readonly Move[]): CountedTalk | null {
    if (act.kind !== "talk") return null;
    const { scope, nodes, replies } = act;
    const { rules } = this.ways.scene;
    const byId = new Map(scope.graph.nodes.map((node) => [node.id, node]));
    const sideIn = (check: Check | null): string | null =>
      check === null
        ? null
        : check.kind === "graphVariable" && check.comparedWith?.kind === "graphVariable"
          ? check.name
          : (check.checks.map(sideIn).find((name) => name !== null) ?? null);
    let decided: { readonly side: string | null } | null = null;
    for (const [index, id] of nodes.entries()) {
      const node = byId.get(id);
      if (node === undefined || !node.branches.some((branch) => sideIn(branch.condition) !== null))
        continue;
      const port = scope.graph.edges.find(
        ({ from, to }) => from === id && to === nodes[index + 1],
      )?.port;
      const taken = node.branches.find((branch) => branch.port === port);
      decided = { side: sideIn(taken?.condition ?? null) };
    }
    if (decided === null) return null;
    const pointsIn = ({ actions }: { readonly actions: readonly Action[] }): [string, number][] =>
      actions.flatMap(({ kind, name, amount, operation }): [string, number][] =>
        kind === "setGraphVariable" && operation === "Add" && name !== null && (amount ?? 0) > 0
          ? [[name, amount ?? 0]]
          : [],
      );
    // What each reply on the way counts for.
    const spoken: { readonly text: string; readonly points: [string, number][] }[] = [];
    let reply = 0;
    for (const id of nodes) {
      const node = byId.get(id);
      if (node === undefined) continue;
      if (spoken.length > 0) spoken.at(-1)?.points.push(...pointsIn(node));
      const text = node.replies.length > 0 ? replies[reply] : undefined;
      if (text === undefined) continue;
      reply++;
      const own = node.replies.find((option) => option.text === text);
      spoken.push({ text: said(text) ?? "", points: own === undefined ? [] : pointsIn(own) });
    }
    const totals = new Map<string, number>();
    for (const [name, points] of spoken.flatMap((one) => one.points))
      totals.set(name, (totals.get(name) ?? 0) + points);
    const [most] = [...totals].toSorted(([, a], [, b]) => b - a);
    const side = decided.side ?? most?.[0];
    if (side === undefined) return null;
    const title = spoken.find(({ points }) => points.some(([name]) => name === side))?.text;
    if (title === undefined) return null;
    const speaking = scope.graph.nodes.flatMap((node) =>
      node.replies.flatMap((option) => {
        const open = rules
          .edgesFrom(scope, node.id)
          .flatMap(({ port, to }) => (port === option.port ? [to] : []));
        const seen = new Set(open);
        let points = pointsIn(option).reduce(
          (sum, [name, more]) => (name === side ? sum + more : sum),
          0,
        );
        for (const id of seen) {
          const next = byId.get(id);
          if (next === undefined) continue;
          for (const [name, more] of pointsIn(next)) if (name === side) points += more;
          if (next.replies.length === 0 && next.branches.length === 0)
            for (const { to } of rules.edgesFrom(scope, id)) seen.add(to);
        }
        const text = said(option.text);
        if (points === 0 || text === null) return [];
        const asked =
          option.check === null ? null : this.facts.condition({ check: option.check, holds: true });
        return [{ text, conditions: asked === null ? [] : [asked], isDouble: points > 1 }];
      }),
    );
    return {
      title,
      way: spoken.slice(this.#splitOf(act, beside)).map(({ text }) => text),
      rule:
        decided.side === null
          ? "You get this ending when your replies don't lead to the other one."
          : "You get this ending when at least as many of your replies count toward it as toward the other one.",
      replies: decided.side === null ? [] : unique(speaking, ({ text }) => text),
    };
  }

  /**
   * What someone gives because the quest has ended, such as a payment that a player has to ask for. `ends` are
   * the good ends, each with the reply that leads there, and `before` are the states on the way.
   */
  afterwards(ends: readonly End[], before: readonly QuestRun[]): LaterTalk[] {
    const found = new Map<
      string,
      { move: Move; from: QuestRun; ways: QuestDeed[]; ends: Set<string> }
    >();
    // The quest itself has given what comes of these replies.
    const told = new Set(ends.flatMap(({ way }) => way.moves.flatMap(lastWords)));
    const gainsOf = (move: Move) => [...this.results.gains([move]).keys()];
    const known = new Map<string, Set<string>>();
    for (const move of before.flatMap((run) => this.ways.movesAfter(run))) {
      const name = nameOfMove(move);
      known.set(name, new Set([...(known.get(name) ?? []), ...gainsOf(move)]));
    }
    // Talks without a reply share one name, so what they bring tells them apart.
    const isKnown = (move: Move) => {
      const before = known.get(nameOfMove(move));
      const isTold = move.act.kind === "talk" && move.act.replies.length > 0;
      return before !== undefined && (isTold || gainsOf(move).every((gain) => before.has(gain)));
    };
    for (const { run, label } of ends)
      for (const move of this.ways.movesAfter(run)) {
        const { act } = move;
        if (act.kind !== "talk" || !this.#isFair(move)) continue;
        // What was possible during the quest is no reward for its end.
        if (isKnown(move) || lastWords(move).some((words) => told.has(words))) continue;
        const gains = gainsOf(move);
        if (gains.length === 0) continue;
        const key = [act.scope.key, ...gains].join("\n");
        const same = found.get(key) ?? { move, from: run, ways: [], ends: new Set<string>() };
        same.ends.add(label);
        if (act.replies.length > 0)
          same.ways.push({ ...this.#spoken(move, 0, run), place: null, unconfirmed: null });
        found.set(key, same);
      }
    // One reply with several payments stays one.
    const firsts = [...found.values()].flatMap(({ ways }) => ways.map(({ label }) => label));
    const isAlone = (label: string) => firsts.filter((one) => one === label).length === 1;
    return [...found.values()].map(({ move, from, ways, ends: labels }) => {
      const { people, place, spots } = this.steps.stepOf(move, from, null);
      const after = labels.size === ends.length ? [] : [...labels].filter((label) => label !== "");
      const gains = this.results.gains([move]);
      // Where the talk alone is enough after every end, one sentence says what it does to the trade.
      const trade = ways.length + after.length === 0 ? this.results.tradeIn([move]) : [];
      for (const line of trade) gains.delete(line);
      const payment = {
        people,
        place,
        spots,
        ways: unique(ways, ({ label, then }) => [label, ...then].join("\n")).map((way) =>
          isAlone(way.label) ? withItsPoint(way) : way,
        ),
        after,
        rewards: [...gains.values()],
      };
      return { people, trade, payment: gains.size === 0 ? null : payment };
    });
  }

  /** What the other one says last in a conversation. */
  #answerTo({ act }: Move): string | null {
    if (act.kind !== "talk") return null;
    const lines = act.nodes.flatMap(
      (id) => act.scope.graph.nodes.find((node) => node.id === id)?.lines ?? [],
    );
    return lines.map((line) => said(line)).findLast((line) => line !== null) ?? null;
  }

  /**
   * What a player does for a move, with every other reply at the same point that leads to just the same.
   * `beside` are the moves with other results, and `alike` those with this one.
   */
  #deeds(move: Move, from: QuestRun, beside: readonly Move[], alike: readonly Move[]): QuestDeed[] {
    const { act } = move;
    if (act.kind === "talk") {
      const at = this.#splitOf(act, beside);
      const replies = this.ways.repliesAt(from, move, at);
      const open = this.#withoutAsides(
        [...replies.values()].flat().flatMap((one) => this.#follow(one, from) ?? []),
        from,
      );
      const byReply = Map.groupBy(open, (one) => replyAt(one.move, at));
      const resultsOf = (ways: readonly Alternative[] = []) =>
        [...new Set(ways.map(({ result }) => keyOfResult(result)))].sort().join("\n");
      const wanted = resultsOf(byReply.get(act.replies[at]));
      // A reply that still leads to several results says nothing about this one.
      const isDecided = !wanted.includes("\n");
      const others = [...byReply].flatMap(([reply, ways]) => {
        const [easiest] = ways.toSorted(byEase);
        const isSame = isDecided && reply !== act.replies[at] && resultsOf(ways) === wanted;
        // The same replies in another order are no other way.
        return isSame &&
          easiest !== undefined &&
          !isSameTalk(easiest.move, move) &&
          !this.#putsOff(easiest.move, alike, from)
          ? [this.#spoken(easiest.move, at, from)]
          : [];
      });
      return [this.#spoken(move, at, from), ...others];
    }
    if (act.kind === "death") {
      const names = this.steps
        .dead(act.people)
        .map(({ name, count }) => (count > 1 ? `${count} ${plural(name)}` : name));
      return [this.#deed("kill", listed(names, "and"), [], move, from)];
    }
    const { trigger } = act.node;
    if (trigger?.kind === "damaged") {
      const [hit] = this.steps.dead(this.steps.peopleOf(act));
      if (hit !== undefined) return [this.#deed("do", `Attack ${hit.name}`, [], move, from)];
    }
    const item = trigger?.subjects.flatMap(({ id }) => this.steps.itemName(id) ?? [])[0];
    return [this.#deed("do", item ?? this.steps.taskOf(move)?.title ?? "Go on", [], move, from)];
  }

  #deed(
    kind: QuestDeed["kind"],
    label: string,
    then: readonly string[],
    by: Move,
    from: QuestRun,
  ): QuestDeed {
    const conditions = this.facts.conditions(by.needs, (check) =>
      this.ways.standingsFor(from, by, check),
    );
    const { place, people, unconfirmed } = this.steps.stepOf(by, from, null);
    const pages = people.flatMap(({ page }) => page ?? []);
    return { kind, before: [], label, then, place, conditions, pages, unconfirmed };
  }

  /** What a player says in a talk, from one of the replies on. */
  #spoken(by: Move, at: number, from: QuestRun): QuestDeed {
    const replies = by.act.kind === "talk" ? by.act.replies.slice(at) : [];
    const [label, ...then] = replies.flatMap((reply) => said(reply) ?? []);
    return this.#deed("say", label ?? "Say nothing", then, by, from);
  }

  /** The number of the reply that tells a talk apart from those beside it: the first that none shares. */
  #splitOf({ replies: own, scope }: Talk, beside: readonly Move[]): number {
    const others = beside.flatMap(({ act }) =>
      act.kind === "talk" && act.scope.key === scope.key ? [act.replies] : [],
    );
    const diverging = own.findIndex((_, index) =>
      others.every(
        (replies) =>
          replies.slice(0, index + 1).some((reply, i) => reply !== own[i]) ||
          replies.length <= index,
      ),
    );
    // Alone in its conversation, only the last reply decides.
    return Math.max(others.length === 0 || diverging < 0 ? own.length - 1 : diverging, 0);
  }

  /**
   * Leaves out a talk that comes back to a question and then goes on as if nothing had been. Who asks something
   * in between can still give every answer, so it is no choice, even when it brings a gift.
   */
  #withoutAsides(all: readonly Alternative[], from: QuestRun): Alternative[] {
    return all.filter((one) => {
      const { act } = one.move;
      if (act.kind !== "talk") return true;
      return !withoutLoops(act).some((replies) => {
        const direct = this.ways.again(from, { ...one.move, act: { ...act, replies } });
        const other = direct === null ? null : this.#follow(direct, from);
        return other !== null && addsLittleTo(one, other);
      });
    });
  }

  /** A move with the easiest way on. Null for one that nobody chooses or that leads nowhere. */
  #follow(move: Move, from: QuestRun): Alternative | null {
    if (!this.#isFair(move)) return null;
    const isLost = move.run.stateOf(this.#quest.id) === "failed";
    const next = isLost ? null : this.ways.mainWay(move.run);
    if (next === null && !isLost) return null;
    const way = { moves: [move, ...(next?.moves ?? [])], run: move.run };
    return { move, way, result: this.results.result(way.moves, from), same: [] };
  }
}

/** Where to begin with the words of a talk. A deed at its end, such as `[Pull the lever]`, needs none before it. */
const firstTold = ({ replies }: Talk): number =>
  /^\[[^\]]*\]$/.test(replies.at(-1) ?? "") ? replies.length - 1 : 0;

/** Puts the numbers in that a conversation keeps in its variables, such as `[price]`. */
const withAmounts = (text: string, { variables }: Graph): string =>
  text.replace(/\[(\w+)\]/g, (whole, name: string) => {
    const value = variables.find((one) => one.name === name)?.startValue ?? "";
    return /^[1-9]\d*$/.test(value) ? value : whole;
  });

const byEase = (a: Alternative, b: Alternative): number =>
  a.way.moves.length - b.way.moves.length || costOfMove(a.move) - costOfMove(b.move);

/** Of several long talks to one result, one is enough for a reader. */
function withOneTalk(ways: readonly QuestDeed[]): readonly QuestDeed[] {
  const isLong = ways.every(({ then }) => then.length > 0);
  const [first] = ways;
  return isLong && first !== undefined ? [withItsPoint(first)] : ways;
}

/** The longest reply says what someone wants. The others are asked on the way, such as `I am. Why?`. */
function withItsPoint(deed: QuestDeed): QuestDeed {
  const all = [deed.label, ...deed.then];
  if (deed.kind !== "say") return deed;
  const at = all.reduce(
    (best, words, index) => (words.length > all[best]!.length ? index : best),
    0,
  );
  return { ...deed, before: all.slice(0, at), label: all[at]!, then: all.slice(at + 1) };
}

/** When the death of any one of several people is enough, one line says so. */
function withOneVictim(ways: readonly QuestDeed[]): readonly QuestDeed[] {
  const kills = ways.filter(({ kind, conditions }) => kind === "kill" && conditions.length === 0);
  const [first] = kills;
  if (first === undefined || kills.length < 2) return ways;
  const places = new Set(kills.map(({ place }) => place?.name));
  if (places.size > 1) return ways;
  const label = listed(
    kills.map((way) => way.label),
    "or",
  );
  const pages = unique(
    kills.flatMap((way) => way.pages),
    ({ name }) => name,
  );
  return ways.flatMap((way) =>
    way === first ? [{ ...way, label, pages }] : kills.includes(way) ? [] : [way],
  );
}

/** Killing one more is no other way when the quest ends the same. */
function isLessDeadly(one: Alternative, other: Alternative): boolean {
  const [few, many] = [one.move.act, other.move.act];
  return (
    few.kind === "death" &&
    many.kind === "death" &&
    few.people.length < many.people.length &&
    few.people.every((id) => many.people.includes(id)) &&
    (one.result.isLost || keyOfResult(one.result) === keyOfResult(other.result)) &&
    one.result.isLost === other.result.isLost
  );
}

function isSameTalk({ act: one }: Move, { act: other }: Move): boolean {
  if (one.kind !== "talk" || other.kind !== "talk") return false;
  const sorted = ({ replies }: Talk) => replies.toSorted().join("\n");
  return one.scope.key === other.scope.key && sorted(one) === sorted(other);
}

/** The last reply of a talk, with the conversation. */
const lastWords = ({ act }: Move): string[] => {
  const reply = act.kind === "talk" ? act.replies.at(-1) : undefined;
  return act.kind === "talk" && reply !== undefined ? [`${act.scope.key}\n${reply}`] : [];
};

/**
 * Whether a way brings what another one brings and at most adds a gift or a line in the journal, as a question
 * in between does.
 */
function addsLittleTo({ result: one }: Alternative, { result: other }: Alternative): boolean {
  return (
    other.closing.every((line) => one.closing.includes(line)) &&
    keyOfResult({ ...one, gains: other.gains, closing: other.closing }) === keyOfResult(other)
  );
}

/** The replies of a talk without one of its loops from a question back to the same question, for each loop. */
function withoutLoops(talk: Talk): string[][] {
  const steps = stepsOfTalk(talk);
  return steps.flatMap(({ node }, at) =>
    steps.flatMap((later, back) =>
      back > at && later.node === node
        ? [[...steps.slice(0, at), ...steps.slice(back)].flatMap(({ reply }) => reply ?? [])]
        : [],
    ),
  );
}

interface Said {
  readonly node: number;
  readonly reply: string | undefined;
}

/** The nodes of a talk, each with what the player says there. */
function stepsOfTalk({ scope, nodes, replies }: Talk): Said[] {
  const asking = new Set(
    scope.graph.nodes.flatMap(({ id, replies: open }) => (open.length > 0 ? [id] : [])),
  );
  let count = 0;
  return nodes.map((node) => ({ node, reply: asking.has(node) ? replies[count++] : undefined }));
}

const replyAt = ({ act }: Move, at: number): string | undefined =>
  act.kind === "talk" ? act.replies[at] : undefined;

const keyOfScope = ({ act }: Move): string | null => (act.kind === "talk" ? act.scope.key : null);
