import type { Check, Quest } from "../../../contract/generated/snapshot.ts";
import type { QuestRun, RunEvent } from "../rules/quest-run.ts";
import type { QuestDocument, QuestGiver, QuestStep } from "./document.ts";
import { doubtIn } from "./gate.ts";
import type { PublishedItems } from "./items.ts";
import type { PublishedPlaces } from "./places.ts";
import { type Alternative, ChoiceReader } from "./quest-choices.ts";
import { END, QuestFacts } from "./quest-facts.ts";
import { ResultReader } from "./quest-results.ts";
import { sceneOf } from "./quest-scene.ts";
import { StepReader, type Task } from "./quest-steps.ts";
import {
  LIMITS,
  type Move,
  NO_GRAPH,
  nameOfMove,
  type QuestScene,
  QuestWays,
  type SearchLimits,
  type Way,
} from "./quest-ways.ts";
import { questName } from "./quests.ts";
import { atPlace, listed, slug, unique } from "./text.ts";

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
    documents: documents.sort((a, b) => a.address.localeCompare(b.address, "en")),
    cut: publisher.cut,
    leftOut,
  };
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

class QuestPublisher {
  readonly cut = new Map<string, readonly string[]>();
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
    const ways = new QuestWays(scene, this.limits);
    const start = ways.start();
    if (ways.cuts.length > 0) return this.#stop(name, ways);
    if (start === null) return "without a known start";
    const main = ways.mainWay(start.run);
    const pages = new QuestReader(this.#facts, scene, ways, start, main);
    const { shortcuts, steps, rewards, afterwards, ending } = pages.read();
    const closes = this.#facts.closes(quest, ways, scene);
    // Only now has every search of the page run.
    if (ways.cuts.length > 0) return this.#stop(name, ways);
    const doubt = doubtIn(marks) ?? steps.find((step) => step.unconfirmed !== null)?.unconfirmed;
    const isOpen = steps.some(({ choice }) =>
      choice?.options.some((option) => option.ways.some((way) => way.unconfirmed !== null)),
    );
    if ((doubt != null || isOpen) && this.#facts.isPublic) return "with a step that isn't proven";
    const starts = this.#facts.givers(name);
    const [first] = starts;
    if (first === undefined) return "without a known place to start";
    return {
      kind: "quest",
      address: slug(name),
      name,
      opening: openingOf(first),
      about: pages.about(),
      starts,
      needs: this.#facts.needs(quest, start, ways, (other, check) => this.#stepWith(other, check)),
      closes,
      shortcuts,
      steps,
      rewards,
      afterwards,
      ending,
      unconfirmed: doubt ?? null,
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
    const at = main.moves.findIndex(({ run }) => holdsIn(run));
    if (at < 0) return undefined;
    const steps = new StepReader(this.#facts, scene, ways, []);
    if (main.moves[at]?.run.stateOf(quest.id) === "succeeded") return END;
    return steps.tasks(main.moves, start.run, []).find((task) => task.at >= at)?.step.title;
  }

  #stop(name: string, ways: QuestWays): string {
    this.cut.set(name, ways.cuts);
    return "with ways that nobody knows for sure";
  }
}

/** Puts the ways through one quest together to the steps, the choices and the end of its page. */
class QuestReader {
  readonly #quest: Quest;
  readonly #about: readonly RunEvent[];
  readonly #steps: StepReader;
  readonly #results: ResultReader;
  readonly #choices: ChoiceReader;

  constructor(
    facts: QuestFacts,
    scene: QuestScene,
    private readonly ways: QuestWays,
    private readonly start: Way,
    private readonly main: Way | null,
  ) {
    this.#quest = scene.quest;
    this.#about = start.moves.flatMap(({ events }) => events);
    this.#steps = new StepReader(facts, scene, ways, this.#about);
    this.#results = new ResultReader(facts, scene, this.#steps);
    this.#choices = new ChoiceReader(facts, ways, start, this.#steps, this.#results, scene);
  }

  about(): string | null {
    return this.#steps.aboutLines()[0] ?? null;
  }

  read(): Pick<QuestDocument, "shortcuts" | "steps" | "rewards" | "afterwards" | "ending"> {
    const { main, start } = this;
    if (main === null) return { shortcuts: [], steps: [], rewards: [], afterwards: [], ending: [] };
    const runs = [start.run, ...main.moves.map(({ run }) => run)];
    const choices = this.#choices.choices(main, runs);

    // An end that asks for something before the quest or beside it lies on no way that begins on the main one.
    const seen = [
      this.#results.result(main.moves, start.run),
      ...[...choices.values()].flat().map(({ result }) => result),
    ];
    for (const end of this.#results.otherEnds(seen)) {
      const found = this.#choices.endBeside(main, end);
      if (found !== null) choices.set(found.at, [...(choices.get(found.at) ?? []), found.option]);
    }

    // What only one choice leads to stays with it.
    const steps: Task[] = [];
    for (const { phase, at, step } of this.#steps.tasks(main.moves, start.run, this.#about)) {
      const before = [...choices].filter(([index]) => index < at).flatMap(([, one]) => one);
      const going = before.filter(({ result }) => !result.isLost);
      if (phase !== null && going.some(({ result }) => !result.phases.has(phase))) continue;
      const choice = choices.get(at) ?? (this.#choices.hasOtherNeeds(main, at) ? [] : null);
      steps.push({
        phase,
        at,
        step: choice === null ? step : this.#choices.withOptions(step, main, at, choice),
      });
    }
    const final = this.#results.result(main.moves, start.run);
    const all = [...choices.values()].flat().filter(({ result }) => !result.isLost);
    const rewards = [...final.gains]
      .filter(([key]) =>
        all.every(({ result, move }) => result.gains.has(key) || this.#gaveBefore(main, move, key)),
      )
      .map(([, gain]) => gain);
    const ending = final.closing.filter((line) =>
      all.every(({ result }) => result.closing.includes(line)),
    );
    const afterwards = this.#choices.afterwards(
      this.#choices.endsOf(main, choices),
      runs.slice(0, -1),
    );
    // An option without a line of its own leaves a reader with what the journal says to every end.
    const last = choices.get(Math.max(...choices.keys()));
    const hasOwn = (lines: readonly string[]) => lines.some((line) => !ending.includes(line));
    const isTold =
      last !== undefined &&
      hasOwn(final.closing) &&
      last.every(({ result }) => result.isLost || hasOwn(result.closing));
    const shown = this.#withOthers(steps, main.moves, runs);
    return {
      shortcuts: this.#shortcuts(shown, steps, main, runs, choices),
      steps: shown,
      rewards,
      afterwards,
      ending: isTold ? [] : ending,
    };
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
      const open = moves.map(
        (move) =>
          run !== undefined && this.ways.again(run, move)?.run.stateOf(id) === move.run.stateOf(id),
      );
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
  #gaveBefore(main: Way, move: Move, key: string): boolean {
    const index = main.moves.findIndex((one) => one === move);
    return index > 0 && this.#results.gains(main.moves.slice(0, index), move.run).has(key);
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

  /** The numbers of the steps of the main way that nobody has to do any more after another task. */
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

function openingOf({ name, place, page }: QuestGiver): string {
  const who = page?.name ?? name;
  return who === null
    ? `This quest starts ${atPlace(place.name)}.`
    : `${who} starts this quest ${atPlace(place.name)}.`;
}
