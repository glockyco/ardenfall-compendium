import type { Check } from "../../../contract/generated/snapshot.ts";
import { type QuestRules, type RunScope, sourceOf } from "../rules/quest-run.ts";
import type { QuestScene } from "./quest-ways.ts";

// Which values can decide whether a player gets a task done. A quest with eight tasks in any order has 256
// states, and most of them differ only in tasks that have nothing to do with the next one. The search for one
// task takes states for one that are equal in the values named here.
//
// It goes back from the task: who changes this value, what has to hold on the way there, and who changes that.

/** A point of a graph with what has to hold to pass it and what changes there. */
interface Point {
  readonly reads: readonly string[];
  readonly writes: readonly string[];
  readonly next: number[];
  readonly isEntry: boolean;
  /** Null for a point that is always open. */
  readonly check: Check | null;
}

/** The points of one graph that can come up, as long as the quest stays in its phase. */
interface Region {
  readonly points: readonly Point[];
  /** By a point, those that lie on a way to it without coming to one point twice. */
  readonly before: (point: number) => readonly number[];
}

export class QuestCone {
  readonly #graphs: readonly { readonly scope: RunScope; readonly points: readonly Point[] }[];
  readonly #cones = new Map<string, ReadonlySet<string>>();
  readonly #regions = new Map<number | null, readonly Region[]>();
  readonly #questId: string;
  readonly #rules: QuestRules;

  constructor(private readonly scene: QuestScene) {
    this.#questId = scene.quest.id;
    this.#rules = scene.rules;
    const quests = scene.rules.running.flatMap((quest) =>
      quest.graph === null ? [] : [{ key: `quest ${quest.id}`, quest, graph: quest.graph }],
    );
    this.#graphs = [...quests, ...scene.talks].map((scope) => ({
      scope,
      points: this.#pointsOf(scope),
    }));
  }

  /** The values that matter in a phase for one of them, such as a task, and for how the phase ends. */
  valuesFor(phase: number | null, about: readonly string[]): ReadonlySet<string> {
    const key = [phase, ...about].join("\n");
    let known = this.#cones.get(key);
    if (known === undefined) {
      known = this.#find(phase, about);
      this.#cones.set(key, known);
    }
    return known;
  }

  /** The values that matter for one of them anywhere on the way to the end of the quest. */
  valuesToEnd(phases: readonly number[], about: readonly string[]): ReadonlySet<string> {
    let values: ReadonlySet<string> = new Set(about);
    for (let size = -1; size < values.size;) {
      size = values.size;
      const names = [...values].sort();
      values = new Set([null, ...phases].flatMap((phase) => [...this.valuesFor(phase, names)]));
    }
    return values;
  }

  #find(phase: number | null, about: readonly string[]): Set<string> {
    const id = this.#questId;
    const regions = this.#regionsIn(phase);
    const found = new Set<string>();
    const open = [`state ${id}`, `phase ${id}`, ...about];
    const looked = new Set<Point>();
    for (let name = open.pop(); name !== undefined; name = open.pop()) {
      if (found.has(name)) continue;
      found.add(name);
      for (const { points, before } of regions)
        for (const [index, point] of points.entries()) {
          if (looked.has(point) || !point.writes.includes(name)) continue;
          looked.add(point);
          for (const one of before(index)) open.push(...(points[one]?.reads ?? []));
        }
    }
    return found;
  }

  #required(questId: string, phase: number | null): string[] {
    const row = phase === null ? undefined : this.#rules.phase(questId, phase);
    return (row?.objectives ?? [])
      .filter(({ optional }) => !optional)
      .map(({ number }) => `objective ${questId} ${phase} ${number}`);
  }

  #regionsIn(phase: number | null): readonly Region[] {
    let known = this.#regions.get(phase);
    if (known === undefined) {
      known = this.#graphs.map(({ scope, points }) =>
        regionOf(points, ({ check }) => check === null || !this.#isClosed(check, scope, phase)),
      );
      this.#regions.set(phase, known);
    }
    return known;
  }

  /** Whether a check can't pass before the quest leaves this phase. */
  #isClosed(check: Check, scope: RunScope, phase: number | null): boolean {
    const { kind, checks, negated, questPart, value } = check;
    if (negated) return false;
    if (kind === "all") return checks.some((part) => this.#isClosed(part, scope, phase));
    if (kind === "any") return checks.every((part) => this.#isClosed(part, scope, phase));
    if ((questPart?.quest.id ?? scope.quest?.id) !== this.#questId) return false;
    if (kind === "questPhase") return (questPart?.phase ?? null) !== phase;
    return kind === "questState" && phase !== null && (value ?? "started") !== "started";
  }

  #pointsOf(scope: RunScope): Point[] {
    const points: Point[] = [];
    const starts = new Map<number, number>();
    const links: { readonly from: number; readonly to: readonly number[] }[] = [];
    const holders = this.scene.holdersOf(scope).map((person) => `dead ${person}`);
    const add = (one: Partial<Point>, to: readonly number[] = []): number => {
      const index = points.length;
      points.push({ reads: [], writes: [], next: [], isEntry: false, check: null, ...one });
      links.push({ from: index, to });
      return index;
    };
    const names = (...checks: (Check | null)[]) =>
      checks.flatMap((check) => this.#rules.namesIn(check, scope));
    for (const node of scope.graph.nodes) {
      const { id, actions, condition, trigger, replies, branches } = node;
      const edges = this.#rules.edgesFrom(scope, id);
      const along = (...ports: (string | null)[]) =>
        edges.filter(({ port }) => ports.includes(port)).map(({ to }) => to);
      const writes = actions.flatMap((action) => this.#rules.namesOf(action, scope));
      const part = actions[0]?.questPart;
      if (node.gameClass.endsWith("PhaseStateFlowNode")) {
        // Its step begins the phase. What follows it waits until the phase has gone on.
        starts.set(id, add({ writes }));
        const quest = part?.quest.id ?? scope.quest?.id ?? "";
        const phase = part?.phase ?? null;
        const flow = add({ check: trigger, reads: names(trigger), isEntry: true });
        for (const port of new Set(edges.map((edge) => edge.port))) {
          const task = /^objective_(\d+)$/.exec(port ?? "")?.[1];
          const reads =
            task === undefined
              ? [`complete ${scope.key} ${id}`, ...this.#required(quest, phase)]
              : [`objective ${quest} ${phase} ${task}`];
          points[flow]?.next.push(add({ reads }, along(port)));
        }
        continue;
      }
      const isEntry = node.entry || trigger !== null;
      const start = add(
        {
          reads: [
            ...names(condition, isEntry ? trigger : null, ...actions.map(sourceOf)),
            ...(isEntry ? holders : []),
          ],
          writes,
          isEntry,
          check: condition,
        },
        replies.length + branches.length === 0 ? edges.map(({ to }) => to) : [],
      );
      starts.set(id, start);
      for (const reply of replies)
        points[start]?.next.push(
          add(
            {
              reads: names(reply.condition, reply.check, ...reply.actions.map(sourceOf)),
              writes: reply.actions.flatMap((action) => this.#rules.namesOf(action, scope)),
              check: reply.condition,
            },
            along(reply.port, reply.failurePort ?? reply.port),
          ),
        );
      // The first branch that passes is taken, so each depends on those above it.
      for (const [index, { port }] of branches.entries())
        points[start]?.next.push(
          add(
            { reads: names(...branches.slice(0, index + 1).map((one) => one.condition)) },
            along(port),
          ),
        );
    }
    for (const { from, to } of links)
      for (const id of to) {
        const start = starts.get(id);
        if (start !== undefined) points[from]?.next.push(start);
      }
    return points;
  }
}

/** The part of a graph that is open, with what lies on the ways through it. */
function regionOf(points: readonly Point[], isOpen: (point: Point) => boolean): Region {
  const open = new Set(points.flatMap((point, index) => (isOpen(point) ? [index] : [])));
  const entries = [...open].filter((index) => points[index]?.isEntry);
  const reach = (from: readonly number[], avoided: ReadonlySet<number>): Set<number> => {
    const seen = new Set<number>();
    const waiting = [...from];
    for (let one = waiting.pop(); one !== undefined; one = waiting.pop()) {
      if (seen.has(one) || avoided.has(one) || !open.has(one)) continue;
      seen.add(one);
      waiting.push(...(points[one]?.next ?? []));
    }
    return seen;
  };
  const reachable = reach(entries, new Set());
  // Every way to a point leads through its gates. A way from the point back to one of them is a loop, and what
  // a loop changes is found by the values that it writes.
  const gates = new Map<number, Set<number>>([...reachable].map((one) => [one, new Set()]));
  for (const gate of reachable) {
    const around = reach(entries, new Set([gate]));
    for (const one of reachable) if (one !== gate && !around.has(one)) gates.get(one)?.add(gate);
  }
  const after = new Map(
    [...reachable].map((one) => [one, reach([one], gates.get(one) ?? new Set())]),
  );
  return {
    points: points.map((point, index) => (reachable.has(index) ? point : CLOSED)),
    before: (point) => [...reachable].filter((one) => after.get(one)?.has(point) === true),
  };
}

const CLOSED: Point = { reads: [], writes: [], next: [], isEntry: false, check: null };
