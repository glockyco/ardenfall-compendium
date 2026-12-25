import type { Check, Quest } from "../../../contract/generated/snapshot.ts";
import { type Assumption, isStanding, keyOfStanding, type QuestRun } from "../rules/quest-run.ts";
import { NEUTRAL, STANDINGS } from "../rules/standings.ts";
import { clock, eitherOf } from "./conditions.ts";
import type {
  CastLink,
  Condition,
  PlaceLink,
  QuestGiver,
  QuestLink,
  QuestNote,
  QuestReward,
  Source,
  Spot,
} from "./document.ts";
import { easiestSource, wayOf } from "./easiest.ts";
import { doubtIn } from "./gate.ts";
import type { PublishedItems } from "./items.ts";
import type { PublishedPlaces } from "./places.ts";
import { type Move, NO_GRAPH, type QuestScene, QuestWays, type Way } from "./quest-ways.ts";
import { CheckWording, type Step, stepsOf } from "./stories.ts";
import { capitalized, listed, said, shownText, slug, unique } from "./text.ts";

/** In place of a step, for what only the end of a quest brings. */
export const END = "";

/** What the rest of the site and the export know about a quest, in the words of its page. */
export class QuestFacts {
  readonly #steps: readonly Step[];
  readonly #wording: CheckWording;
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
  }

  get context() {
    return this.items.context;
  }

  /** The public site has nothing that isn't proven. */
  get isPublic(): boolean {
    return this.items.context.world.audience === "public";
  }

  coins(count: number): QuestReward {
    const { id, name } = this.#wording.coin();
    return { text: `${count} ${name}`, item: this.context.link(id) };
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
  } | null {
    const { world, cast } = this.context;
    const page = this.items.pageOf.get(itemId);
    const source = page === undefined ? null : easiestSource(page.version.sources, world);
    if (page === undefined || source === null) return null;
    const { document, version } = page;
    const hunted =
      source.count * source.amount.to < count ? this.#hunt(version.sources, quest) : null;
    if (hunted !== null) return hunted;
    const { text, place } = wayOf(
      source,
      { name: null, itemName: version.name, type: document.type },
      cast,
    );
    // On the page of the quest it goes without saying.
    const name = quest.name ?? "";
    return {
      text: text
        .replace(` during the quest "${name}"`, "")
        .replace(` Not there at the start. Depends on the quest "${name}".`, ""),
      from: [],
      place,
      spots: source.spots,
    };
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
    if (from === undefined || steps.includes(NEUTRAL)) return null;
    const isOpen = steps.length === STANDINGS.length - from;
    const comparison = isOpen ? "GreaterOrEqualTo" : "EqualTo";
    return this.condition({
      check: { ...check, comparison, value: STANDINGS[from]?.name ?? null },
      holds: true,
    });
  }

  /** What an assumption asks of the player, or null for what nobody can act on. */
  condition({ check, holds }: Assumption): Condition | null {
    if (!holds) return null;
    if (check.kind === "time" && check.during !== null) {
      const hours = `${clock(check.during.from)} to ${clock(check.during.to)}`;
      return {
        kind: "appears",
        text: `Only from ${hours}.`,
        short: hours,
        items: [],
        factions: [],
      };
    }
    if (check.kind === "item" || check.kind === "equipped" || check.kind === "bookRead")
      return null;
    const { text, itemIds } = this.#wording.of(check);
    if (text === null) return null;
    return {
      kind: "needs",
      text: `Needs ${text}.`,
      short: capitalized(text.replace(/^the /, "")),
      items: itemIds.flatMap((id) => this.context.link(id) ?? []),
      factions:
        check.kind === "factionStanding"
          ? check.subjects.flatMap(
              ({ id }) => shownText(this.context.loaded.rows.faction.get(id)?.name ?? null) ?? [],
            )
          : [],
    };
  }

  /** What a talk asks for in which one reply wants a good standing and others something else. */
  #eitherStanding(
    run: QuestRun,
    move: Move,
    check: Check,
    ways: QuestWays,
    isOwn: (need: Assumption) => boolean,
  ): Condition[] {
    const at = (step: number) =>
      ways
        .needsAt(run, move, check, step)
        .map((needs) => this.conditions(needs.filter(isOwn), () => []));
    const others = unique(at(NEUTRAL), (set) => set.map(({ text }) => text).join());
    if (others.some((set) => set.length === 0)) return [];
    const steps = STANDINGS.flatMap((_, step) =>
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
    stepWith: (other: Quest, check: Check) => string | null | undefined,
  ): QuestNote[] {
    const notes = new Map<string, QuestNote>();
    const add = (text: string, link: QuestLink | null): void => {
      notes.set(link?.address ?? text, { text, quest: link, pages: [] });
    };
    let run = ways.begin();
    for (const move of start.moves) {
      for (const { check, holds } of move.needs) {
        const other = this.#otherQuest(check, quest);
        const link = this.link(other);
        if (other === undefined || link === null) continue;
        const said = `"${link.name}"`;
        if (check.kind === "questState" && holds) {
          if (check.value === "succeeded" || check.value === "completed")
            add(`Finish the quest ${said} first.`, link);
          else if (check.value === "started") add(`Start the quest ${said} first.`, link);
        } else if (check.kind === "questVariable" && holds) {
          const step = stepWith(other, check);
          if (step !== null)
            add(
              step === undefined
                ? `It depends on how far you are in the quest ${said}.`
                : step === END
                  ? `Finish the quest ${said} first.`
                  : `Do the step "${step}" of the quest ${said} first.`,
              link,
            );
        } else if (holds) add(`Only during the quest ${said}.`, link);
      }
      const isOwn = ({ check }: Assumption) => this.#otherQuest(check, quest) === undefined;
      const own = move.needs.filter(isOwn);
      const standing = own.find(({ check }) => isStanding(check))?.check;
      for (const { text } of standing === undefined
        ? this.conditions(own, () => [])
        : this.#eitherStanding(run, move, standing, ways, isOwn))
        add(text, null);
      run = move.run;
    }
    return [...notes.values()];
  }

  /** The quest on which a check depends. A variable can belong to one quest and be set by another. */
  #otherQuest(check: Check, own: Quest): Quest | undefined {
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

  closes(quest: Quest, ways: QuestWays, scene: QuestScene): QuestNote[] {
    const { loaded, cast } = this.context;
    const notes: QuestNote[] = [];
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
    const whenOf = (name: string): string =>
      listed(
        [...(before.has(name) ? ["before"] : []), ...(during.has(name) ? ["during"] : [])],
        "or",
      );
    for (const [when, names] of Map.groupBy(new Set([...before, ...during]), whenOf)) {
      const found = names.map((name) => ({
        name,
        page: cast.linkOf(name, "person") ?? cast.linkOf(name, "creature"),
      }));
      const who = found.map(({ name, page }) => page?.name ?? name);
      notes.push({
        text: `The quest fails if ${listed(who, "or")} dies ${when} it.`,
        quest: null,
        pages: found.flatMap(({ page }) => page ?? []),
      });
    }
    const others = new Map<string, QuestNote>();
    for (const { story, action } of this.#steps) {
      if (action.kind !== "setQuestState" || action.value !== "failed") continue;
      const isOurs = action.questPart?.quest.id === quest.id;
      const link = story.quest?.id === quest.id ? null : this.link(story.quest);
      if (isOurs && link !== null)
        others.set(link.address, {
          text: `The quest "${link.name}" can close this one for good.`,
          quest: link,
          pages: [],
        });
    }
    notes.push(...others.values());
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
        text: `You can't start it any more after the answer "${words.replace(/"/g, "'")}"`,
        quest: null,
        pages: [],
      });
    return notes;
  }

  /** The checks of the achievements, which look at quests from outside. */
  get watching(): Check[] {
    return this.#awards.map(({ check }) => check);
  }
}
