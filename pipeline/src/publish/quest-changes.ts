import type { Action, Check, Graph, Node, Quest } from "../../../contract/generated/snapshot.ts";
import type { QuestRun, RunScope } from "../rules/quest-run.ts";
import type { CastLink, QuestNote } from "./document.ts";
import { END, type QuestFacts, type QuestPromise, type StepFinder } from "./quest-facts.ts";
import {
  makesEnemies,
  nameOfMove,
  tasksOf,
  type Move,
  NO_GRAPH,
  type QuestScene,
  type QuestWays,
} from "./quest-ways.ts";
import { standingBy } from "./quest-results.ts";
import type { Speaker } from "./stories.ts";
import { grouped, listed, said, shownText, unique, withArticle } from "./text.ts";
import { pricesAfterStanding } from "./trade.ts";

/** What someone does for a player who talks to them. */
type Service = "heal" | "bed" | "shop" | "repair" | "training" | "travel";
/** What a player gets, or that they get nothing because the other one doesn't talk to them. */
interface Dealing {
  readonly name: string;
  readonly page: CastLink | null;
  readonly isSilent: boolean;
  /** Whether the talk always ends in a fight, or only with some answers. */
  readonly fight: "always" | "sometimes" | null;
  /** By the name of a faction, what the answers with a fight cost. */
  readonly costs: ReadonlyMap<string, number>;
  /** Each with whether it costs nothing. */
  readonly services: ReadonlyMap<Service, boolean>;
  /** The gifts, with how many of each. */
  readonly gifts: ReadonlyMap<string, Gift>;
}
interface Gift {
  readonly count: number;
  readonly isAsked: boolean;
  /** What has to have happened in another quest. */
  readonly asks: Check | null;
}
type Dealings = ReadonlyMap<string, Dealing>;

interface Talk {
  readonly scope: RunScope;
  readonly speaker: Speaker;
  readonly personId: string;
}

const SERVICE_OF: Partial<Record<Action["kind"], Service>> = {
  openShop: "shop",
  repair: "repair",
  openTraining: "training",
  openTravel: "travel",
};
const note = (text: string, pages: readonly (CastLink | null)[]): QuestNote => ({
  text,
  quest: null,
  pages: pages.flatMap((page) => page ?? []),
});
const lowered = (text: string): string => text.charAt(0).toLowerCase() + text.slice(1);
const REST = new Set<Action["kind"]>(["passTime", "giveAchievement"]);

/** What is different in the world after a way through a quest, beside its rewards. */
export class ChangeReader {
  readonly #quest: Quest;
  readonly #talks: readonly Talk[];
  readonly #dealings = new Map<QuestRun, Dealings>();
  /** What people give for something that a player did in another quest. */
  readonly promises: QuestPromise[] = [];
  /** A variable of another quest that nobody has changed yet, as long as that is asked. */
  #untouched: Check | null = null;

  constructor(
    private readonly facts: QuestFacts,
    private readonly scene: QuestScene,
    /** The other quests that have come somewhere before this one starts. */
    private readonly begun: ReadonlySet<string>,
    private readonly ways: QuestWays,
    private readonly stepWith: StepFinder,
  ) {
    this.#quest = scene.quest;
    this.#talks = talksAbout(facts, scene.quest);
  }

  /** What a player notices after some moves. What people did already right `before` the last one isn't new. */
  after(
    moves: readonly Move[],
    from: QuestRun,
    before: QuestRun = moves.at(-2)?.run ?? from,
  ): QuestNote[] {
    const last = moves.at(-1)?.run ?? from;
    const dealings = this.#deals(from, before, last);
    return unique(
      [
        ...this.#left(moves),
        ...this.#settled(moves, last),
        ...this.#enemies(moves),
        ...this.#closedDoors(from, last),
        ...this.#newTraders(from, last),
        ...dealings,
        ...this.#offended(from, last),
        ...this.#priced(moves, last, dealings),
      ],
      ({ text }) => text,
    );
  }

  /** What only the death of one of several people changes, when any of them leads to the same end. */
  byVictim(
    moves: readonly Move[],
    before: readonly Move[],
    from: QuestRun,
    known: readonly QuestNote[],
  ): QuestNote[] {
    return moves.flatMap((move) => {
      if (move.act.kind !== "death") return [];
      const names = move.act.people.flatMap((id) => this.#person(id)?.name ?? []);
      return this.after([...before, move], from)
        .filter(({ text }) => names.length > 0 && !known.some((one) => one.text === text))
        .map(({ text, pages }) => ({
          text: `If you kill ${listed([...new Set(names)], "and")}, ${text}`,
          quest: null,
          pages,
        }));
    });
  }

  /** What goes on as before after an end, although another way to it changes that. */
  stillSo(notes: readonly QuestNote[]): QuestNote[] {
    const kept = notes.flatMap(({ text }) => {
      const plain = text.replace(/\.$/, "");
      const same = plain
        .replace(" no longer ", " still ")
        .replace(/ attacks you when .*$/, " doesn't attack you");
      return same === plain ? [] : [same];
    });
    return kept.length === 0
      ? []
      : [
          note(
            `Unlike during the quest, ${listed(kept, "and")}.`,
            notes.flatMap(({ pages }) => pages),
          ),
        ];
  }

  /** Who breaks with a player in their next talk, whatever the player says. */
  #offended(from: QuestRun, last: QuestRun): QuestNote[] {
    const [before, now] = [this.#at(from), this.#at(last)];
    const talks = Map.groupBy(this.ways.movesAfter(last), ({ act }) =>
      act.kind === "talk" ? act.scope.key : "",
    );
    return this.#talks.flatMap(({ scope, speaker: { name }, personId }) => {
      const moves = talks.get(scope.key) ?? [];
      if (name === null || moves.length === 0 || now.get(personId)?.isSilent !== false) return [];
      if (before.get(personId)?.isSilent !== false) return [];
      if (!moves.every(({ run }) => this.#at(run).get(personId)?.isSilent === true)) return [];
      return [note(`${name} no longer talks to you.`, [this.facts.context.cast.linkOf(name)])];
    });
  }

  /** What turns people against a player at a step, and how the way of the page avoids it. */
  warnings(moves: readonly Move[], before: readonly QuestRun[]): QuestNote[] {
    const found = new Map<string, QuestNote>();
    for (const [at, own] of moves.entries()) {
      const run = before[at];
      if (run === undefined || own.act.kind !== "talk") continue;
      const { key } = own.act.scope;
      const hasty = this.ways
        .movesFrom(run)
        .find(
          (move) =>
            move.act.kind === "trigger" &&
            makesEnemies(move) &&
            [...tasksOf(move)].every((task) => tasksOf(own).has(task)),
        );
      if (hasty !== undefined) {
        const text = `If you go in without this talk, ${this.#attackers(hasty)} you.`;
        found.set(text, note(text, []));
      }
      // A wrong answer can set a whole group against the player.
      for (const move of this.ways.movesFrom(run)) {
        if (move.act.kind !== "talk" || move.act.scope.key !== key) continue;
        if (move.needs.some(({ check, holds }) => check.kind === "stat" && holds)) continue;
        const words = said(move.act.replies.at(-1) ?? "");
        const attacks = makesEnemies(move)
          ? [{ text: `${this.#attackers(move)} you.` }]
          : this.#enemies([move]);
        // One such answer is enough for a warning.
        for (const { text } of attacks)
          if (words !== null && !found.has(text))
            found.set(
              text,
              note(`After the answer "${words.replaceAll('"', "'")}" ${lowered(text)}`, []),
            );
      }
    }
    return [...found.values()];
  }

  /** What a player can also do at a step, or should not be seen at. */
  asides(moves: readonly Move[], before: readonly QuestRun[]): QuestNote[] {
    const found = new Map<string, QuestNote>();
    for (const [at, own] of moves.entries()) {
      const run = before[at];
      if (run === undefined) continue;
      for (const { scope, node } of this.scene.asides) {
        const [id] = this.scene.rules.peopleIn(node.trigger?.who ?? null, scope.quest);
        const person = this.#person(id ?? "");
        if (person === null) continue;
        for (const { run: after } of run.after((one) => {
          one.happens({ kind: "trigger", scope, node });
        })) {
          const text =
            node.trigger?.kind === "effect"
              ? this.#byEffect(node, person.name, own, run, after)
              : this.#deals(run, run, after).some(({ text }) => text.includes(" attacks you "))
                ? this.#caught(person.name, own)
                : null;
          if (text !== null) found.set(text, note(text, [person.page]));
        }
      }
    }
    return [...found.values()];
  }

  /** What a thief has to know about someone who watches, with the thing of the step that lies there. */
  #caught(name: string, { act, events }: Move): string | null {
    const { context } = this.facts;
    const lying = new Set(
      context.loaded.snapshot.placedItems
        .filter(({ owners }) => owners.length > 0)
        .map(({ item }) => item.id),
    );
    const trigger = act.kind === "trigger" ? act.node.trigger : null;
    const got = [
      ...(trigger?.kind === "item" ? trigger.subjects : []),
      ...events.flatMap((event) =>
        event.kind === "action" && event.action.kind === "giveItem" ? event.action.subjects : [],
      ),
    ];
    const things = got.flatMap(({ id }) => (lying.has(id) ? (context.link(id)?.name ?? []) : []));
    if (things.length === 0) return null;
    return `You can also steal the ${listed([...new Set(things)], "and")}, but ${name} attacks you if ${this.facts.pronounOf(name, "subject")} catches you.`;
  }

  /** How an effect on someone does a task as well. Null when it opens no other way to it. */
  #byEffect(node: Node, name: string, own: Move, run: QuestRun, after: QuestRun): string | null {
    const tasks = tasksOf(own);
    if (tasks.size === 0) return null;
    const doing = (from: QuestRun) =>
      this.ways
        .movesFrom(from)
        .filter((move) => [...tasks].every((task) => tasksOf(move).has(task)))
        .map(nameOfMove);
    const known = new Set(doing(run));
    if (doing(after).every((move) => known.has(move))) return null;
    const { rows, snapshot } = this.facts.context.loaded;
    const ids = new Set(node.trigger?.subjects.map(({ id }) => id));
    const effects = [...ids].flatMap((id) => shownText(rows.effect.get(id)?.name ?? null) ?? []);
    // A bottle that breaks on someone gives them what is in it.
    const thrown = snapshot.items.flatMap(({ id, gameClass, potion }) =>
      gameClass === "ThrowingPotionData" &&
      potion?.effects.some(({ effect }) => ids.has(effect.id)) === true &&
      this.facts.wayTo(id, this.#quest) !== null
        ? (this.facts.context.link(id)?.name ?? [])
        : [],
    );
    if (effects.length === 0) return null;
    const by = thrown.length === 0 ? "" : `, for example from ${listed([...new Set(thrown)].map(withArticle), "or")} that you throw`; // prettier-ignore
    return `It is also enough if ${name} gets the effect ${listed(effects, "or")}${by}.`;
  }

  #attackers(move: Move): string {
    const people = this.#actionsOf([move], "changeHostility").flatMap((one) => one.people);
    const names = [...new Set(people.flatMap((id) => this.#person(id)?.name ?? []))];
    if (names.length > 3) return "everyone there attacks";
    return `${listed(names, "and")} ${names.length > 1 ? "attack" : "attacks"}`;
  }

  /** What people give a player in one state of the quest and didn't before. */
  gifts(from: QuestRun, run: QuestRun, moves: readonly Move[]): QuestNote[] {
    const [before, now] = [this.#at(from), this.#at(run)];
    const taken = new Set(
      moves.flatMap(({ events }) =>
        events.flatMap((event) =>
          event.kind === "action" && event.action.kind === "giveItem"
            ? event.action.subjects.map(({ id }) => id)
            : [],
        ),
      ),
    );
    // Several people can share one conversation, and only one of them has the gift.
    const givers = new Map<
      string,
      {
        names: string[];
        pages: (CastLink | null)[];
        more: string;
        asks: Check | null;
        given: string;
      }
    >();
    for (const [id, { name, page, gifts }] of now) {
      for (const [, all] of Map.groupBy(gifts, ([, { asks }]) => asks?.name ?? null)) {
        const told = (isAsked: boolean) =>
          listed(
            all.flatMap(([item, one]) => {
              const link = this.facts.context.link(item);
              const isOld = before.get(id)?.gifts.has(item) === true || taken.has(item);
              if (link === null || isOld || one.isAsked !== isAsked) return [];
              return [one.count > 1 ? `${one.count} ${link.name}` : link.name];
            }),
            "and",
          );
        const [given, more] = [told(false), told(true)];
        if (given === "") continue;
        const asks = all[0]?.[1].asks ?? null;
        const key = `${given} ${asks?.name ?? ""}`;
        const same = givers.get(key) ?? { names: [], pages: [], more, asks, given };
        same.names.push(name);
        same.pages.push(page);
        givers.set(key, same);
      }
    }
    return [...givers.values()].map(({ given, names, pages, more, asks }) => {
      const gives = `${listed([...new Set(names)], "or")} ${names.length > 1 ? "can give" : "gives"} you ${given}`;
      const also = more === "" ? "" : ` You can also ask for ${more}.`;
      const other = asks === null ? undefined : this.facts.otherQuest(asks, this.#quest);
      const link = this.facts.link(other);
      const step = other === undefined || asks === null ? null : this.stepWith(other, asks);
      if (link === null || step == null) return note(`${gives}.${also}`, pages);
      const own = this.facts.link(this.#quest);
      if (own !== null)
        this.promises.push({
          quest: link,
          from: step,
          text: `${gives} for this during the quest "${own.name}".`,
        });
      const done = step === END ? `finished the quest` : `done the step "${step}" of the quest`;
      return {
        ...note(`${gives} if you have ${done} "${link.name}".${also}`, pages),
        quest: link,
      };
    });
  }

  /** The variable of another quest without which nobody gets to a step of a talk. */
  #asksBefore(run: QuestRun, scope: RunScope, node: Node): Check | null {
    const asked = checksIn(scope.graph)
      .flatMap(partsOf)
      .filter(
        ({ kind, questPart }) =>
          kind === "questVariable" &&
          questPart?.quest.id !== this.#quest.id &&
          this.begun.has(questPart?.quest.id ?? ""),
      );
    for (const check of asked) {
      this.#untouched = check;
      const reached = this.#reached(run, scope, { isFree: false, isForced: false });
      this.#untouched = null;
      if (reached.has(node)) continue;
      const isAtStart = this.#atStart(check, check.questPart?.quest.id ?? "");
      const isTrue = (check.value ?? "True").toLowerCase() === "true";
      return { ...check, negated: false, value: isAtStart === isTrue ? "False" : "True" };
    }
    return null;
  }

  #person(id: string): { readonly name: string; readonly page: CastLink | null } | null {
    const { cast, loaded } = this.facts.context;
    const facts = loaded.rows.person.get(id)?.facts;
    const name = shownText(cast.people.get(id)?.name ?? facts?.name ?? null);
    return name === null || facts?.humanoid !== true ? null : { name, page: cast.linkOf(name) };
  }

  /** Whose prices move because their people think differently of the player, beside who no longer trades at all. */
  #priced(moves: readonly Move[], last: QuestRun, others: readonly QuestNote[]): QuestNote[] {
    const { loaded, cast } = this.facts.context;
    const gone = new Set(
      loaded.snapshot.people.flatMap(({ id }) =>
        last.isAway(id) ? (this.#person(id)?.name ?? []) : [],
      ),
    );
    const changes = [...standingBy(moves, this.#quest.id)]
      // At the worst step, people do more than ask for more money.
      .filter(([, by]) => by >= (loaded.rules.standings.steps[1]?.from ?? 0))
      .flatMap(([id, by]) => pricesAfterStanding(loaded, cast, id, by))
      .flatMap((text) => {
        const [, name = "", change = ""] = /^(.+)'s prices (.+)$/.exec(text) ?? [];
        const isClosed = gone.has(name) || others.some((one) => one.text === WORDS.shop.none(name));
        return isClosed ? [] : [{ name, change }];
      });
    return [...Map.groupBy(changes, ({ change }) => change)].map(([change, all]) => {
      const names = all.map(({ name }) => name);
      const whose = names.length > 1 ? `The prices of ${listed(names, "and")}` : `${names[0]}'s prices`; // prettier-ignore
      return note(
        `${whose} ${change}.`,
        names.map((name) => cast.linkOf(name)),
      );
    });
  }

  /** Who goes away for good. */
  #left(moves: readonly Move[]): QuestNote[] {
    const gone = this.#actionsOf(moves, "despawn").flatMap(({ people }) => people);
    const known = gone.flatMap((id) => {
      const person = this.#person(id);
      return person === null ? [] : [{ id, ...person }];
    });
    if (known.length === 0) return [];
    const names = [...Map.groupBy(known, ({ name }) => name)].map(([name, all]) =>
      all.length > 1 ? `${all.length} ${name}s` : name,
    );
    const { rows } = this.facts.context.loaded;
    const traders = known.filter(({ id }) => rows.person.get(id)?.facts.shop != null);
    return [
      note(
        `${listed(names, "and")} ${known.length > 1 ? "are" : "is"} gone for good.`,
        known.map(({ page }) => page),
      ),
      ...traders.map(({ name, page }) => note(`You can't trade with ${name} any more.`, [page])),
    ];
  }

  /** Who works somewhere else from then on. */
  #settled(moves: readonly Move[], last: QuestRun): QuestNote[] {
    const { world, loaded } = this.facts.context;
    return this.#actionsOf(moves, "changeRoutine").flatMap(({ action, people }) => {
      if (action.value !== "Enable") return [];
      return people.flatMap((id) => {
        const person = this.#person(id);
        const routine = loaded.rows.person
          .get(id)
          ?.routines.find(({ name }) => name === action.name);
        const position = routine?.place?.shape?.position;
        if (person === null || position == null || last.isAway(id)) return [];
        const { name } = world.link(position);
        const does = routine?.activity === "Working" ? "works" : "stays";
        return [note(`${person.name} ${does} in ${name} from then on.`, [person.page])];
      });
    });
  }

  /** Whose people fight a player from then on. */
  #enemies(moves: readonly Move[]): QuestNote[] {
    const factions = this.#actionsOf(moves, "changeFactionEnemy").flatMap(({ action }) =>
      action.value === "True" && action.who?.role === "player"
        ? action.subjects.flatMap(
            ({ id }) =>
              shownText(this.facts.context.loaded.rows.faction.get(id)?.name ?? null) ?? [],
          )
        : [],
    );
    const people = this.#actionsOf(moves, "changeHostility")
      .filter(({ action }) => action.towards?.role === "player")
      .flatMap((one) => one.people)
      .flatMap((id) => this.#person(id) ?? []);
    const names = unique(people, ({ name }) => name);
    return [
      ...factions.map((name) => note(`All ${name} attack you from then on.`, [])),
      ...(names.length === 0
        ? []
        : [
            note(
              `${listed(
                names.map(({ name }) => name),
                "and",
              )} ${names.length > 1 ? "attack" : "attacks"} you.`,
              names.map(({ page }) => page),
            ),
          ]),
    ];
  }

  #isOn(check: Check, run: QuestRun): boolean {
    return this.#value(check, run, { key: "", quest: this.#quest, graph: NO_GRAPH }) === true;
  }

  /** Where nobody gets in any more. */
  #closedDoors(from: QuestRun, last: QuestRun): QuestNote[] {
    const { loaded, world } = this.facts.context;
    const closed = loaded.snapshot.switches
      .filter(
        ({ when, presentAtStart }) =>
          presentAtStart &&
          when !== null &&
          asksFor(when, this.#quest.id) &&
          !this.#isOn(when, from) &&
          this.#isOn(when, last),
      )
      .flatMap(({ turnsOff }) =>
        turnsOff.flatMap(({ kind, id }) =>
          kind === "door" ? (loaded.rows.door.get(id) ?? []) : [],
        ),
      );
    const rooms = closed.flatMap(({ name, portal, position }) =>
      portal === null || name === null || world.pages.some((page) => page.name === name)
        ? []
        : [{ name, place: world.link(position).name }],
    );
    return unique(rooms, ({ name }) => name).map(({ name, place }) =>
      note(`You can't get into the ${name} in ${place} any more.`, []),
    );
  }

  /** Who trades on the roads from then on. */
  #newTraders(from: QuestRun, last: QuestRun): QuestNote[] {
    const { snapshot, rows } = this.facts.context.loaded;
    const names = snapshot.encounters.flatMap(({ scenes }) =>
      scenes.flatMap(({ conditions, characters }) => {
        const own = conditions.filter((check) => asksFor(check, this.#quest.id));
        const isNew =
          own.some((check) => !this.#isOn(check, from)) &&
          own.length > 0 &&
          own.every((check) => this.#isOn(check, last));
        return isNew
          ? characters.flatMap(({ character, shop }) =>
              shop === null
                ? []
                : (shownText(rows.character.get(character.id)?.facts.name ?? null) ?? []),
            )
          : [];
      }),
    );
    return [...new Set(names)].map((name) =>
      note(`On the roads you can meet a ${name} who trades with you.`, [
        this.facts.context.cast.linkOf(name),
      ]),
    );
  }

  /** How people treat a player from then on. */
  #deals(from: QuestRun, end: QuestRun, last: QuestRun): QuestNote[] {
    const [before, now] = [this.#at(from), this.#at(last)];
    const notes: QuestNote[] = [];
    for (const [id, one] of now) {
      const { name, page, services } = one;
      const old = before.get(id);
      if (old === undefined) continue;
      const say = (text: string): void => {
        notes.push(note(text, [page]));
      };
      if (one.fight !== null && old.fight === null) {
        const cost = [...one.costs].map(
          ([faction, by]) => `${grouped(by)} standing with ${faction}`,
        );
        const more = cost.length === 0 ? "" : ` That costs you ${listed(cost, "and")}.`;
        say(
          one.fight === "always"
            ? `${name} attacks you when you talk to each other.${more}`
            : `When you talk to ${name}, the wrong answer leads to a fight.${more}`,
        );
      }
      if (one.isSilent && !old.isSilent) say(`${name} no longer talks to you.`);
      if (one.isSilent) continue;
      for (const [service, words] of Object.entries(WORDS) as [Service, Words][]) {
        const [had, has] = [old.services.get(service), services.get(service)];
        if (had !== undefined && has === undefined) say(words.none(name));
        else if (
          had === undefined &&
          has !== undefined &&
          this.#at(end).get(id)?.services.has(service) !== true
        )
          say(has ? words.free(name) : words.some(name));
        else if (had === false && has === true) say(words.free(name));
      }
    }
    return notes;
  }

  #at(run: QuestRun): Dealings {
    let found = this.#dealings.get(run);
    if (found === undefined) {
      found = this.#dealingsIn(run);
      this.#dealings.set(run, found);
    }
    return found;
  }

  #dealingsIn(run: QuestRun): Dealings {
    const found = new Map<string, Dealing>();
    for (const [id, talks] of Map.groupBy(this.#talks, ({ personId }) => personId)) {
      const [first] = talks;
      if (first === undefined || first.speaker.name === null || run.isAway(id)) continue;
      const { name } = first.speaker;
      const services = new Map<Service, boolean>();
      const gifts = new Map<string, Gift>();
      const costs = new Map<string, number>();
      let fight: Dealing["fight"] = null;
      let isSilent = false;
      for (const { scope } of talks) {
        const free = this.#reached(run, scope, { isFree: true, isForced: false });
        const forced = this.#reached(run, scope, { isFree: false, isForced: true });
        for (const node of this.#reached(run, scope, { isFree: false, isForced: false })) {
          if (node.gameClass.endsWith("RefuseToSpeakFlowNode"))
            isSilent ||= this.#value(node.condition, run, scope) === true;
          const actions = [...node.actions, ...node.replies.flatMap((reply) => reply.actions)];
          for (const { kind, who, value, amount, subjects } of actions) {
            const isPlayer = who?.role === "player";
            const service =
              kind === "changeHealth" && isPlayer && value === "Percentage"
                ? this.#isRest(scope, node)
                  ? "bed"
                  : "heal"
                : SERVICE_OF[kind];
            if (service !== undefined)
              services.set(service, services.get(service) === true || free.has(node));
            // What the quest itself hands over stands in its steps.
            if (kind === "giveItem" && isPlayer)
              for (const { id: item } of subjects)
                gifts.set(item, {
                  count: Math.max(amount ?? 1, 1),
                  isAsked: !forced.has(node),
                  asks: this.#asksBefore(run, scope, node),
                });
            if (kind === "startFight") fight = forced.has(node) ? "always" : (fight ?? "sometimes");
            if (
              kind === "changeFactionStanding" &&
              (amount ?? 0) < 0 &&
              this.#leadsToFight(scope, node)
            )
              for (const { id: faction } of subjects) {
                const row = this.facts.context.loaded.rows.faction.get(faction);
                const title = row?.shownToPlayer === true ? shownText(row.name) : null;
                if (title !== null) costs.set(title, -(amount ?? 0));
              }
          }
        }
      }
      const page = this.facts.context.cast.linkOf(name);
      found.set(id, { name, page, isSilent, fight, costs, services, gifts });
    }
    return found;
  }

  /** The nodes that follow one without anything to say in between. */
  #following(scope: RunScope, node: Node): Node[] {
    const seen = new Set([node]);
    for (const one of seen)
      if (one.replies.length === 0)
        for (const { to } of this.scene.rules.edgesFrom(scope, one.id)) {
          const next = this.scene.rules.node(scope, to);
          if (next !== undefined) seen.add(next);
        }
    return [...seen];
  }

  #isRest(scope: RunScope, node: Node): boolean {
    return this.#following(scope, node).some(({ actions }) =>
      actions.some(({ kind }) => REST.has(kind)),
    );
  }

  #leadsToFight(scope: RunScope, node: Node): boolean {
    return this.#following(scope, node).some(({ actions }) =>
      actions.some(({ kind }) => kind === "startFight"),
    );
  }

  /**
   * The nodes that a talk can come to, whatever the player says. With `isFree` without a reply that asks for
   * money, and with `isForced` only what comes before a player can say anything.
   */
  #reached(
    run: QuestRun,
    scope: RunScope,
    { isFree, isForced }: { readonly isFree: boolean; readonly isForced: boolean },
  ): Set<Node> {
    const { rules } = this.scene;
    const isOpen = (check: Check | null) => this.#value(check, run, scope) !== false;
    const starts = scope.graph.nodes.filter(
      ({ entry, condition, replies }) =>
        entry &&
        (isForced
          ? replies.length === 0 && this.#value(condition, run, scope) === true
          : isOpen(condition)),
    );
    const seen = new Set(starts);
    for (const node of seen) {
      const ports = new Set<string | null>();
      if (node.replies.length > 0) {
        if (isForced) continue;
        for (const { condition, port, failurePort } of node.replies) {
          if (!isOpen(condition) || (isFree && asksForMoney(condition))) continue;
          ports.add(port).add(failurePort);
        }
      } else if (node.branches.length > 0) {
        for (const { condition, port } of node.branches) {
          const value = this.#value(condition, run, scope);
          if (value !== false) ports.add(port);
          if (value === true) break;
        }
      }
      const isPlain = node.replies.length + node.branches.length === 0;
      for (const { to, port } of rules.edgesFrom(scope, node.id)) {
        const next = rules.node(scope, to);
        if ((isPlain || ports.has(port)) && next !== undefined && isOpen(next.condition))
          seen.add(next);
      }
    }
    return seen;
  }

  /** Whether a check holds in a state of the quest. Null for what the state doesn't say. */
  #value(check: Check | null, run: QuestRun, scope: RunScope): boolean | null {
    if (check === null) return true;
    const { kind, checks, negated } = check;
    const flip = (value: boolean | null) => (value === null ? null : value !== negated);
    if (kind === "all" || kind === "any") {
      const values = checks.map((part) => this.#value(part, run, scope));
      const decisive = kind === "any";
      if (values.includes(decisive)) return flip(decisive);
      return values.includes(null) ? null : flip(kind === "all" || checks.length === 0);
    }
    const questId = check.questPart?.quest.id ?? scope.quest?.id;
    if (kind.startsWith("quest") && questId !== undefined && questId !== this.#quest.id)
      return this.begun.has(questId) && !isSameVariable(check, this.#untouched)
        ? null
        : flip(this.#atStart(check, questId));
    const isKnown =
      kind.startsWith("quest") || kind === "dead" || kind === "once" || kind === "alreadySpoken";
    if (!isKnown) return null;
    const results = run.after((one) => one.holds(check, scope)).map(({ result }) => result);
    return results.every(Boolean) ? true : results.some(Boolean) ? null : false;
  }

  /** Whether a check of another quest holds while nobody has begun it. */
  #atStart({ kind, name, value }: Check, questId: string): boolean {
    if (kind === "questState") return value === "unstarted";
    if (kind !== "questVariable") return false;
    const variables = this.scene.rules.quest(questId)?.variables;
    const start = variables?.find((one) => one.name === name)?.startValue ?? "";
    return start.toLowerCase() === (value ?? "true").toLowerCase();
  }

  /** The actions of a kind on a way, with whom they are about. */
  #actionsOf(moves: readonly Move[], kind: Action["kind"]) {
    return moves.flatMap(({ events }) =>
      events.flatMap((event) =>
        event.kind === "action" && event.action.kind === kind
          ? [
              {
                action: event.action,
                people: this.scene.rules.peopleIn(event.action.who, event.scope.quest),
              },
            ]
          : [],
      ),
    );
  }
}

interface Words {
  readonly free: (name: string) => string;
  readonly some: (name: string) => string;
  readonly none: (name: string) => string;
}

const WORDS: Readonly<Record<Service, Words>> = {
  heal: {
    free: (name) => `${name} heals you for free.`,
    some: (name) => `${name} heals you for money.`,
    none: (name) => `${name} no longer heals you.`,
  },
  bed: {
    free: (name) => `You can sleep at ${name}'s place for free.`,
    some: (name) => `You can pay for a bed at ${name}'s place.`,
    none: (name) => `${name} no longer gives you a bed.`,
  },
  shop: {
    free: (name) => `${name} trades with you.`,
    some: (name) => `${name} trades with you.`,
    none: (name) => `${name} no longer trades with you.`,
  },
  repair: {
    free: (name) => `${name} repairs your things.`,
    some: (name) => `${name} repairs your things.`,
    none: (name) => `${name} no longer repairs your things.`,
  },
  training: {
    free: (name) => `${name} teaches you.`,
    some: (name) => `${name} teaches you.`,
    none: (name) => `${name} no longer teaches you.`,
  },
  travel: {
    free: (name) => `${name} takes you to other places.`,
    some: (name) => `${name} takes you to other places.`,
    none: (name) => `${name} no longer takes you anywhere.`,
  },
};

const asksForMoney = (check: Check | null): boolean =>
  check !== null && ((check.kind === "money" && !check.negated) || check.checks.some(asksForMoney));

export const asksFor = ({ questPart, checks }: Check, questId: string): boolean =>
  questPart?.quest.id === questId || checks.some((part) => asksFor(part, questId));

const isSameVariable = (one: Check, other: Check | null): boolean =>
  one.kind === "questVariable" &&
  one.name === other?.name &&
  one.questPart?.quest.id === other.questPart?.quest.id;
const partsOf = (check: Check): Check[] => [check, ...check.checks.flatMap(partsOf)];
const checksIn = ({ nodes }: Graph): Check[] =>
  nodes.flatMap(({ condition, branches, replies }) =>
    [
      condition,
      ...branches.map((one) => one.condition),
      ...replies.map((one) => one.condition),
    ].flatMap((check) => check ?? []),
  );

/** The conversations with people that go another way because of a quest. */
function talksAbout({ context: { stories, loaded } }: QuestFacts, quest: Quest): Talk[] {
  return stories.flatMap(({ graph, quest: own, speakers }) => {
    if (speakers === null || !checksIn(graph).some((check) => asksFor(check, quest.id))) return [];
    const id = loaded.snapshot.dialogues.find((dialogue) => dialogue.graph === graph)?.id;
    const scope = { key: `dialogue ${id}`, quest: own, graph };
    return speakers.flatMap((speaker) =>
      speaker.figure?.origin.kind === "person"
        ? [{ scope, speaker, personId: speaker.figure.origin.id }]
        : [],
    );
  });
}
