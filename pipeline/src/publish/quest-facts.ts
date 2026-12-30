import type { Check, Graph, Quest, Ref } from "../../../contract/generated/snapshot.ts";
import { type Assumption, isStanding, keyOfStanding, type QuestRun } from "../rules/quest-run.ts";
import { eitherOf, needCondition } from "./asks.ts";
import { appearsAt } from "./conditions.ts";
import type {
  CastLink,
  Condition,
  PlaceLink,
  QuestFirst,
  QuestGiver,
  QuestLink,
  NoteFact,
  QuestNote,
  QuestReward,
  Source,
  Spot,
} from "./document.ts";
import { easiestSource, wayOf } from "./easiest.ts";
import { doubtIn } from "./gate.ts";
import type { PublishedItems } from "./items.ts";
import { oneOf } from "./numbers.ts";
import type { PublishedPlaces } from "./places.ts";
import { type Move, NO_GRAPH, type QuestScene, QuestWays, type Way } from "./quest-ways.ts";
import { CheckWording, coinOf, type Step, stepsOf } from "./stories.ts";
import { capitalized, listed, said, shownText, slug, unique } from "./text.ts";
import { pronounsOf } from "./pronouns.ts";
import { choiceOf } from "./races.ts";
import { priceChanges, type TradeChange, type Trader, tradersOf } from "./trade.ts";

/** In place of a step, for what only the end of a quest brings. */
export const END = "";

/** How the start of a quest hangs on another one. */
export interface QuestTie {
  /** The other quest. */
  readonly quest: QuestLink;
  /** Whether the other one makes the start possible or impossible. */
  readonly opens: boolean;
  /** The step of the other one from which on that is so, or its end. Null when its start is enough. */
  readonly from: string | null;
  /** For whom, when not for everyone, such as `a Hill Elf`. */
  readonly who: string | null;
  /** Whether it is enough to get to the step. */
  readonly isReached?: boolean;
}

/** Something that people do in one quest for whoever has done a step of another one. */
export interface QuestPromise {
  readonly quest: QuestLink;
  readonly from: string;
  readonly text: string;
}

/** The step of a quest after which a check holds. Null when it holds from the start, undefined when nothing known brings it. */
export type StepFinder = (other: Quest, check: Check) => string | null | undefined;

const doing = (step: string, { name }: QuestLink): string =>
  step === END ? `complete the quest "${name}"` : `do the step "${step}" of the quest "${name}"`;
const spoken = (text: string | null | undefined): string | null =>
  text == null ? null : said(text);

const partsOf = (check: Check): Check[] => [check, ...check.checks.flatMap(partsOf)];
/** Every check of a conversation, also those inside another one. */
export const checksIn = ({ nodes }: Graph): Check[] =>
  nodes
    .flatMap(({ condition, branches, replies }) => [
      condition,
      ...branches.map((one) => one.condition),
      ...replies.flatMap((one) => [one.condition, one.check]),
    ])
    .flatMap((check) => (check === null ? [] : partsOf(check)));

/** What the rest of the site and the export know about a quest, in the words of its page. */
/** A sentence that names some people or creatures, with their pages. */
export const note = (
  text: string,
  pages: readonly (CastLink | null)[] = [],
  about: NoteFact | null = null,
): QuestNote => ({
  text,
  quest: null,
  pages: pages.flatMap((page) => page ?? []),
  about,
});

export class QuestFacts {
  readonly #steps: readonly Step[];
  readonly #wording: CheckWording;
  /** The level of whoever a player talks to, by each check of the talk. It decides how hard the check is. */
  readonly #levels: ReadonlyMap<Check, number>;
  /** What each achievement asks of the quests. */
  readonly #awards: readonly { readonly name: string; readonly check: Check }[];

  constructor(
    private readonly items: PublishedItems,
    private readonly places: PublishedPlaces,
  ) {
    this.#steps = stepsOf(items.context.stories);
    this.#awards = this.#steps
      .filter(({ action }) => action.kind === "giveAchievement")
      .flatMap(({ story: { graph }, nodeId, action }) =>
        graph.edges
          .filter(({ to }) => to === nodeId)
          .flatMap(({ from, port }) => {
            const node = graph.nodes.find(({ id }) => id === from);
            const branch = node?.branches.find((one) => one.port === port);
            const check = branch?.condition ?? null;
            return check === null ? [] : [{ name: action.name ?? action.value ?? "", check }];
          }),
      );
    this.#wording = new CheckWording(items.context.loaded, 1);
    this.#levels = new Map(
      items.context.stories.flatMap(({ graph, speakers }) => {
        const level = speakers?.[0]?.level;
        return level === undefined ? [] : checksIn(graph).map((check) => [check, level] as const);
      }),
    );
  }

  get context() {
    return this.items.context;
  }

  /** The public site has nothing that isn't proven. */
  get isPublic(): boolean {
    return this.items.context.world.audience === "public";
  }

  /** Money, with every amount that it can be. */
  coins(counts: readonly number[]): QuestReward {
    const { id, name } = coinOf(this.context.loaded);
    return { text: `${oneOf(counts)} ${name}`, item: this.context.link(id), standing: null };
  }

  /** What a player calls someone. */
  nameOf(personId: string): string | null {
    const { loaded, cast } = this.context;
    const own = loaded.rows.person.get(personId)?.facts.name ?? null;
    return shownText(cast.people.get(personId)?.name ?? own);
  }

  #merchants(shopId: string): Trader[] {
    const { loaded, cast } = this.context;
    return tradersOf(loaded, cast, shopId);
  }

  /** What a discount does to the prices of everyone whose shop accepts it. */
  prices(discountId: string): TradeChange[] {
    return priceChanges(this.context.loaded, discountId, (id) => this.#merchants(id));
  }

  /** What a merchant sells once a part of the goods is switched on. */
  newStock(shopId: string, part: string | null): TradeChange[] {
    const { rows } = this.context.loaded;
    const stock = rows.shop.get(shopId)?.stock.find(({ switchId }) => switchId === part);
    const [merchant] = this.#merchants(shopId);
    if (stock === undefined || merchant === undefined) return [];
    const itemsIn = ({ id }: Ref): Ref[] =>
      (rows.lootList.get(id)?.groups ?? []).flatMap(({ entries }) =>
        entries.flatMap(({ item, list }) => [
          ...(item === null ? [] : [item]),
          ...(list === null ? [] : itemsIn(list)),
        ]),
      );
    const all = [
      ...stock.items.map(({ ref }) => ref),
      ...stock.lists.flatMap(({ ref }) => itemsIn(ref)),
    ];
    const names = [...new Set(all.flatMap(({ id }) => this.context.link(id)?.name ?? []))];
    return names.length === 0 ? [] : [{ kind: "goods", who: merchant, goods: listed(names, "or") }];
  }

  /** The easiest way to a thing, as its own page tells it. */
  wayTo(
    itemId: string,
    quest: Quest,
    count = 1,
  ): {
    readonly text: string;
    /** The creatures that the text names. */
    readonly from: readonly CastLink[];
    readonly place: PlaceLink | null;
    readonly spots: readonly Spot[];
    readonly unconfirmed: string | null;
  } | null {
    const { world } = this.context;
    const page = this.items.pageOf.get(itemId);
    const source = page === undefined ? null : easiestSource(page.version.sources, world);
    if (page === undefined || source === null) return null;
    const { document, version } = page;
    const hunted =
      source.count * source.amount.to < count ? this.#hunt(version.sources, quest) : null;
    if (hunted !== null) return hunted;
    // On the page of the quest it goes without saying.
    const isOwn = ({ kind, quests }: Condition): boolean =>
      (kind === "quest" || kind === "later") &&
      quests.length > 0 &&
      quests.every((name) => name === quest.name);
    const conditions = source.conditions.filter((condition) => !isOwn(condition));
    const { text, place } = wayOf(
      { ...source, conditions },
      version.sources,
      { name: null, itemName: version.name, type: document.type },
      this.context,
    );
    return { text, from: [], place, spots: source.spots, unconfirmed: doubtIn(source.conditions) };
  }

  /** The nearest creatures that always leave a thing behind, for someone who needs more than lies about. */
  #hunt(sources: readonly Source[], quest: Quest) {
    const start = this.givers(quest.name ?? "")[0]?.spots[0];
    const away = ({ spots }: Source): number =>
      Math.min(
        ...spots.map(({ map, x, z }) =>
          start === undefined || map !== start.map
            ? Infinity
            : Math.hypot(x - start.x, z - start.z),
        ),
      );
    const near = sources
      .filter(
        ({ kind, page, chance, conditions }) =>
          kind === "creature" &&
          page !== null &&
          chance.kind === "certain" &&
          doubtIn(conditions) === null,
      )
      .toSorted((a, b) => away(a) - away(b));
    const kinds = unique(near, ({ from }) => from ?? "");
    const shown = kinds.slice(0, 3);
    if (shown.length === 0) return null;
    const names = shown.flatMap(({ from }) => from ?? []);
    const others = kinds.length > shown.length;
    return {
      text: others
        ? `${names.join(", ")} and other creatures drop it when you kill them.`
        : `${listed(names, "and")} ${names.length > 1 ? "drop" : "drops"} it when killed.`,
      from: shown.flatMap(({ page }) => page ?? []),
      place: null,
      spots: shown.flatMap(({ spots }) => spots.slice(0, 1)),
      unconfirmed: null,
    };
  }

  /** The achievements for how a quest went. One for going around a quest asks for something that isn't so. */
  achievementsAbout(quest: Quest): readonly { readonly name: string; readonly check: Check }[] {
    const asks = ({ kind, negated, value, questPart, checks }: Check): boolean =>
      !negated &&
      ((kind === "questVariable" &&
        value?.toLowerCase() !== "false" &&
        questPart?.quest.id === quest.id) ||
        checks.some(asks));
    return this.#awards.filter(({ check }) => asks(check));
  }

  /** The achievements that the state of a quest gives. The rules of a quest without a page watch for them. */
  achievements(run: QuestRun, quest: Quest): string[] {
    const given = this.#awards.filter(({ check }) =>
      run
        .after((one) => one.holds(check, { key: "", quest, graph: NO_GRAPH }))
        .every(({ run: { assumptions }, result }) => result && assumptions.length === 0),
    );
    return [...new Set(given.map(({ name }) => name))];
  }

  /** How a sentence goes on about someone whom it has named, such as `him`. */
  pronounOf(name: string, as: "subject" | "object"): string {
    const genders = new Set(
      this.context.loaded.snapshot.people
        .filter(({ facts }) => shownText(facts.name) === name)
        .map(({ facts }) => facts.gender),
    );
    const [gender = null] = genders.size === 1 ? genders : [];
    return pronounsOf(gender)[as];
  }

  /** The rows of the pages of places, which know who starts it at which spot. */
  givers(name: string): QuestGiver[] {
    const found = this.places.documents.flatMap((place) =>
      place.quests
        .filter(({ quest }) => quest === name)
        .map(({ from, page, where, spots, conditions }): QuestGiver => ({
          name: from,
          page,
          place: { kind: "place", name: where ?? place.name, address: place.address },
          spots,
          conditions,
        })),
    );
    const worth = ({ conditions, name: who }: QuestGiver) =>
      (doubtIn(conditions) === null ? 0 : 10) + (who === null ? 5 : 0) + conditions.length;
    const isSure = ({ conditions }: QuestGiver) => doubtIn(conditions) === null;
    return found
      .filter((one) => isSure(one) || !found.some(isSure))
      .sort((a, b) => worth(a) - worth(b));
  }

  link(quest: Quest | null | undefined): QuestLink | null {
    const name = this.context.world.questName(quest ?? null);
    return name === null || quest?.startsByItself === true ? null : { name, address: slug(name) };
  }

  /** What a move asks of the player. `stepsFor` says at which steps of a standing it is open. */
  conditions(
    needs: readonly Assumption[],
    stepsFor: (check: Check) => readonly number[],
  ): Condition[] {
    const seen = new Set<string>();
    const found = needs.flatMap((need) => {
      if (!isStanding(need.check)) return this.condition(need) ?? [];
      const whose = keyOfStanding(need.check);
      if (seen.has(whose)) return [];
      seen.add(whose);
      return this.#standing(need.check, stepsFor(need.check)) ?? [];
    });
    return unique(found, ({ text }) => text);
  }

  /** How good a standing has to be. Null when that of a new character will do. */
  #standing(check: Check, steps: readonly number[]): Condition | null {
    const [from] = steps;
    const { standings } = this.context.loaded.rules;
    if (from === undefined || steps.includes(standings.neutral)) return null;
    const isOpen = steps.length === standings.steps.length - from;
    const comparison = isOpen ? "GreaterOrEqualTo" : "EqualTo";
    return this.condition({
      check: { ...check, comparison, value: standings.steps[from]?.name ?? null },
      holds: true,
    });
  }

  /** What an assumption asks of the player, or null for what nobody can act on. */
  condition({ check, holds }: Assumption): Condition | null {
    if (!holds) return null;
    if (check.kind === "time" && check.during !== null) return appearsAt(check.during, "Only");
    if (check.kind === "item" || check.kind === "equipped" || check.kind === "bookRead")
      return null;
    const level = this.#levels.get(check);
    const wording =
      level === undefined ? this.#wording : new CheckWording(this.context.loaded, level);
    const ask = wording.ask(check);
    return ask && needCondition(ask, "Offers it", this.context.link);
  }

  /** What a talk asks for in which one reply wants a good standing and others something else. */
  #eitherStanding(
    run: QuestRun,
    move: Move,
    check: Check,
    ways: QuestWays,
    isOwn: (need: Assumption) => boolean,
  ): Condition[] {
    const { standings } = this.context.loaded.rules;
    const at = (step: number) =>
      ways
        .needsAt(run, move, check, step)
        .map((needs) => this.conditions(needs.filter(isOwn), () => []));
    const others = unique(at(standings.neutral), (set) => set.map(({ text }) => text).join());
    if (others.some((set) => set.length === 0)) return [];
    const steps = standings.steps.flatMap((_, step) =>
      at(step).some((set) => set.length === 0) ? [step] : [],
    );
    const good = this.#standing(check, steps);
    const all = [...others.filter((set) => set.length === 1), ...(good === null ? [] : [[good]])];
    return all.length === 0 ? [] : [all.length === 1 ? all[0]![0]! : eitherOf(all)];
  }

  /**
   * What the start asks for. `stepWith` names the step of another quest that brings what a check looks for:
   * null when nothing has to be done, and undefined when nobody knows.
   */
  needs(
    quest: Quest,
    start: Way,
    ways: QuestWays,
    stepWith: StepFinder,
  ): { readonly notes: QuestNote[]; readonly ties: QuestTie[] } {
    const notes = new Map<string, QuestNote>();
    const ties = new Map<string, QuestTie>();
    const add = (
      text: string,
      link: QuestLink | null,
      does: QuestFirst["does"],
      isForSome = false,
    ): void => {
      const about = link === null ? null : ({ kind: "first", does, isForSome } as const);
      notes.set(link?.address ?? text, { text, quest: link, pages: [], about });
    };
    const tie = (tied: QuestTie): void => {
      ties.set(`${tied.quest.address} ${tied.opens}`, tied);
    };
    let run = ways.begin();
    for (const [at, move] of start.moves.entries()) {
      for (const { check, holds } of move.needs) {
        if (check.kind === "race" && !holds) {
          const barred = this.#barred(quest, check, run, ways, stepWith);
          if (barred !== null) {
            const isDone = barred.tie?.from === END;
            add(barred.text, barred.tie?.quest ?? null, isDone ? "complete" : "reach", true);
            if (barred.tie !== null) tie(barred.tie);
          }
          continue;
        }
        const other = this.otherQuest(check, quest);
        const link = this.link(other);
        if (other === undefined || link === null) continue;
        const said = `"${link.name}"`;
        if (check.kind === "questState") {
          const isDone = check.value === "succeeded" || check.value === "completed";
          if (holds && isDone) {
            add(`Complete the quest ${said} first.`, link, "complete");
            tie({ quest: link, opens: true, from: END, who: null });
          } else if (holds ? check.value === "started" : check.value === "unstarted") {
            add(`Start the quest ${said} first.`, link, "start");
            tie({ quest: link, opens: true, from: null, who: null });
          }
        } else if (check.kind === "questVariable") {
          if (!holds) {
            const later = run.withVariable(other.id, check.name ?? "", check.value ?? "True");
            const last = ways.replay(later, start.moves.slice(at));
            const step = stepWith(other, check);
            if (last?.run.stateOf(quest.id) !== "started" && step != null)
              tie({ quest: link, opens: false, from: step, who: null });
            continue;
          }
          const step = stepWith(other, check);
          if (step === null) continue;
          add(
            step === undefined
              ? `It depends on how far you are in the quest ${said}.`
              : `${capitalized(doing(step, link))} first.`,
            link,
            step === END ? "complete" : "reach",
          );
          if (step !== undefined) tie({ quest: link, opens: true, from: step, who: null });
        } else if (check.kind === "questObjective" && holds && check.value === "started") {
          const { phase, objective } = check.questPart ?? {};
          const row = other.phases
            .find(({ number }) => number === phase)
            ?.objectives.find(({ number }) => number === objective);
          const title = (spoken(row?.info) ?? spoken(row?.name))?.replace(/\.$/, "") ?? null;
          const isStill = !this.#startsAfter(quest, other, ways);
          const step = title === null ? "" : `the step "${title}"`;
          add(
            title === null
              ? `Only during the quest ${said}.`
              : isStill
                ? `Only during the quest ${said}, from ${step} on.`
                : `Get to ${step} of the quest ${said} first.`,
            link,
            title === null || isStill ? "continue" : "reach",
          );
          tie({ quest: link, opens: true, from: title ?? null, who: null, isReached: true });
        } else if (holds && !notes.has(link.address))
          add(`Only during the quest ${said}.`, link, "continue");
      }
      const isOwn = ({ check }: Assumption) => this.otherQuest(check, quest) === undefined;
      const own = move.needs.filter(isOwn);
      const standing = own.find(({ check }) => isStanding(check))?.check;
      for (const { text } of standing === undefined
        ? this.conditions(own, () => [])
        : this.#eitherStanding(run, move, standing, ways, isOwn))
        add(text, null, "continue");
      run = move.run;
    }
    return { notes: [...notes.values()], ties: [...ties.values()] };
  }

  /** Whether a quest can also start once another one is over. */
  #startsAfter(quest: Quest, other: Quest, ways: QuestWays): boolean {
    return ways
      .movesFrom(ways.begin())
      .some(
        ({ run, needs }) =>
          run.stateOf(quest.id) === "started" &&
          needs.some(
            ({ check, holds }) =>
              holds &&
              check.kind === "questState" &&
              check.value === "succeeded" &&
              check.questPart?.quest.id === other.id,
          ),
      );
  }

  /** What a people has to do before it can start a quest that everyone else gets at once. */
  #barred(
    quest: Quest,
    race: Check,
    run: QuestRun,
    ways: QuestWays,
    stepWith: StepFinder,
  ): { readonly text: string; readonly tie: QuestTie | null } | null {
    const names = [
      ...race.subjects.map(({ id }) => this.context.loaded.rows.race.get(id)?.name ?? null),
      ...race.names,
    ].flatMap((name) => shownText(name) ?? []);
    const chosen = [...new Set(names)].map((name) => choiceOf(this.context.loaded, name));
    const who = `${/^[aeiou]/i.test(chosen[0] ?? "") ? "an" : "a"} ${listed(chosen, "or")}`;
    const open = ways
      .movesFrom(run)
      .filter(
        (move) =>
          move.run.stateOf(quest.id) === "started" &&
          move.needs.some(({ check, holds }) => check.kind === "race" && holds),
      );
    if (open.length === 0) return { text: `You can't start it as ${who}.`, tie: null };
    const asked = open.map(({ needs }) =>
      needs.flatMap(({ check, holds }) => {
        const other = holds ? this.otherQuest(check, quest) : undefined;
        const link = this.link(other);
        const step = other === undefined || link === null ? null : stepWith(other, check);
        return link === null || step == null ? [] : [{ link, step }];
      }),
    );
    const [first] = asked.flat();
    if (first === undefined || asked.some((one) => one.length === 0)) return null;
    return {
      text: `As ${who} you have to ${doing(first.step, first.link)} first.`,
      tie: { quest: first.link, opens: true, from: first.step, who },
    };
  }

  /** The quest on which a check depends. A variable can belong to one quest and be set by another. */
  otherQuest(check: Check, own: Quest): Quest | undefined {
    const { rows } = this.context.loaded;
    if (!check.kind.startsWith("quest")) return undefined;
    const id = check.questPart?.quest.id;
    if (id === undefined || id === own.id) return undefined;
    if (check.kind !== "questVariable") return rows.quest.get(id);
    const setters = new Set(
      this.#steps
        .filter(
          ({ action }) =>
            action.kind === "setQuestVariable" &&
            action.name === check.name &&
            action.value === (check.value ?? "True") &&
            action.questPart?.quest.id === id,
        )
        .flatMap(({ story }) => (story.quest === null ? [] : [story.quest])),
    );
    const [setter] = setters;
    return setters.size === 1 ? setter : rows.quest.get(id);
  }

  closes(quest: Quest, ways: QuestWays, scene: QuestScene, ties: readonly QuestTie[]): QuestNote[] {
    const { loaded, cast } = this.context;
    const notes: QuestNote[] = [];
    const rivals = new Set<string>();
    for (const { story, action } of this.#steps)
      if (
        action.kind === "setQuestState" &&
        action.value === "failed" &&
        story.quest?.id === quest.id &&
        action.questPart != null
      )
        rivals.add(action.questPart.quest.id);
    const before = new Set<string>();
    const during = new Set<string>();
    for (const { who, failsOnDeath, needed } of quest.requiredPeople) {
      if (!failsOnDeath) continue;
      for (const id of scene.rules.peopleIn(who, quest)) {
        const name = shownText(loaded.rows.person.get(id)?.facts.name ?? null);
        if (name === null) continue;
        if (needed.includes("BeforeQuest")) before.add(name);
        if (needed.includes("DuringQuest")) during.add(name);
      }
    }
    // A quest that hasn't begun can't fail.
    const whenOf = (name: string) =>
      !during.has(name) ? "before" : before.has(name) ? "always" : "during";
    for (const [when, names] of Map.groupBy(new Set([...before, ...during]), whenOf)) {
      const found = names.map((name) => ({
        name,
        page: cast.linkOf(name, "person") ?? cast.linkOf(name, "creature"),
      }));
      const who = found.map(({ name, page }) => page?.name ?? name);
      const dead = listed(who, "or");
      const text = {
        before: `You can't start it anymore once ${dead} is dead.`,
        during: `The quest fails if ${dead} dies while you are on it.`,
        always: `If ${dead} dies, the quest fails and you can't start it anymore.`,
      }[when];
      notes.push({
        text,
        quest: null,
        pages: found.flatMap(({ page }) => page ?? []),
        about: null,
      });
    }
    const others = new Map<string, QuestNote>();
    for (const { story, action } of this.#steps) {
      if (action.kind !== "setQuestState" || action.value !== "failed") continue;
      const isOurs = action.questPart?.quest.id === quest.id;
      const link = story.quest?.id === quest.id ? null : this.link(story.quest);
      if (isOurs && link !== null)
        others.set(link.address, {
          text: rivals.has(story.quest?.id ?? "")
            ? `You can only complete this quest or "${link.name}", not both.`
            : `The quest "${link.name}" can lock you out of this one.`,
          quest: link,
          pages: [],
          about: null,
        });
    }
    for (const { quest: link, opens, from } of ties)
      if (!opens)
        others.set(link.address, {
          text: `You can't start it anymore ${from === END ? "once you complete" : `after the step "${from}" of`} the quest "${link.name}".`,
          quest: link,
          pages: [],
          about: null,
        });
    notes.unshift(...others.values());
    // A reply can turn the quest down for good before it starts.
    const refusals = new Set<string>();
    let run = ways.begin();
    for (const move of [null, ...(ways.start()?.moves ?? [])]) {
      if (move !== null) run = move.run;
      if (run.stateOf(quest.id) !== "unstarted") break;
      for (const { act, run: after, needs } of ways.movesFrom(run)) {
        const reply = act.kind === "talk" ? act.replies.at(-1) : undefined;
        const isDemanding = needs.some(({ check, holds }) => holds && check.kind !== "once");
        if (after.stateOf(quest.id) !== "failed" || reply === undefined || isDemanding) continue;
        const words = said(reply);
        if (words !== null) refusals.add(words);
      }
    }
    for (const words of refusals)
      notes.push({
        text: `You can't start it anymore after the reply "${words.replace(/"/g, "'")}"`,
        quest: null,
        pages: [],
        about: null,
      });
    return notes;
  }

  /** The checks of the achievements, which look at quests from outside. */
  get watching(): Check[] {
    return this.#awards.map(({ check }) => check);
  }
}
