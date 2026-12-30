import type { Check, Quest } from "../../../contract/generated/snapshot.ts";
import type { QuestRun, RunEvent } from "../rules/quest-run.ts";
import type {
  QuestDocument,
  QuestFollow,
  QuestGiver,
  QuestLink,
  QuestNote,
  QuestOption,
  QuestReward,
  QuestStep,
} from "./document.ts";
import { doubtIn } from "./gate.ts";
import type { Cast } from "./cast.ts";
import type { PublishedItems } from "./items.ts";
import type { PublishedPlaces } from "./places.ts";
import { type Alternative, ChoiceReader, type LaterTalk } from "./quest-choices.ts";
import { ChangeReader } from "./quest-changes.ts";
import {
  END,
  QuestFacts,
  type QuestPromise,
  type QuestTie,
  type StepFinder,
  note,
} from "./quest-facts.ts";
import { unknownIn as unknownRules } from "./quest-kinds.ts";
import { type Pay, ResultReader } from "./quest-results.ts";
import { sceneOf, unreadTriggers } from "./quest-scene.ts";
import { StepReader, type Task } from "./quest-steps.ts";
import {
  LIMITS,
  type Move,
  NO_GRAPH,
  nameOfMove,
  tasksOf,
  type QuestScene,
  QuestWays,
  type SearchLimits,
  type Way,
} from "./quest-ways.ts";
import { questName } from "./quests.ts";
import { atPlace } from "./at-place.ts";
import { capitalized, listed, slug, unique } from "./text.ts";
import { tradeText, wayOfPrices } from "./trade.ts";

export interface PublishedQuests {
  readonly documents: readonly QuestDocument[];
  /** The quests whose ways nobody knows for sure, because the search reached a bound, and which one. */
  readonly cut: ReadonlyMap<string, readonly string[]>;
  /** The names by the reason why they have no page. For the person who runs the build, never for readers. */
  readonly leftOut: ReadonlyMap<string, readonly string[]>;
}

/** The pages of the quests that a player can start in a conversation, a place or by an object. */
export function publishQuests(
  items: PublishedItems,
  places: PublishedPlaces,
  /** For a check of a few quests, or of what happens at the bounds of the search. */
  { isWanted = () => true, limits = LIMITS, keepsAll = false }: Partial<QuestSearch> = {},
): PublishedQuests {
  const publisher = new QuestPublisher(items, places, limits, keepsAll);
  const leftOut = new Map<string, string[]>();
  const documents = items.context.loaded.snapshot.quests.filter(isWanted).flatMap((quest) => {
    const result = publisher.document(quest);
    if (typeof result !== "string") return [result];
    leftOut.set(result, [...(leftOut.get(result) ?? []), quest.name ?? quest.id]);
    return [];
  });
  return {
    documents: withFollowing(documents, publisher.ties, publisher.promises).sort((a, b) =>
      a.address.localeCompare(b.address, "en"),
    ),
    cut: publisher.cut,
    leftOut,
  };
}

/** Tells every quest which others hang on it, and which of them can't start once another one is over. */
function withFollowing(
  documents: readonly QuestDocument[],
  ties: ReadonlyMap<string, readonly QuestTie[]>,
  promises: readonly QuestPromise[],
): QuestDocument[] {
  const links = documents.flatMap(({ address, name }) =>
    (ties.get(address) ?? []).map((tie) => ({ ...tie, other: { name, address } })),
  );
  const areRivals = (one: string, two: string) =>
    [
      [one, two],
      [two, one],
    ].every(([own, rival]) =>
      documents
        .find(({ address }) => address === own)
        ?.closes.some(({ quest }) => quest?.address === rival),
    );
  // Whoever finishes one of two rivals never gets what follows the other.
  const barred = links.flatMap(({ quest, opens, from, who, other }) =>
    opens && from === END && who === null
      ? documents
          .filter(({ address }) => areRivals(address, quest.address))
          .map(({ name, address }) => ({ by: { name, address }, other }))
      : [],
  );
  return documents.map((one) => {
    const own = links.filter(({ quest }) => quest.address === one.address);
    const isRival = ({ address }: QuestLink) => areRivals(one.address, address);
    const leading = own.filter(({ opens, other }) => opens && !isRival(other));
    const blocking = [
      ...own.filter(({ opens }) => !opens),
      ...barred
        .filter(({ by }) => by.address === one.address)
        .map(({ other }) => ({ from: END, who: null, other })),
    ];
    const rivals = own.filter(({ opens, other }) => opens && isRival(other));
    return {
      ...one,
      steps: one.steps.map((step, at) => ({
        ...step,
        hints: [
          ...step.hints,
          ...blocking
            .filter(({ from }) => placeOf(one, from) === at + 1)
            .map(({ other }) => ({
              text: `After this you can't start "${other.name}" anymore.`,
              quest: other,
              pages: [],
              about: null,
            })),
          ...unique(
            promises.filter(
              ({ quest, from }) => quest.address === one.address && placeOf(one, from) === at + 1,
            ),
            ({ text }) => text,
          ).map(({ text }) => note(text)),
        ],
      })),
      closes: [
        ...barred
          .filter(({ other }) => other.address === one.address)
          .map(({ by }) => ({
            text: `You can't start it anymore once you complete the quest "${by.name}".`,
            quest: by,
            pages: [],
            about: null,
          })),
        ...one.closes.map((note) => {
          const rival = rivals.find(({ other }) => other.address === note.quest?.address);
          return rival === undefined ? note : { ...note, text: rivalry(one, rival) };
        }),
      ],
      leadsTo: following(one, leading),
      blocks: following(one, blocking),
    };
  });
}

type Following = Pick<QuestTie, "from" | "who" | "isReached"> & { readonly other: QuestLink };

/** After how many steps something holds that comes with a step of a quest or with its end. */
function placeOf({ name, steps }: QuestDocument, from: string | null, isReached = false): number {
  if (from === null) return 0;
  if (from === END) return steps.length;
  const at = steps.findIndex(({ title }) => title === from);
  if (at < 0) throw new Error(`${name} has no step "${from}", on which another quest hangs`);
  return isReached ? at : at + 1;
}

/** The quests that hang on one, in the order in which a player comes to it. */
function following(one: QuestDocument, all: readonly Following[]): QuestFollow[] {
  const whenOf = ({ from, who, isReached }: Following): string => {
    const at = placeOf(one, from, isReached);
    const when =
      at === 0
        ? "From the start of this quest"
        : from === END
          ? "After this quest"
          : isReached === true
            ? `Once you get to "${from}"`
            : `After "${from}"`;
    return who === null ? when : `${when}, if you are ${who}`;
  };
  // The end itself comes after everything that the last step brings.
  const orderOf = ({ from, isReached }: Following) =>
    from === END ? Infinity : placeOf(one, from, isReached);
  return all
    .toSorted((a, b) => (orderOf(a) === orderOf(b) ? 0 : orderOf(a) - orderOf(b)))
    .map((each) => ({ quest: each.other, when: whenOf(each) }));
}

/** What a player has to know about a quest that starts during another one, when only one of them can end well. */
function rivalry(one: QuestDocument, { from, isReached, other }: Following): string {
  return placeOf(one, from, isReached) === 0
    ? `You can start "${other.name}" during this quest, but you can only complete one of the two.`
    : `You can also start "${other.name}" ${isReached === true ? "once you get to" : "after"} "${from}", but you can only complete one of the two.`;
}

export interface QuestSearch {
  readonly isWanted: (quest: Quest) => boolean;
  readonly limits: SearchLimits;
  /** Whether every difference makes another state, also one that nothing asks for. The tests compare with it. */
  readonly keepsAll: boolean;
}

/** A task that stands beside the main way. */
interface Beside {
  readonly at: number;
  readonly length: number;
  readonly name: string;
  /** The steps of the main way that it saves. */
  readonly saves: readonly number[];
  readonly step: QuestStep;
}

/** Which steps of a quest are unconfirmed, in the words of the journal. Null when none is. */
function doubtOf(steps: readonly QuestStep[]): string | null {
  const doubted = steps.filter(({ unconfirmed }) => unconfirmed !== null);
  if (doubted.length === 0) return null;
  const titles = listed(doubted.map(({ title }) => `"${title}"`), "and"); // prettier-ignore
  const reasons = [...new Set(doubted.map(({ unconfirmed }) => unconfirmed))];
  const [reason = "", other] = reasons;
  // Such as how high something lies. A reason that only says so again adds nothing.
  const more = other === undefined && !/unconfirmed/.test(reason ?? "") ? ` ${reason}` : "";
  return `The step${doubted.length > 1 ? "s" : ""} ${titles} ${doubted.length > 1 ? "are" : "is"} unconfirmed.${more}`;
}

class QuestPublisher {
  readonly cut = new Map<string, readonly string[]>();
  /** How the starts of the quests hang on each other, by the address of the quest that starts. */
  readonly ties = new Map<string, readonly QuestTie[]>();
  readonly promises: QuestPromise[] = [];
  readonly #facts: QuestFacts;

  constructor(
    items: PublishedItems,
    places: PublishedPlaces,
    private readonly limits: SearchLimits,
    private readonly keepsAll: boolean,
  ) {
    this.#facts = new QuestFacts(items, places);
  }

  /** The document, or why there is none. */
  document(quest: Quest): QuestDocument | string {
    const { world } = this.#facts.context;
    if (quest.disabled) return "switched off";
    const name = questName(quest);
    if (name === null) return "without a name in the journal";
    if (quest.startsByItself) return "starts with the game";
    const marks = world.marksOf(world.chain.quest(quest));
    if (marks === null) return "cut off or without proof";
    const scene = sceneOf(this.#facts.context, quest, this.#facts.watching, this.keepsAll);
    const unknown = [...unknownIn(scene), ...unreadTriggers(scene)];
    if (unknown.length > 0) {
      this.cut.set(name, unknown);
      return "with rules that nobody has read";
    }
    const ways = new QuestWays(scene, this.limits);
    const start = ways.start();
    if (ways.cuts.length > 0) return this.#stop(name, ways);
    if (start === null) return "without a known start";
    const main = ways.mainWay(start.run);
    if (ways.cuts.length > 0) return this.#stop(name, ways);
    if (main === null) {
      this.cut.set(name, ["no known way leads to a good end"]);
      return "without a known way to a good end";
    }
    const stepWith: StepFinder = (other, check) => this.#stepWith(other, check);
    const pages = new QuestReader(this.#facts, scene, ways, start, main, stepWith);
    const { steps, ...rest } = pages.read();
    this.promises.push(...pages.promises);
    const { notes, ties } = this.#facts.needs(quest, start, ways, stepWith);
    this.ties.set(slug(name), ties);
    const closes = this.#facts.closes(quest, ways, scene, ties);
    // Only now has every search of the page run.
    if (ways.cuts.length > 0) return this.#stop(name, ways);
    // The step itself names the reason, such as how high something lies.
    const doubt = doubtOf(steps) ?? doubtIn(marks);
    const isOpen = steps.some(({ choice }) =>
      choice?.options.some((option) => option.ways.some((way) => way.unconfirmed !== null)),
    );
    if ((doubt !== null || isOpen) && this.#facts.onlyProven)
      return "with a step that isn't proven";
    const starts = this.#facts.givers(name);
    const [first] = starts;
    if (first === undefined) return "without a known place to start";
    return {
      kind: "quest",
      address: slug(name),
      name,
      opening: openingOf(first, this.#facts.context.cast),
      about: pages.about(),
      starts,
      needs: notes,
      closes,
      leadsTo: [],
      blocks: [],
      steps,
      ...rest,
      unconfirmed: doubt,
      guide: null,
    };
  }

  /**
   * The step of a quest after which a check holds. Null when it holds from the start, and undefined when the
   * main way never brings it.
   */
  #stepWith(quest: Quest, check: Check): string | null | undefined {
    const scene = sceneOf(this.#facts.context, quest, this.#facts.watching, this.keepsAll);
    const ways = new QuestWays(scene, this.limits);
    const start = ways.start();
    const main = start === null ? null : ways.mainWay(start.run);
    if (start === null || main === null || ways.cuts.length > 0) return undefined;
    const holdsIn = (run: QuestRun) =>
      run
        .after((one) => one.holds(check, { key: "", quest, graph: NO_GRAPH }))
        .every(({ result }) => result);
    if (holdsIn(start.run)) return null;
    const isIt = ({ run }: Move) => holdsIn(run);
    // A task beside the main way can bring it too.
    const way = main.moves.some(isIt) ? main : ways.wayToEnd(start.run, { isIt, about: null });
    if (way === null) return undefined;
    const at = way.moves.findIndex(isIt);
    if (way.moves[at]?.run.stateOf(quest.id) === "succeeded") return END;
    const steps = new StepReader(this.#facts, scene, ways, []);
    return steps.tasks(way.moves, start.run, []).find((task) => task.at >= at)?.step.title;
  }

  #stop(name: string, ways: QuestWays): string {
    this.cut.set(name, ways.cuts);
    return "with ways that nobody knows for sure";
  }
}

/** Puts the ways through one quest together to the steps, the choices and the end of its page. */
class QuestReader {
  readonly #quest: Quest;
  readonly #facts: QuestFacts;
  readonly #about: readonly RunEvent[];
  readonly #steps: StepReader;
  readonly #results: ResultReader;
  readonly #choices: ChoiceReader;
  readonly #changes: ChangeReader;

  constructor(
    facts: QuestFacts,
    scene: QuestScene,
    private readonly ways: QuestWays,
    private readonly start: Way,
    private readonly main: Way,
    stepWith: StepFinder,
  ) {
    this.#quest = scene.quest;
    this.#facts = facts;
    this.#about = start.moves.flatMap(({ events }) => events);
    this.#steps = new StepReader(facts, scene, ways, this.#about);
    this.#results = new ResultReader(facts, scene, this.#steps);
    const begun = start.moves.flatMap(({ needs }) =>
      needs.flatMap(({ check }) => check.questPart?.quest.id ?? []),
    );
    this.#changes = new ChangeReader(facts, scene, new Set(begun), ways, stepWith);
    this.#choices = new ChoiceReader(facts, ways, start, this.#steps, this.#results, scene);
  }

  get promises(): readonly QuestPromise[] {
    return this.#changes.promises;
  }

  about(): string | null {
    return this.#steps.aboutLines()[0] ?? null;
  }

  read(
    isAtTheEnd = false,
  ): Pick<
    QuestDocument,
    "shortcuts" | "steps" | "rewards" | "bargains" | "afterwards" | "changes" | "early" | "ending"
  > {
    const { main, start } = this;
    const runs = [start.run, ...main.moves.map(({ run }) => run)];
    const choices = this.#choices.choices(main, runs);

    // An end that asks for something before the quest or beside it lies on no way that begins on the main one.
    const seen = [
      this.#results.result(main.moves, start.run),
      ...[...choices.values()].flat().map(({ result }) => result),
    ];
    const earlier: { readonly titles: readonly string[]; readonly lines: readonly string[] }[] = [];
    for (const end of this.#results.otherEnds(seen)) {
      const found = this.#choices.endBeside(main, end);
      if (found === null) continue;
      const { at, option, titles } = found;
      // When the last words are the same, an earlier task has decided it, and its step says so.
      if (!isAtTheEnd && nameOfMove(option.move) === nameOfMove(main.moves.at(-1) ?? option.move))
        earlier.push({ titles, lines: option.result.closing });
      else choices.set(at, [...(choices.get(at) ?? []), option]);
    }

    const spared = new Map<number, readonly (readonly string[])[]>();
    for (const at of new Set([...choices.keys(), main.moves.length - 1])) {
      const all = choices.get(at) ?? [];
      const more = this.#choices.afterDeaths(main, at, all);
      // Where nothing else is to decide, a sentence says that a death changes nothing.
      if (all.length === 0)
        spared.set(
          at,
          more.flatMap(({ kills = [] }) => kills.map(({ people }) => people)),
        );
      else if (more.length > 0) choices.set(at, [...all, ...more]);
    }
    // What fails the quest stands below every way to end it well.
    for (const [at, all] of choices)
      choices.set(
        at,
        all.toSorted((a, b) => Number(a.result.isLost) - Number(b.result.isLost)),
      );

    const { common, own } = this.#changesOf(main, choices);
    // What only one choice leads to stays with it.
    const steps: Task[] = [];
    const skipped = new Set<string>();
    let done = 0;
    for (const { phase, at, step } of this.#steps.tasks(main.moves, start.run, this.#about)) {
      const before = [...choices].filter(([index]) => index < at).flatMap(([, one]) => one);
      const going = before.filter(({ result }) => !result.isLost);
      if (phase !== null && going.some(({ result }) => !result.phases.has(phase))) continue;
      const choice = choices.get(at) ?? (this.#choices.hasOtherNeeds(main, at) ? [] : null);
      const moves = main.moves.slice(done, at + 1);
      const warnings = this.#changes.warnings(moves, runs.slice(done, at + 1));
      const asides = this.#changes
        .asides(moves, runs.slice(done, at + 1))
        .filter(
          ({ text }) =>
            !steps.some(({ step: { hints } }) => hints.some((one) => one.text === text)),
        );
      const gifts = this.#giftsAt(done, at, main, runs);
      const deadly = choice === null ? this.#skippedBy(main, done, at, runs) : [];
      for (const { people } of deadly) skipped.add(people.join());
      const also = this.#sparedBy(
        (spared.get(at) ?? []).filter((people) => !skipped.has(people.join())),
      );
      const hinted = {
        ...step,
        hints: [...warnings, ...asides, ...gifts, ...deadly.map(({ hint }) => hint), ...also],
      };
      done = at + 1;
      steps.push({
        phase,
        at,
        step:
          choice === null
            ? hinted
            : withChanges(this.#choices.withOptions(hinted, main, at, choice), own.get(at) ?? []),
      });
    }
    const final = this.#results.result(main.moves, start.run);
    const all = [...choices.values()].flat().filter(({ result }) => !result.isLost);
    const usual = this.#results.pay([this.#results.paid(main.moves)]).map(({ text }) => text);
    // Every other gain either comes with every good end or isn't certain.
    const certain = [...final.gains]
      .filter(([key]) =>
        all.every(({ result, move }) => result.gains.has(key) || this.#gaveBefore(main, move, key)),
      )
      .flatMap(([key, gain]) => (usual.includes(key) ? [] : gain));
    const rewards = [...this.#payOf(main, choices), ...certain];
    const ending = final.closing.filter((line) =>
      all.every(({ result }) => result.closing.includes(line)),
    );
    const later = this.#choices.afterwards(this.#choices.endsOf(main, choices), runs.slice(0, -1));
    // An option without a line of its own leaves a reader with what the journal says to every end.
    const last = choices.get(Math.max(...choices.keys()));
    const hasOwn = (lines: readonly string[]) => lines.some((line) => !ending.includes(line));
    const isTold =
      last !== undefined &&
      hasOwn(final.closing) &&
      last.every(({ result }) => result.isLost || hasOwn(result.closing));
    let shown = this.#withOthers(steps, main.moves, runs);
    let isSplit = false;
    for (const { titles, lines } of earlier) {
      const has = ({ title }: QuestStep) => title === titles.at(-1);
      if (!shown.some((step) => has(step) || step.instead.some(has))) return this.read(true);
      const without = (some: readonly string[], others: readonly string[]) =>
        some.filter((line) => !others.includes(line));
      const then = (step: QuestStep, said: readonly string[]) => ({
        ...step,
        hints: [
          ...step.hints,
          ...said.map((line) => ({
            text: `The journal then ends with "${line.replace(/"/g, "'")}"`,
            quest: null,
            pages: [],
            about: null,
          })),
        ],
      });
      shown = shown.map((step) => {
        if (has(step)) return then(step, without(lines, final.closing));
        if (!step.instead.some(has)) return step;
        isSplit = true;
        const instead = step.instead.map((one) =>
          has(one) ? then(one, without(lines, final.closing)) : one,
        );
        return { ...then(step, without(final.closing, lines)), instead };
      });
    }
    return {
      shortcuts: this.#shortcuts(shown, steps, main, runs, choices),
      steps: shown,
      rewards,
      bargains: this.#choices.bargains(main),
      afterwards: later.flatMap(({ payment }) => payment ?? []),
      changes: [...common, ...this.#tradeAfter(later, shown, common)],
      early: this.#early(shown, common),
      ending: isTold || isSplit ? [] : ending,
    };
  }

  /** What is different after every good end, and what only after one of the options, by the step of its choice. */
  #changesOf(
    main: Way,
    choices: ReadonlyMap<number, readonly Alternative[]>,
  ): { readonly common: QuestNote[]; readonly own: ReadonlyMap<number, readonly QuestNote[][]> } {
    const from = this.start.run;
    const usual = this.#changes.after(main.moves, from);
    const others = new Map(
      [...choices].map(([at, all]) => [
        at,
        all.map(({ move, way, result, same, early }) => {
          const before = early === undefined ? main.moves.slice(0, at) : [];
          const notes = this.#changes.after([...before, ...way.moves], from, early?.from);
          return {
            isLost: result.isLost,
            notes: [...notes, ...this.#changes.byVictim([move, ...same], before, from, notes)],
          };
        }),
      ]),
    );
    const good = [...others.values()].flat().filter(({ isLost }) => !isLost);
    const has = (notes: readonly QuestNote[], { text }: QuestNote) =>
      notes.some((one) => one.text === text);
    const common = usual.filter((note) => good.every(({ notes }) => has(notes, note)));
    // A choice in which only one option ends well decides nothing between the good ends.
    const last = Math.max(
      ...[...others].flatMap(([at, all]) => (all.some(({ isLost }) => !isLost) ? [at] : [])),
    );
    const own = new Map(
      [...others].map(([at, all]) => [
        at,
        [at === last ? usual : [], ...all.map(({ notes }) => notes)].map((notes, index) =>
          index > 0 && all[index - 1]?.isLost === true
            ? notes
            : notes.filter((note) => !has(common, note)),
        ),
      ]),
    );
    return { common, own };
  }

  #sparedBy(kills: readonly (readonly string[])[]): QuestNote[] {
    const dead = kills.map((people) => this.#steps.dead(people));
    if (dead.length === 0) return [];
    const text = `This also works if you've killed ${listed(unique(dead.map((all) => listed(all.map(({ name }) => name), "and")), String), "or")}.`; // prettier-ignore
    const pages = dead.flat().map(({ page }) => page);
    return [
      note(
        text,
        unique(pages, (page) => page?.name ?? ""),
      ),
    ];
  }

  /** Whose death does a step, so that a player can go on to a good end without it. */
  #skippedBy(
    main: Way,
    first: number,
    at: number,
    runs: readonly QuestRun[],
  ): { readonly people: readonly string[]; readonly hint: QuestNote }[] {
    const from = runs[first];
    if (from === undefined) return [];
    const tasks = main.moves.slice(first, at + 1).flatMap((move) => [...tasksOf(move)]);
    return this.#choices.deaths.flatMap((people) => {
      const death: Move = { act: { kind: "death", people }, needs: [], events: [], run: from };
      if (people.some((id) => from.isDead(id))) return [];
      const dead = this.ways.again(from, death);
      const done = dead === null ? new Set<string>() : tasksOf(dead);
      if (dead === null || tasks.length === 0 || !tasks.every((task) => done.has(task))) return [];
      if (this.ways.mainWay(dead.run) === null) return [];
      const victims = this.#steps.dead(people);
      const names = victims.map(({ name }) => name);
      const text = `If ${listed(names, "and")} ${names.length > 1 ? "are" : "is"} dead, you can skip this step.`;
      return [
        {
          people,
          hint: note(
            text,
            victims.map(({ page }) => page),
          ),
        },
      ];
    });
  }

  /** What a talk after the end changes about the trade, one sentence for each. */
  #tradeAfter(
    later: readonly LaterTalk[],
    steps: readonly QuestStep[],
    before: readonly QuestNote[],
  ): QuestNote[] {
    const met = new Set(
      [
        ...this.start.moves.flatMap((move) => this.#steps.stepOf(move, move.run, null).people),
        ...steps.flatMap((step) => [step, ...step.anyOf]).flatMap(({ people }) => people),
      ].map(({ name }) => name),
    );
    return later.flatMap(({ people, trade }) => {
      const [who] = people;
      if (who === undefined) return [];
      return trade.map((change, at) => {
        // What the talk does to prices comes on top of what the end does to them.
        const isMore =
          change.kind === "asks" &&
          before.some(
            ({ about }) =>
              about?.kind === "prices" &&
              about.whose.includes(change.who.name) &&
              about.way === wayOfPrices(change),
          );
        const text = tradeText(change, isMore);
        const whom =
          change.who.name === who.name ? this.#facts.pronounOf(who.name, "object") : who.name;
        return note(
          at > 0
            ? `From then on ${text}.`
            : `${text} once you've talked to ${whom}${met.has(who.name) ? " again" : ""}.`,
          [who.page],
        );
      });
    });
  }

  /** What people hand a player during one step who gave nothing before it. */
  #giftsAt(first: number, at: number, main: Way, runs: readonly QuestRun[]): QuestNote[] {
    const begin = this.ways.begin();
    const known = new Set(
      runs
        .slice(0, first)
        .flatMap((run) => this.#textsOf(this.#changes.gifts(begin, run, main.moves))),
    );
    const found = runs
      .slice(first, at + 1)
      .flatMap((run) => this.#changes.gifts(begin, run, main.moves))
      .filter(({ text }) => !known.has(text));
    return unique(found, ({ text }) => text);
  }

  #textsOf(notes: readonly QuestNote[]): string[] {
    return notes.map(({ text }) => text);
  }

  /** The ends before the quest has started, without those that go just like an option of a step. */
  #early(steps: readonly QuestStep[], common: readonly QuestNote[]): QuestOption[] {
    const { options, moves } = this.#choices.early();
    const known = steps.flatMap(({ choice }) => choice?.options ?? []);
    const about = this.about();
    const labelsOf = ({ ways }: QuestOption) => ways.flatMap(({ label, then }) => [label, ...then]);
    return options.flatMap((option, index) => {
      const move = moves[index];
      if (move === undefined) return [];
      const changes = this.#changes.after([move], this.ways.begin());
      const labels = labelsOf(option);
      const same = known.find((one) => labelsOf(one).some((label) => labels.includes(label)));
      const has = ({ text }: QuestNote) => changes.some((one) => one.text === text);
      const missing = (same?.changes ?? []).filter((note) => !has(note));
      if (same !== undefined && missing.length === 0) return [];
      return [
        {
          ...option,
          journal: option.journal.filter((line) => line !== about),
          changes: [
            ...changes.filter(({ text }) => !common.some((one) => one.text === text)),
            ...this.#changes.stillSo(missing),
          ],
        },
      ];
    });
  }

  /**
   * The step for a task that is done with any one of some others, such as finding one of three things. Null
   * for a task that stands alone.
   */
  #severalWays(
    { phase, at, step }: Task,
    moves: readonly Move[],
    runs: readonly QuestRun[],
  ): QuestStep | null {
    const [run, move] = [runs[at], moves[at]];
    if (phase === null || run === undefined || move === undefined || step.choice !== null)
      return null;
    const { id, phases } = this.#quest;
    const own = this.#steps.tasksOf(move, run);
    if (own.length < 2) return null;
    const others = (phases.find(({ number }) => number === phase)?.objectives ?? []).flatMap(
      ({ number }) => {
        const task = this.#steps.titleOf(phase, number);
        if (task === null || run.objectiveState(id, phase, number) === "succeeded") return [];
        if (own.some(({ key }) => key === task.key))
          return [{ task, does: own, step: { ...step, title: task.title, journal: [] } }];
        const way = this.ways.wayToTask(run, phase, number, new Set());
        const last = way?.moves.at(-1);
        if (way === null || last === undefined || way.run.stateOf(id) === "failed") return [];
        const from = way.moves.at(-2)?.run ?? run;
        const does = this.#steps.tasksOf(last, from);
        return [{ task, does, step: this.#steps.stepAfter(way.moves, run, task) }];
      },
    );
    const [best] = own
      .map((task) => ({
        task,
        members: others.filter(
          (other) => other.task.key !== task.key && other.does.some(({ key }) => key === task.key),
        ),
      }))
      .toSorted((a, b) => b.members.length - a.members.length);
    if (best === undefined || best.members.length < 2) return null;
    const anyOf = best.members.map((member) => ({ ...member.step, optional: false }));
    const [first] = anyOf;
    const isOnePlace = anyOf.every(({ place }) => place?.name === first?.place?.name);
    return {
      ...step,
      title: best.task.title,
      optional: false,
      people: [],
      items: [],
      conditions: [],
      place: isOnePlace ? (first?.place ?? null) : null,
      spots: unique(
        anyOf.flatMap(({ spots }) => spots),
        (spot) => JSON.stringify(spot),
      ),
      anyOf,
      unconfirmed: anyOf.every(({ unconfirmed }) => unconfirmed !== null) ? step.unconfirmed : null,
    };
  }

  /** Which steps the options of the last choice do without, so that nobody does them in vain. */
  #shortcuts(
    all: readonly QuestStep[],
    main: readonly Task[],
    way: Way,
    runs: readonly QuestRun[],
    choices: ReadonlyMap<number, readonly Alternative[]>,
  ): string[] {
    const last = main.findLastIndex(({ step }) => step.choice !== null);
    const at = main[last]?.at;
    const own = at === undefined ? undefined : way.moves[at];
    const until = all.findLastIndex(({ choice }) => choice !== null);
    const options = all[until]?.choice?.options;
    if (at === undefined || own === undefined || options === undefined) return [];
    const { id } = this.#quest;
    // The place of every step of the main way on the page. The other tasks stand between them.
    const places = all.flatMap(({ optional }, index) =>
      index < until && !optional ? [index] : [],
    );
    const moves = [own, ...(choices.get(at) ?? []).map(({ move }) => move)];
    const opens = main.slice(0, last).map((task) => {
      const run = runs[task.at];
      const open = moves.map((move) => {
        const early = run === undefined ? null : this.ways.again(run, move);
        // Whoever hasn't got a thing yet can't leave out the step that brings it.
        const lacks = early?.needs.some(
          ({ check, holds }) => check.kind === "item" && holds !== check.negated,
        );
        return early?.run.stateOf(id) === move.run.stateOf(id) && lacks !== true;
      });
      // What every option allows says nothing about any of them, and nobody needs a shorter way to fail.
      return moves.map(
        (move, index) =>
          open.includes(false) && open[index] === true && move.run.stateOf(id) !== "failed",
      );
    });
    const free = options.flatMap(({ ways: [deed] }, index) => {
      const place = places[opens.findIndex((open) => open[index])];
      if (deed === undefined || place === undefined) return [];
      const label = deed.label.replace(/^\[(.*)\]$/, "$1");
      const steps =
        place === until - 1
          ? `step ${until}`
          : `steps ${place + 1} ${place === until - 2 ? "and" : "to"} ${until}`;
      return [{ steps, label: `"${deed.kind === "kill" ? "Kill " : ""}${label}"` }];
    });
    return [...Map.groupBy(free, ({ steps }) => steps)].map(
      ([steps, same]) =>
        `You can skip ${steps} for ${listed(
          same.map(({ label }) => label),
          "or",
        )}.`,
    );
  }

  /** Something that a player had before the choice stays theirs. */
  /** The money and the XP that every good end brings, with the amounts that there are. */
  #payOf(main: Way, choices: ReadonlyMap<number, readonly Alternative[]>): QuestReward[] {
    const usual = this.#results.paid(main.moves);
    const isOther = ({ coins, experience }: Pay) =>
      coins !== usual.coins || experience !== usual.experience;
    const others = [...choices].map(([at, all]) =>
      all
        .filter(({ result }) => !result.isLost)
        .map(({ way, early }) => {
          const before = early === undefined ? main.moves.slice(0, at) : [];
          return this.#results.paid([...before, ...way.moves]);
        })
        .filter(isOther),
    );
    // Each way leaves the main one at a single step, so nothing here knows what two such choices bring together.
    if (others.filter((ends) => ends.length > 0).length > 1)
      throw new Error(`two choices of "${this.#quest.name}" change what it pays`);
    return this.#results.pay([usual, ...others.flat()]);
  }

  #gaveBefore(main: Way, move: Move, key: string): boolean {
    const index = main.moves.findIndex((one) => one === move);
    return index > 0 && this.#results.gains(main.moves.slice(0, index)).has(key);
  }

  /**
   * Adds the other tasks of the journal. One that leads on like a step of the main way stands with that step,
   * and one that changes nothing about the way stands before the step at which it opens.
   */
  #withOthers(
    main: readonly Task[],
    moves: readonly Move[],
    runs: readonly QuestRun[],
  ): QuestStep[] {
    const { id, phases } = this.#quest;
    const steps = main.map(({ step }) => step);
    const known = new Set([
      ...steps.map(({ title }) => title),
      ...steps.flatMap(({ choice }) =>
        (choice?.options ?? []).flatMap((option) => option.steps.map(({ title }) => title)),
      ),
    ]);
    for (const [index, one] of main.entries()) {
      const several = this.#severalWays(one, moves, runs);
      if (several === null) continue;
      steps[index] = several;
      for (const { title } of [several, ...several.anyOf]) known.add(title);
    }
    const done = new Set(moves.map(nameOfMove));
    const beside: Beside[] = [];
    /** By an alternative to a step, the deeds that have to come before it. */
    const before = new Map<QuestStep, readonly string[]>();
    const told = new Set<string>();
    for (const { number: phase, objectives } of phases) {
      const at = runs.findIndex((one) => one.phaseOf(id) === phase);
      const run = runs[at];
      if (run === undefined) continue;
      for (const { number } of objectives) {
        const task = this.#steps.titleOf(phase, number);
        if (task === null || known.has(task.title)) continue;
        const way = this.ways.wayToTask(run, phase, number, done);
        const last = way?.moves.at(-1);
        if (way === null || last === undefined || way.run.stateOf(id) === "failed") continue;
        const from = way.moves.at(-2)?.run ?? run;
        if (from.isHidden(id, phase, number)) continue;
        done.add(nameOfMove(last));
        known.add(task.title);
        const step = { ...this.#steps.stepOf(last, from, task), title: task.title };
        // A task that shows up later can't be done before.
        const shown = runs.findIndex(
          (one) =>
            one.phaseOf(id) === phase &&
            one.objectiveState(id, phase, number) !== "unstarted" &&
            !one.isHidden(id, phase, number),
        );
        const isBeside = way.run.phaseOf(id) === phase && way.run.stateOf(id) === "started";
        if (isBeside) {
          beside.push({
            at: Math.max(at, shown),
            length: way.moves.length,
            name: nameOfMove(last),
            saves: this.#savedBy(way, main, moves, runs),
            step: { ...step, optional: true },
          });
          continue;
        }
        const end = main.findLastIndex((one) => one.phase === phase);
        const own = steps[end];
        // Where the results differ, the choice says so.
        if (own === undefined || own.choice !== null) continue;
        // The last deed of two tasks can be the same, and then they are one way.
        const does = last.events
          .flatMap((event) =>
            event.kind === "objective" && event.questId === id && event.state === "succeeded"
              ? [`${event.phase} ${event.objective}`]
              : [],
          )
          .sort()
          .join();
        if (told.has(does)) continue;
        told.add(does);
        before.set(
          step,
          way.moves.slice(0, -1).map((move) => nameOfMove(move)),
        );
        // What the journal asks for comes first, and what it calls optional is the other way.
        const other = objectives.find(
          (one) => this.#steps.titleOf(phase, one.number)?.title === own.title,
        );
        const isFirst =
          other?.optional === true &&
          (!task.optional || objectives.indexOf(other) > objectives.findIndex((one) => one.number === number)); // prettier-ignore
        steps[end] = isFirst
          ? { ...step, journal: own.journal, instead: [{ ...own, journal: [] }, ...own.instead] }
          : { ...own, instead: [...own.instead, step] };
      }
    }
    const shown = main.flatMap(({ at }, index) => {
      const own = steps[index];
      const after = main[index - 1]?.at ?? -1;
      const isLast = index === main.length - 1;
      return [
        ...beside
          .filter((one) => one.at > after && (one.at <= at || isLast))
          .toSorted((a, b) => a.length - b.length),
        ...(own === undefined ? [] : [{ step: own, name: null, saves: [], main: index }]),
      ];
    });
    const numberOf = (fits: (one: (typeof shown)[number]) => boolean): string[] => {
      const at = shown.findIndex(fits);
      return at < 0 ? [] : [String(at + 1)];
    };
    const stepsOf = (numbers: readonly string[]) =>
      `step${numbers.length > 1 ? "s" : ""} ${listed(numbers, "and")}`;
    return shown.map(({ step, saves }) => {
      const saved = saves.flatMap((index) =>
        numberOf((one) => "main" in one && one.main === index),
      );
      return {
        ...step,
        note: saved.length === 0 ? step.note : `You don't need ${stepsOf(saved)} after this.`,
        instead: step.instead.map((other) => {
          const first = (before.get(other) ?? []).flatMap((name) =>
            numberOf((one) => one.name === name),
          );
          return first.length === 0 ? other : { ...other, note: `Do ${stepsOf(first)} first.` };
        }),
      };
    });
  }

  /** The numbers of the steps of the main way that nobody has to do anymore after another task. */
  #savedBy(
    { moves: own, run }: Way,
    main: readonly Task[],
    moves: readonly Move[],
    runs: readonly QuestRun[],
  ): readonly number[] {
    const { id } = this.#quest;
    const from = runs.findIndex((one) => one.phaseOf(id) === run.phaseOf(id));
    const names = new Set(own.map(nameOfMove));
    const saved: number[] = [];
    let last = run;
    for (const [at, move] of moves.entries()) {
      if (at < from || names.has(nameOfMove(move))) continue;
      const next = this.ways.again(last, move);
      const index = main.findIndex((task) => task.at === at);
      if (next !== null) last = next.run;
      else if (index >= 0) saved.push(index);
    }
    return last.stateOf(id) === "succeeded" ? saved : [];
  }
}

/** What the rules of a quest and its conversations hold that nobody has read yet. */
const unknownIn = ({ quest, talks }: QuestScene): string[] => [
  ...new Set([...(quest.graph === null ? [] : [quest.graph]), ...talks.map(({ graph }) => graph)].flatMap(unknownRules)), // prettier-ignore
];

/** Adds to each option what is different after it. */
const withChanges = (step: QuestStep, all: readonly (readonly QuestNote[])[]): QuestStep => ({
  ...step,
  choice:
    step.choice === null
      ? null
      : {
          options: step.choice.options.map((option, index) => ({
            ...option,
            changes: all[index] ?? [],
          })),
        },
});

function openingOf({ name, place, page }: QuestGiver, cast: Cast): string {
  const who = page === null ? name : capitalized(cast.called(page.name, page));
  return who === null
    ? `This quest starts ${atPlace(place.name)}.`
    : `${who} starts this quest ${atPlace(place.name)}.`;
}
