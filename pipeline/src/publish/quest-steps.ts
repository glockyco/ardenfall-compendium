import type { Check, Position, Quest } from "../../../contract/generated/snapshot.ts";
import { shownItemName } from "../rules/names.ts";
import type { QuestRun, RunEvent } from "../rules/quest-run.ts";
import type {
  CastLink,
  Condition,
  Link,
  PlaceLink,
  QuestItem,
  QuestPerson,
  QuestStep,
  Spot,
} from "./document.ts";
import { lockConditions } from "./conditions.ts";
import { doubtIn, isAboutSpot, UNCONFIRMED } from "./gate.ts";
import type { QuestFacts } from "./quest-facts.ts";
import { type Move, type QuestScene, QuestWays } from "./quest-ways.ts";
import type { Step, Story } from "./stories.ts";
import { said, shownText, unique } from "./text.ts";
import { plainNeed } from "./asks.ts";
import { UNNAMED } from "./unnamed.ts";

/** A step of the page with the stage that it belongs to, and the move of the way that does it. */
export interface Task {
  readonly phase: number | null;
  readonly at: number;
  readonly step: QuestStep;
}

/** A task of the journal. */
interface Titled {
  readonly key: string;
  readonly title: string;
  readonly optional: boolean;
}

interface Dead {
  readonly name: string;
  readonly page: CastLink | null;
  count: number;
  readonly positions: Position[];
}

/** Turns the moves of a way into the steps of the page: the task, whom and what it takes, and where that is. */
export class StepReader {
  readonly #quest: Quest;

  constructor(
    private readonly facts: QuestFacts,
    private readonly scene: QuestScene,
    private readonly ways: QuestWays,
    /** The events with which the quest starts. */
    private readonly about: readonly RunEvent[],
  ) {
    this.#quest = scene.quest;
  }

  /** What the journal says at the start. */
  aboutLines(): string[] {
    return this.journal(this.about);
  }

  /** The tasks that a way does, each with what it takes. A move without a task belongs to the next one. */
  tasks(moves: readonly Move[], from: QuestRun, events: readonly RunEvent[]): Task[] {
    const tasks: Task[] = [];
    const known = new Set(this.aboutLines().slice(0, 1));
    /** What the journal says about each task, and about the quest since the last step. */
    const told = new Map<string, string[]>();
    let general: string[] = [];
    const read = (more: readonly RunEvent[]): void => {
      for (const event of more) {
        if (event.kind !== "journal" || event.isDone) continue;
        for (const line of this.journal([event])) {
          if (known.has(line)) continue;
          known.add(line);
          if (event.task === null) general.push(line);
          else {
            const key = `${event.task.phase} ${event.task.objective}`;
            told.set(key, [...(told.get(key) ?? []), line]);
          }
        }
      }
    };
    read(events);
    let before: QuestStep | null = null;
    let run = from;
    for (const [at, move] of moves.entries()) {
      const task = this.taskOf(move, run);
      const own = this.stepOf(move, run, task);
      const step: QuestStep = before === null ? own : joined(before, own);
      const phase = run.phaseOf(this.#quest.id);
      if (task === null && at < moves.length - 1) before = step;
      else {
        const title = task?.title ?? titleBy(step);
        const journal = [...general, ...(told.get(task?.key ?? "") ?? [])];
        const optional = task?.optional === true && this.#canSkip(moves, at, run);
        // Something without a task, a person and a place gives a reader nothing to do.
        if (title !== null) tasks.push({ phase, at, step: { ...step, title, journal, optional } });
        before = null;
        general = [];
      }
      read(move.events);
      run = move.run;
    }
    return withFoundThings(tasks);
  }

  /** Whether the rest of a way still leads to its end without one of its moves. */
  #canSkip(moves: readonly Move[], at: number, before: QuestRun): boolean {
    const last = this.ways.replay(before, moves.slice(at + 1));
    return (last?.run ?? before).stateOf(this.#quest.id) === "succeeded";
  }

  /** Whom a player attacks. */
  peopleOf({ scope, node }: Extract<Move["act"], { readonly kind: "trigger" }>): readonly string[] {
    return this.scene.rules.peopleIn(node.trigger?.who ?? null, scope.quest);
  }

  /** Every task that the journal shows and a move does. */
  tasksOf(move: Move, from: QuestRun): Titled[] {
    const { id } = this.#quest;
    return unique(
      move.events.flatMap((event) =>
        event.kind === "objective" &&
        event.questId === id &&
        event.state === "succeeded" &&
        from.phaseOf(id) === event.phase &&
        !from.isHidden(id, event.phase, event.objective)
          ? (this.titleOf(event.phase, event.objective) ?? [])
          : [],
      ),
      ({ key }) => key,
    );
  }

  /** The task in the journal that a move does. */
  taskOf(move: Move, from?: QuestRun): Titled | null {
    const { id } = this.#quest;
    const done = move.events.flatMap((event) =>
      event.kind === "objective" && event.questId === id && event.state === "succeeded"
        ? [event]
        : [],
    );
    const isSeen = (phase: number, objective: number) =>
      from === undefined || (from.phaseOf(id) === phase && !from.isHidden(id, phase, objective));
    const task = done.find(({ phase, objective }) => isSeen(phase, objective));
    if (task !== undefined) return this.titleOf(task.phase, task.objective);
    // Some quests end with a talk and leave their last task open.
    const phase = from?.phaseOf(id) ?? null;
    const isEnd = move.run.stateOf(id) !== from?.stateOf(id) || move.run.phaseOf(id) !== phase;
    if (phase === null || from === undefined || !isEnd) return null;
    const open = this.scene.rules
      .phase(id, phase)
      ?.objectives.find(
        ({ number, optional }) =>
          !optional &&
          isSeen(phase, number) &&
          from.objectiveState(id, phase, number) === "started",
      );
    return open === undefined ? null : this.titleOf(phase, open.number);
  }

  titleOf(phase: number, objective: number): Titled | null {
    const row = this.scene.rules.objective(this.#quest.id, phase, objective);
    // `QuestObjective.GetRuntimeName` prefers the longer text.
    const title = this.said(row?.info ?? null) ?? this.said(row?.name ?? null);
    if (row === undefined || title === null) return null;
    const { optional } = row;
    return { key: `${phase} ${objective}`, title: title.replace(/\.$/, ""), optional };
  }

  stepOf(move: Move, from: QuestRun, task: { readonly key: string } | null): QuestStep {
    const { world } = this.facts.context;
    const { act, needs } = move;
    const items = new Map<string, QuestItem>();
    const had = (id: string) => from.hasItem(id);
    for (const { check, holds } of needs)
      if (holds && ["item", "equipped", "bookRead"].includes(check.kind))
        for (const item of this.#itemOf(check)) items.set(item.item.name, item);
    let people: QuestPerson[] = [];
    let positions: Position[] = [];
    let marks: readonly Condition[] = [];
    let locks: readonly Condition[] = [];
    if (act.kind === "talk") {
      const story = this.facts.context.stories.find(({ graph }) => graph === act.scope.graph);
      const step = this.#stepIn(story, act.nodes);
      // Nobody may be known to do the step, and then whoever holds the conversation does.
      const doing = step?.speakers ?? [];
      const speakers = doing.length > 0 ? doing : (story?.speakers ?? []);
      const alive = speakers.flatMap((speaker) => {
        const { figure, position } = speaker;
        if (figure?.origin.kind !== "person") return [speaker];
        const { id } = figure.origin;
        return from.isDead(id) ? [] : [{ ...speaker, position: from.placeOf(id) ?? position }];
      });
      const marked = this.#markers(task?.key ?? null);
      const away = ({ position }: (typeof alive)[number]) =>
        Math.min(...marked.map((mark) => distance(mark, position)));
      const [speaker] = alive.toSorted(
        (a, b) => (marked.length === 0 ? 0 : away(a) - away(b)) || a.marks.length - b.marks.length,
      );
      // Where something lies that the talk needs is said where a player gets it.
      const needed = (step?.marks ?? []).filter((mark) => !isAboutSpot(mark));
      marks = [...needed, ...(speaker?.marks ?? [])];
      if (speaker?.isPerson === true && speaker.name !== null)
        people = [{ name: speaker.name, page: this.#cast(speaker.name), count: 1, part: "talk" }];
      if (speaker !== undefined) positions = [speaker.position];
      // Nobody knows where the conversation is held, unless the game marks it on its own map.
      if (story === undefined) {
        const shown = marked.flatMap((mark) => world.marksAt(mark) ?? []);
        const isSure = marked.some((mark) => world.marksAt(mark)?.length === 0);
        const unknown: Condition = {
          kind: "unconfirmed",
          text: "Exact spot unknown.",
          short: UNCONFIRMED,
          about: "way",
          ...UNNAMED,
        };
        marks = isSure ? [] : [shown[0] ?? unknown];
      }
    } else if (act.kind === "death") {
      const dead = this.dead(act.people);
      people = dead.map(({ name, page, count }) => ({
        name,
        page,
        count,
        part: "fight",
      }));
      positions = dead.flatMap((one) => one.positions);
    } else {
      const { trigger } = act.node;
      if (trigger !== null) {
        for (const item of this.#itemOf(trigger)) items.set(item.item.name, item);
        // A rule that looks at a door again and again names it in one of its parts.
        const part = [trigger, ...trigger.checks].find((one) => one.questPart !== null)?.questPart;
        const object = this.scene.rules.object(part ?? null);
        locks = (object?.places ?? []).flatMap(({ objectId }) => this.#lockOf(objectId));
        positions = (object?.places ?? []).flatMap(({ position }) => position ?? []);
        if (
          trigger.kind === "item" &&
          positions.every((position) => world.marksAt(position)?.length !== 0)
        )
          marks = positions.flatMap((position) => world.marksAt(position) ?? []);
        if (trigger.kind === "damaged") {
          const hit = this.dead(this.scene.rules.peopleIn(trigger.who, act.scope.quest));
          people = hit.map(({ name, page }) => ({
            name,
            page,
            count: 1,
            part: "fight",
          }));
          positions = hit.flatMap((one) => one.positions);
        }
      }
    }
    // The game marks the task on its own map when nothing else says where.
    const isFinding =
      act.kind === "trigger" &&
      act.node.trigger?.kind === "item" &&
      act.node.trigger.name !== "Dropped";
    if (positions.length === 0 && (items.size === 0 || !isFinding)) {
      const marked = this.#markers(task?.key ?? null);
      if (marked.length > 0) positions = marked;
    }
    const shown = positions.filter((position) => world.marksAt(position) !== null);
    const [first] = shown;
    const single = [...items.values()].filter(({ count }) => count === 1);
    const found = first === undefined ? this.#spotsOf(single.map(({ item }) => item.name)) : null;
    const conditions = this.facts.conditions(needs, (check) =>
      this.ways.standingsFor(from, move, check),
    );
    conditions.push(...locks);
    if (act.kind === "trigger" && act.node.trigger?.kind === "time")
      conditions.push(
        ...[this.facts.condition({ check: act.node.trigger, holds: true }) ?? []].flat(),
      );
    return {
      title: "",
      optional: false,
      journal: [],
      people,
      items: [...items.values()].filter(
        ({ item }) => item.address === null || !had(this.#idOf(item) ?? ""),
      ),
      place: first === undefined ? (found?.place ?? null) : world.link(first),
      spots:
        first === undefined
          ? (found?.spots ?? [])
          : unique(
              shown.map((position) => world.spot(position)),
              (spot) => JSON.stringify(spot),
            ),
      conditions: unique(conditions, ({ text }) => text),
      choice: null,
      instead: [],
      anyOf: [],
      note: null,
      hints: [],
      unconfirmed: doubtIn(marks) ?? found?.unconfirmed ?? null,
    };
  }

  /** The step for the last of some moves. Someone who dies before it has nothing to give any more. */
  stepAfter(moves: readonly Move[], start: QuestRun, task: Titled): QuestStep {
    const last = moves.at(-1);
    if (last === undefined) throw new Error("A way without a move has no last step.");
    const step = this.stepOf(last, moves.at(-2)?.run ?? start, task);
    const dead = moves
      .slice(0, -1)
      .flatMap(({ act }) => (act.kind === "death" ? this.dead(act.people) : []))
      .map(({ name }) => name);
    return {
      ...step,
      title: task.title,
      items: step.items.map((item) => {
        const giver = dead.find((name) => item.way?.startsWith(`${name} gives it to you`));
        if (giver === undefined) return item;
        const carries = this.#carries(giver, this.#idOf(item.item) ?? "");
        return { ...item, way: carries ? `It is on the body of ${giver}.` : null };
      }),
      conditions: [
        ...dead.map((name) => plainNeed(`${name} has to be dead for this.`, [name])),
        ...step.conditions,
      ],
    };
  }

  /** Whether the quest puts a thing into someone's pockets. */
  #carries(name: string, itemId: string): boolean {
    const { rules } = this.scene;
    return (this.#quest.graph?.nodes ?? []).some(({ actions }) =>
      actions.some(
        ({ kind, who, subjects }) =>
          kind === "giveItem" &&
          subjects.some(({ id }) => id === itemId) &&
          this.dead(rules.peopleIn(who, this.#quest)).some((one) => one.name === name),
      ),
    );
  }

  /** What opens the door that a step waits for. */
  #lockOf(objectId: string | null): Condition[] {
    const { context } = this.facts;
    const lock = context.loaded.rows.door.get(objectId ?? "")?.lock ?? null;
    return lock === null ? [] : lockConditions(context, lock, null);
  }

  #stepIn(story: Story | undefined, nodes: readonly number[]): Step | undefined {
    return story?.steps.findLast(({ nodeId }) => nodes.includes(nodeId));
  }

  #cast(name: string): CastLink | null {
    return this.facts.context.cast.linkOf(name);
  }

  /** The names of some people with their pages, how many share each, and where they are. */
  dead(ids: readonly string[]): Dead[] {
    const { cast, loaded } = this.facts.context;
    const found = new Map<string, Dead>();
    for (const id of ids) {
      const someone = cast.people.get(id);
      const name = shownText(someone?.name ?? loaded.rows.person.get(id)?.facts.name ?? null);
      if (name === null) continue;
      const known = found.get(name) ?? { name, page: this.#cast(name), count: 0, positions: [] };
      known.count++;
      if (someone !== undefined) known.positions.push(someone.position);
      found.set(name, known);
    }
    return [...found.values()];
  }

  #markers(key: string | null): Position[] {
    if (key === null) return [];
    const [phase, objective] = key.split(" ").map(Number);
    const row = this.scene.rules.objective(this.#quest.id, phase ?? -1, objective ?? -1);
    return (row?.markers ?? []).flatMap(({ questObject }) => {
      const object = this.#quest.objects.find(({ number }) => number === questObject);
      return (object?.places ?? []).flatMap(({ position }) => position ?? []);
    });
  }

  itemName(id: string): string | null {
    const { rows } = this.facts.context.loaded;
    const row = rows.item.get(id);
    return row === undefined ? null : shownText(shownItemName(rows, row));
  }

  readonly #ids = new Map<Link, string>();

  #idOf(link: Link): string | undefined {
    return this.#ids.get(link);
  }

  #itemOf({ subjects, amount }: Check): QuestItem[] {
    // Any of several things will do, and a page of the first one would say too much.
    const [only, ...others] = subjects;
    if (only === undefined || others.length > 0) return [];
    const link = this.facts.context.link(only.id);
    if (link === null || link.address === null) return [];
    this.#ids.set(link, only.id);
    const count = Math.max(amount ?? 1, 1);
    const way = this.facts.wayTo(only.id, this.#quest, count);
    return [{ item: link, count, way: way?.text ?? null, from: way?.from ?? [] }];
  }

  /** Where the easiest way to a thing leads. */
  #spotsOf(names: readonly string[]): {
    readonly place: PlaceLink | null;
    readonly spots: readonly Spot[];
    readonly unconfirmed: string | null;
  } | null {
    for (const [link, id] of this.#ids)
      if (names.includes(link.name)) {
        const way = this.facts.wayTo(id, this.#quest);
        if (way !== null) return way;
      }
    return null;
  }

  /** The lines of the journal, without those that only a trait shows. */
  journal(events: readonly RunEvent[], withDone = false): string[] {
    const { id } = this.#quest;
    return unique(
      events.flatMap((event) =>
        event.kind === "journal" && event.questId === id && (withDone || !event.isDone)
          ? (this.said(event.text) ?? [])
          : [],
      ),
      (line) => line,
    ).filter((line) => !/^\([A-Z][a-z]+\) /.test(line));
  }

  said(text: string | null): string | null {
    if (text === null) return null;
    const named = text.replace(/\[npc_(\d+)\]/g, (_, number: string) => {
      const object = this.#quest.objects.find((one) => one.number === Number(number));
      const id = object?.people[0]?.id ?? "";
      return shownText(this.facts.context.loaded.rows.person.get(id)?.facts.name ?? null) ?? "";
    });
    return said(named);
  }
}

/** What to call a step that the journal has no task for. */
function titleBy({ people, place }: QuestStep): string | null {
  const [someone] = people;
  if (someone !== undefined) return `Talk to ${someone.name}`;
  return place === null ? null : `Go to ${place.name}`;
}

/** A thing that lies where the step before leads is found there, and not only when someone asks for it. */
function withFoundThings(tasks: readonly Task[]): Task[] {
  return tasks.map((task, index) => {
    const isFoundIn = (one: Task | undefined, other: Task | undefined, { way }: QuestItem) =>
      one !== undefined &&
      other !== undefined &&
      one.step.items.length + one.step.people.length === 0 &&
      one.step.place !== null &&
      other.step.place?.name !== one.step.place.name &&
      way?.includes(one.step.place.name) === true;
    const next = tasks[index + 1];
    const items = [
      ...task.step.items.filter((item) => !isFoundIn(tasks[index - 1], task, item)),
      ...(next?.step.items.filter((item) => isFoundIn(task, next, item)) ?? []),
    ];
    return { ...task, step: { ...task.step, items } };
  });
}

function joined(first: QuestStep, second: QuestStep): QuestStep {
  const second_ = second.place === null ? first : second;
  return {
    ...second,
    people: unique([...first.people, ...second.people], ({ name }) => name),
    items: unique([...first.items, ...second.items], ({ item }) => item.name),
    place: second_.place,
    spots: second_.spots,
    conditions: unique([...first.conditions, ...second.conditions], ({ text }) => text),
    unconfirmed: second.unconfirmed ?? first.unconfirmed,
  };
}

/** In metres. Two maps are farther apart than anything on one of them. */
const distance = (a: Position, b: Position) =>
  a.map.id === b.map.id ? Math.hypot(a.x - b.x, a.z - b.z) : 1e9;

export const plural = (name: string) => (name.endsWith("s") ? name : `${name}s`);
