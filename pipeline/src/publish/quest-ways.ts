import type {
  Action,
  Check,
  Graph,
  Node,
  Quest,
  Reply,
} from "../../../contract/generated/snapshot.ts";
import {
  isStanding,
  type Assumption,
  type Happening,
  type QuestRules,
  QuestRun,
  type RunEvent,
  type RunScope,
  sourceOf,
} from "../rules/quest-run.ts";
import { QuestCone } from "./quest-cone.ts";

// The ways through a quest, found by trying what a player can do in the order of how much it asks of them.

/** Something that a player does, with everything that follows from it. */
export interface Move {
  readonly act:
    | {
        readonly kind: "talk";
        readonly scope: RunScope;
        /** What the player says, in the words of the game. */
        readonly replies: readonly string[];
        /** The nodes that the conversation went through. */
        readonly nodes: readonly number[];
      }
    | { readonly kind: "death"; readonly people: readonly string[] }
    | { readonly kind: "trigger"; readonly scope: RunScope; readonly node: Node };
  /** What has to hold for it, such as a skill. */
  readonly needs: readonly Assumption[];
  readonly events: readonly RunEvent[];
  readonly run: QuestRun;
}

export interface Way {
  readonly moves: readonly Move[];
  readonly run: QuestRun;
}

/** What the exploration may try. */
export interface QuestScene {
  readonly quest: Quest;
  readonly rules: QuestRules;
  /** The conversations that can change the quest. */
  readonly talks: readonly RunScope[];
  /** Those that change nothing about the quest, but say or give something once it has ended well. */
  readonly later: readonly RunScope[];
  /** Whoever holds a conversation. */
  readonly holdersOf: (scope: RunScope) => readonly string[];
  /** Those whose holder is still alive. */
  readonly canTalk: (scope: RunScope, run: QuestRun) => boolean;
  /** Checks elsewhere that look at the quest, such as those of the achievements. */
  readonly watching: readonly Check[];
  /** What the world can do to the quest, without what only ends it. */
  readonly happenings: readonly Move["act"][];
  /** What a player can also bring about, and what the page tells beside a step. */
  readonly asides: readonly { readonly scope: RunScope; readonly node: Node }[];
}

/**
 * Where a search gives up, so that a mistake in the export or in the rules can't take the memory of the
 * computer. A quest that reaches one of these stops the publication, because its ways would have gaps.
 */
export interface SearchLimits {
  /** The states of one conversation. */
  readonly talk: number;
  /** The states looked at for the next step of a way. */
  readonly step: number;
  /** For the way to an end that doesn't lie on the easiest way, which can begin with anything. */
  readonly end: number;
  /** The states looked at for one quest, in all its searches together. */
  readonly quest: number;
  /** The states kept for one quest. Each holds the whole state of the game's rules. */
  readonly kept: number;
}

export const LIMITS: SearchLimits = {
  talk: 1500,
  step: 400,
  end: 4000,
  quest: 4000,
  kept: 30_000,
};
export const NO_GRAPH: Graph = { nodes: [], edges: [], variables: [] };
/** The rules of a quest count to 9 at most. */
const MOST_HITS = 9;
/** No quest has nearly as many tasks. */
const MOST_STEPS = 80;

export const isOver = (state: string) => state === "succeeded" || state === "failed";

/** Whether a player is worse at something than a reply wants. Some replies are only for them. */
export function isUnskilled({ check: { kind, comparison }, holds }: Assumption): boolean {
  const isForWorse = comparison === "LessThan" || comparison === "LessOrEqualTo";
  return kind === "stat" && holds === isForWorse;
}

/** What a check asks of the player. Nothing that everyone can do costs anything. */
function costOf(need: Assumption): number {
  const { check, holds } = need;
  // Nobody tries a check to fail it, and nobody is as bad at anything as such a reply wants.
  if (check.kind === "stat" && isUnskilled(need)) return 4;
  if (!holds) return check.kind === "race" || check.kind === "trait" ? 0.5 : 0;
  switch (check.kind) {
    case "stat":
      return holds && check.comparison?.startsWith("Less") !== true ? 3 : 0;
    case "trait":
    case "race":
      return 5;
    case "questState":
    case "questVariable":
      return 2;
    case "bookRead":
    case "factionStanding":
    case "relationship":
      return 2;
    case "item":
    case "equipped":
      return 0.5;
    default:
      return 0.2;
  }
}

function costOfEvents(events: readonly RunEvent[]): number {
  let cost = 0;
  for (const event of events) {
    if (event.kind === "objective" && event.state === "failed") cost += 1;
    if (event.kind === "action" && event.action.kind === "startFight") cost += 1.5;
    if (event.kind === "state" && event.state === "failed") cost += 1;
  }
  return cost;
}

export function costOfMove({ act, needs, events }: Move): number {
  const isAttack = act.kind === "trigger" && act.node.trigger?.kind === "damaged";
  const base =
    act.kind === "death" || isAttack ? 2 : act.kind === "talk" ? 1 + act.replies.length * 0.02 : 1;
  return base + needs.reduce((sum, need) => sum + costOf(need), 0) + costOfEvents(events);
}

/** Whether people attack a player from then on who let them be before. */
export const makesEnemies = ({ events }: Move): boolean =>
  events.some(
    (event) =>
      event.kind === "action" &&
      event.action.kind === "changeHostility" &&
      event.action.towards?.role === "player",
  );

/** A state of a run, with what it assumes about the player. */
interface State {
  readonly key: string;
  readonly assumed: readonly string[];
}

/**
 * The states that a search has been to, the cheapest first. A state that assumes more about the player than an
 * earlier one, and is equal otherwise, brings nothing new.
 */
class Seen {
  readonly #assumed = new Map<string, (readonly string[])[]>();
  size = 0;

  /** Whether the state is new. */
  add({ key, assumed }: State): boolean {
    const known = this.#assumed.get(key);
    if (known?.some((less) => less.every((one) => assumed.includes(one))) === true) return false;
    if (known === undefined) this.#assumed.set(key, [assumed]);
    else known.push(assumed);
    this.size++;
    return true;
  }
}

/** What a search looks for. */
interface Goal {
  readonly best: (run: QuestRun) => boolean;
  /** Which last move it has to be. */
  readonly isIt?: (move: Move) => boolean;
  /** Counts only when nothing better can be found. */
  readonly second?: (run: QuestRun) => boolean;
  readonly extra?: (move: Move) => number;
  /** The names of moves that don't count as the last one. */
  readonly without?: ReadonlySet<string>;
  /** Whether nothing that follows this state counts any more. */
  readonly isPast?: (run: QuestRun) => boolean;
  /** What has to hold before the last move. */
  readonly before?: (run: QuestRun) => boolean;
  /** The values that it is about, beside the end of the phase. Without this, every value counts. */
  readonly about?: readonly string[];
  /** The values that it is about in every phase. */
  readonly values?: ReadonlySet<string>;
}

/** An end of the quest, by the last move that leads there. */
export interface OtherEnd {
  readonly isIt: (move: Move) => boolean;
  /** The values that decide about it. Null when nobody knows them. */
  readonly about: readonly string[] | null;
  readonly isLost?: boolean;
}

interface Found extends Way {
  readonly cost: number;
  readonly isBest: boolean;
}

const isIn = (some: ReadonlySet<string>, all: ReadonlySet<string>): boolean =>
  [...some].every((one) => all.has(one));

/**
 * Whether a way hangs on another quest that the run doesn't follow. The run can't remember that, and no way
 * that everyone has may give place to such a one.
 */
export const asksForQuest = (needs: readonly Assumption[]): boolean =>
  needs.some(({ check }) => check.kind.startsWith("quest"));

/** Where a conversation has been, latest first. */
interface Trail {
  readonly state: string;
  readonly before: Trail | null;
}

function hasPassed(trail: Trail | null, state: string): boolean {
  for (let one = trail; one !== null; one = one.before) if (one.state === state) return true;
  return false;
}

/** The same deed at two points of the quest has one name. */
export function nameOfMove({ act }: Move): string {
  if (act.kind === "talk") return `${act.scope.key} ${act.replies.join("\n")}`;
  return act.kind === "death" ? `kill ${act.people.join()}` : `${act.scope.key} ${act.node.id}`;
}

const othersIn = (needs: readonly Assumption[]): string[] =>
  needs.flatMap(({ check, holds }) => (isStanding(check) ? [] : [JSON.stringify([check, holds])]));

export const tasksOf = ({ events }: Move): ReadonlySet<string> =>
  new Set(
    events.flatMap((event) =>
      event.kind === "objective" ? [`${event.questId} ${event.phase} ${event.objective}`] : [],
    ),
  );

/** A queue in which the cheapest comes first. */
class Queue<T> {
  readonly #heap: { readonly cost: number; readonly order: number; readonly value: T }[] = [];
  #count = 0;

  add(cost: number, value: T): void {
    const entry = { cost, order: this.#count++, value };
    let low = 0;
    let high = this.#heap.length;
    // The last one is the cheapest.
    while (low < high) {
      const middle = (low + high) >> 1;
      const other = this.#heap[middle];
      if (other === undefined) break;
      if (other.cost > cost || (other.cost === cost && other.order > entry.order)) low = middle + 1;
      else high = middle;
    }
    this.#heap.splice(low, 0, entry);
  }

  take(): { readonly cost: number; readonly value: T } | undefined {
    return this.#heap.pop();
  }
}

export class QuestWays {
  readonly #moves = new Map<string, readonly Move[]>();
  readonly #maps = new Map<string, TalkMap>();
  /** One run for each state, because many ways lead to the same one. */
  readonly #runs = new Map<string, QuestRun>();

  /** What a search left out because it reached a bound, in words for the person who runs the build. */
  readonly #cuts = new Set<string>();
  readonly #cone: QuestCone;
  readonly #mainWays = new Map<string, Way | null>();

  constructor(
    readonly scene: QuestScene,
    private readonly limits: SearchLimits,
  ) {
    const { rules, talks, later, watching, quest } = scene;
    // What a state has to hold is known only once every conversation is read.
    for (const scope of [...talks, ...later]) this.#maps.set(scope.key, new TalkMap(scope, rules));
    this.#cone = new QuestCone(scene);
    for (const check of watching) rules.readsOf(check, { key: "", quest, graph: NO_GRAPH });
  }

  /** Empty when every search saw all that it looked for. Otherwise ways can be missing. */
  get cuts(): readonly string[] {
    return [...this.#cuts, ...this.scene.rules.leftOut];
  }

  /** How many states were looked at and how many are kept, to set the bounds by. */
  get size(): { readonly looked: number; readonly kept: number } {
    return { looked: this.#moves.size, kept: this.#runs.size };
  }

  /** The start of the game, before anyone has done anything. */
  begin(): QuestRun {
    return new QuestRun(this.scene.rules).loads();
  }

  /** Everything that a player can do now and that changes something, the easiest way to each result. */
  movesFrom(run: QuestRun): readonly Move[] {
    const { key } = run;
    const known = this.#moves.get(key);
    if (known !== undefined) return known;
    if (this.#moves.size >= this.limits.quest || this.#runs.size >= this.limits.kept) {
      this.#cuts.add(`more than ${this.limits.quest} states looked at or ${this.limits.kept} kept`);
      return [];
    }
    const { rules } = this.scene;
    const all: Move[] = [];
    const add = (move: Move): void => {
      all.push(move);
    };
    for (const scope of this.scene.talks)
      if (this.scene.canTalk(scope, run)) this.#talk(run, scope).forEach(add);
    for (const act of this.scene.happenings) this.#happen(run, act).forEach(add);
    const seen = new Seen();
    const found = all
      .toSorted((a, b) => costOfMove(a) - costOfMove(b))
      .filter((move) => {
        if (!this.#isNew(run, move)) return false;
        const effects = rules.effectsOf(move.events);
        const after = this.#stateOf(move.run);
        // Two conversations with one result both stay, because a reply is compared with its neighbours.
        const where = move.act.kind === "talk" ? move.act.scope.key : "";
        const parts = [where, after.key, effects, asksForQuest(move.needs)];
        return seen.add({ key: parts.join("\n"), assumed: after.assumed });
      });
    const moves = found.map((move) => {
      const same = this.#runs.get(move.run.key);
      if (same !== undefined) return { ...move, run: same };
      this.#runs.set(move.run.key, move.run);
      return move;
    });
    this.#moves.set(key, moves);
    return moves;
  }

  /** How a quest starts, from its first task and not with half of them done. Null without a known start. */
  start(): Way | null {
    const { id } = this.scene.quest;
    return this.#search(this.begin(), {
      best: (run) => run.stateOf(id) === "started",
      extra: ({ act, events }) =>
        (act.kind === "talk" ? 0 : 2) +
        events.filter((event) => event.kind === "objective" && event.questId === id).length * 4,
    });
  }

  /** The easiest way to do a task of a phase. Null when there is none, or when `cuts` says so. */
  wayToTask(from: QuestRun, phase: number, task: number, without: ReadonlySet<string>): Way | null {
    const { id } = this.scene.quest;
    return this.#search(from, {
      best: (run) => run.objectiveState(id, phase, task) === "succeeded",
      without,
      isPast: (run) => run.phaseOf(id) !== phase,
      // Until the journal shows a task, nobody does it as such.
      before: (run) => !run.isHidden(id, phase, task),
      about: [`objective ${id} ${phase} ${task}`, `shown ${id} ${phase} ${task}`],
    });
  }

  /** The easiest way to one end of the quest, by its last move. Null when no way leads there. */
  wayToEnd(from: QuestRun, { isIt, about, isLost = false }: OtherEnd): Way | null {
    const { id, phases } = this.scene.quest;
    return this.#search(from, {
      best: (run) => run.stateOf(id) === (isLost ? "failed" : "succeeded"),
      isIt,
      ...(about === null
        ? {}
        : {
            values: this.#cone.valuesToEnd(
              phases.map(({ number }) => number),
              about,
            ),
          }),
    });
  }

  /** What a player can do after the end, also in conversations that have no part in the quest. */
  movesAfter(run: QuestRun): Move[] {
    return [...this.scene.talks, ...this.scene.later]
      .filter((scope) => this.scene.canTalk(scope, run))
      .flatMap((scope) => this.#talk(run, scope, null, true))
      .filter((move) => this.#isNew(run, move));
  }

  /** Whether a move changes anything. */
  #isNew(run: QuestRun, { run: after, events }: Move): boolean {
    return (
      this.#stateOf(after).key !== this.#stateOf(run).key ||
      this.scene.rules.effectsOf(events) !== ""
    );
  }

  /** What comes of something that the player does without a conversation. */
  #happen(run: QuestRun, act: Move["act"]): Move[] {
    if (act.kind === "talk" || (act.kind === "death" && act.people.every((id) => run.isDead(id))))
      return [];
    const happening: Happening =
      act.kind === "death"
        ? { kind: "death", people: act.people }
        : { kind: "trigger", scope: act.scope, node: act.node };
    const moves = run
      .after((one) => one.happens(happening))
      .map(({ run: next }) => ({ act, needs: next.assumptions, events: next.events, run: next }));
    const isAttack = act.kind === "trigger" && act.node.trigger?.kind === "damaged";
    return isAttack ? moves.flatMap((move) => this.#hitOn(run, move)) : moves;
  }

  /**
   * An attack goes on until it changes something, because some rules count the hits. With one hit at a time,
   * a player would seem to do nothing.
   */
  #hitOn(from: QuestRun, move: Move, hits = 1): Move[] {
    const { id } = this.scene.quest;
    const { run, act, events } = move;
    const hasEffect =
      run.stateOf(id) !== from.stateOf(id) ||
      run.phaseOf(id) !== from.phaseOf(id) ||
      events.some((event) => event.kind === "objective") ||
      this.scene.rules.effectsOf(events) !== "";
    if (hasEffect || hits >= MOST_HITS || act.kind !== "trigger" || !this.#isNew(from, move))
      return [move];
    return run
      .after((one) => one.happens({ kind: "trigger", scope: act.scope, node: act.node }))
      .flatMap(({ run: next }) =>
        this.#hitOn(
          from,
          {
            act,
            needs: [...move.needs, ...next.assumptions],
            events: [...events, ...next.events],
            run: next,
          },
          hits + 1,
        ),
      );
  }

  /**
   * At which steps of a standing a move is open. Conversations often have a branch for each step, and all of
   * them count that ask for nothing else than this move does.
   */
  standingsFor(run: QuestRun, move: Move, check: Check): number[] {
    const own = new Set(othersIn(move.needs));
    return this.scene.rules.standings.steps.flatMap((_, step) => {
      const like = this.#like(run.withStanding(check, step), move, true);
      return like.some(({ needs }) => othersIn(needs).every((need) => own.has(need))) ? [step] : [];
    });
  }

  /** What each reply asks for that does the same as a move for someone with a certain standing. */
  needsAt(run: QuestRun, move: Move, check: Check, step: number): (readonly Assumption[])[] {
    return this.#like(run.withStanding(check, step), move, false).map(({ needs }) => needs);
  }

  /** The talks that do the same as a move, with the same replies or with any. */
  #like(run: QuestRun, move: Move, isSameTalk: boolean): Move[] {
    const { act } = move;
    if (act.kind !== "talk" || !this.scene.canTalk(act.scope, run)) return [];
    const { id } = this.scene.quest;
    const tasks = tasksOf(move);
    return this.#talk(run, act.scope, isSameTalk ? act.replies.slice(0, -1) : null).filter(
      (one) =>
        (!isSameTalk || nameOfMove(one) === nameOfMove(move)) &&
        one.run.stateOf(id) === move.run.stateOf(id) &&
        isIn(tasks, tasksOf(one)),
    );
  }

  /** The run after some moves from another state. Null when one of them isn't possible any more. */
  replay(from: QuestRun, moves: readonly Move[]): Move | null {
    let last: Move | null = null;
    for (const move of moves) {
      last = this.again(last?.run ?? from, move);
      if (last === null) return null;
    }
    return last;
  }

  /** The same deed at another point of the quest. Null when it isn't possible there. */
  again(run: QuestRun, move: Move): Move | null {
    const { act } = move;
    const name = nameOfMove(move);
    // The same deed can also come to nothing, for a player who lacks something.
    const tasks = tasksOf(move);
    const moves =
      act.kind === "talk"
        ? this.scene.canTalk(act.scope, run)
          ? this.#talk(run, act.scope, act.replies.slice(0, -1))
          : []
        : this.#happen(run, act);
    return (
      moves
        .filter((one) => nameOfMove(one) === name && isIn(tasks, tasksOf(one)))
        .toSorted((a, b) => costOfMove(a) - costOfMove(b))[0] ?? null
    );
  }

  /** With `names`, only these values tell two states apart. */
  #stateOf(run: QuestRun, names: ReadonlySet<string> | null = null): State {
    return this.scene.rules.keepsAll
      ? { key: run.key, assumed: [] }
      : { key: run.keyWithoutAssumptions(names), assumed: run.assumed(names) };
  }

  /**
   * Looks for the easiest way to a state of the best kind, and takes the easiest one of the second kind when
   * there is none.
   */
  #search(from: QuestRun, goal: Goal): Found | null {
    const { id } = this.scene.quest;
    // Two states are one when they agree in all that the goal depends on.
    const stateOf = (run: QuestRun): State => {
      const state = run.stateOf(id);
      // Nothing happens any more in a quest that is over.
      if (isOver(state) && !this.scene.rules.keepsAll)
        return { key: `${state} ${goal.best(run)}`, assumed: [] };
      return this.#stateOf(
        run,
        goal.values ??
          (goal.about === undefined ? null : this.#cone.valuesFor(run.phaseOf(id), goal.about)),
      );
    };
    const queue = new Queue<Way>();
    const seen = new Seen();
    // A state that waits already at a lower cost needs no second place in the queue.
    const waiting = new Map<string, number>();
    let second: Found | null = null;
    queue.add(0, { moves: [], run: from });
    for (let next = queue.take(); next !== undefined; next = queue.take()) {
      const { moves, run } = next.value;
      if (!seen.add(stateOf(run))) continue;
      const found = { ...next.value, cost: next.cost };
      if (goal.best(run)) return { ...found, isBest: true };
      if (second === null && goal.second?.(run) === true) second = { ...found, isBest: false };
      const most = goal.isIt === undefined ? this.limits.step : this.limits.end;
      if (seen.size > most) {
        this.#cuts.add(`more than ${most} states for one step`);
        return null;
      }
      // A new stage has tasks of its own, and what this one asked for is behind the player.
      if (isOver(run.stateOf(id)) || goal.second?.(run) === true || goal.isPast?.(run) === true)
        continue;
      for (const move of this.movesFrom(run)) {
        const isLast = goal.best(move.run);
        if (isLast && goal.isIt?.(move) === false) continue;
        if (isLast && goal.before?.(run) === false) continue;
        if (isLast && goal.without?.has(nameOfMove(move)) === true) continue;
        const cost = next.cost + costOfMove(move) + (goal.extra?.(move) ?? 0);
        const { key: state, assumed } = stateOf(move.run);
        const key = [state, ...assumed].join("\n");
        if (cost >= (waiting.get(key) ?? Infinity)) continue;
        waiting.set(key, cost);
        queue.add(cost, { moves: [...moves, move], run: move.run });
      }
    }
    return second;
  }

  /**
   * The way that most players take from the start of the quest to its end: always the next task in the
   * journal, and of several ways to do it the one that asks least of them.
   */
  mainWay(from: QuestRun): Way | null {
    let known = this.#mainWays.get(from.key);
    if (known === undefined) {
      known = this.#findMainWay(from);
      this.#mainWays.set(from.key, known);
    }
    return known;
  }

  #findMainWay(from: QuestRun): Way | null {
    const { id } = this.scene.quest;
    let way: Way = { moves: [], run: from };
    const phases = new Set([from.phaseOf(id)]);
    for (let step = 0; step < MOST_STEPS && !isOver(way.run.stateOf(id)); step++) {
      const { run } = way;
      const next =
        this.#nextTask(run, this.#openTasks(run, false), phases) ??
        this.#nextTask(run, this.#openTasks(run, true), phases) ??
        this.#search(run, { best: this.#isFurther(phases), about: [] });
      if (next === null || next.moves.length === 0) return null;
      const { moves, run: after } = this.#inPeace(run, next);
      way = { moves: [...way.moves, ...moves], run: after };
      for (const move of moves) phases.add(move.run.phaseOf(id));
    }
    if (!isOver(way.run.stateOf(id))) this.#cuts.add(`more than ${MOST_STEPS} tasks`);
    return way.run.stateOf(id) === "succeeded" ? way : null;
  }

  /** The same way with a talk for the deed that turns everyone against a player, when one does just as well. */
  #inPeace(from: QuestRun, way: Way): Way {
    const at = way.moves.findIndex(makesEnemies);
    const deed = way.moves[at];
    if (deed === undefined) return way;
    const before = way.moves[at - 1]?.run ?? from;
    const talks = this.movesFrom(before)
      .filter(({ act }) => act.kind === "talk")
      .toSorted((a, b) => costOfMove(a) - costOfMove(b));
    for (const talk of talks) {
      if (makesEnemies(talk) || !isIn(tasksOf(deed), tasksOf(talk))) continue;
      const moves = [...way.moves.slice(0, at), talk];
      let { run } = talk;
      for (const move of way.moves.slice(at + 1)) {
        const next = this.again(run, move);
        if (next === null) return way;
        moves.push(next);
        ({ run } = next);
      }
      return { moves, run };
    }
    return way;
  }

  /**
   * The easiest way to do one of some tasks. When none of them can be done as such, a new phase counts too,
   * or the good end, because some quests end while their last task is still open. A phase that comes again is
   * no progress.
   */
  #nextTask(
    run: QuestRun,
    tasks: readonly number[],
    known: ReadonlySet<number | null>,
  ): Way | null {
    const ways = tasks.map((task) => this.#search(run, this.#goalOf(run, task, known)));
    const done = ways.filter((way) => way?.isBest === true);
    return this.#cheapest(done.length > 0 ? done : ways);
  }

  #goalOf(run: QuestRun, task: number, known: ReadonlySet<number | null>): Goal {
    const { id } = this.scene.quest;
    const phase = run.phaseOf(id) ?? -1;
    return {
      best: (next) =>
        next.stateOf(id) !== "failed" && next.objectiveState(id, phase, task) === "succeeded",
      second: this.#isFurther(known),
      about: [`objective ${id} ${phase} ${task}`],
    };
  }

  /** Whether the quest has ended well or has come to a phase that is new to the way. */
  #isFurther(known: ReadonlySet<number | null>): (run: QuestRun) => boolean {
    const { id } = this.scene.quest;
    return (next) =>
      next.stateOf(id) === "succeeded" ||
      (next.stateOf(id) === "started" && !known.has(next.phaseOf(id)));
  }

  #cheapest(ways: readonly (Found | null)[]): Way | null {
    let best: Found | null = null;
    for (const way of ways) if (way !== null && (best === null || way.cost < best.cost)) best = way;
    return best;
  }

  /** The numbers of what the journal asks for now. */
  #openTasks(run: QuestRun, isOptional: boolean): readonly number[] {
    const { id, phases } = this.scene.quest;
    const phase = run.phaseOf(id);
    const row = phases.find(({ number }) => number === phase);
    return (row?.objectives ?? [])
      .filter(
        ({ number, optional }) =>
          phase !== null &&
          optional === isOptional &&
          run.objectiveState(id, phase, number) === "started" &&
          !run.isHidden(id, phase, number),
      )
      .map(({ number }) => number);
  }

  /**
   * What each reply at one point of a conversation can lead to. The point comes after as many replies of the
   * move as `before` says.
   */
  repliesAt(from: QuestRun, { act }: Move, before: number): ReadonlyMap<string, readonly Move[]> {
    const found = new Map<string, Move[]>();
    if (act.kind !== "talk") return found;
    for (const move of this.#talk(from, act.scope, act.replies.slice(0, before))) {
      const reply = move.act.kind === "talk" ? move.act.replies[before] : undefined;
      if (reply !== undefined) found.set(reply, [...(found.get(reply) ?? []), move]);
    }
    return found;
  }

  /**
   * The results of a conversation, each with the shortest way to it. With `told`, only those after these
   * replies, for each reply that can follow them. With `endsAtLoops`, a
   * talk is over when it comes back to a question, so that also an aside is a result.
   */
  #talk(
    from: QuestRun,
    scope: RunScope,
    told: readonly string[] | null = null,
    endsAtLoops = false,
  ): Move[] {
    interface Talk {
      readonly node: Node;
      readonly run: QuestRun;
      readonly replies: readonly string[];
      readonly nodes: readonly number[];
      readonly needs: readonly Assumption[];
      readonly events: readonly RunEvent[];
      readonly trail: Trail | null;
    }
    const { rules } = this.scene;
    const map = this.#maps.get(scope.key);
    if (map === undefined) throw new Error(`Nobody has read ${scope.key}.`);
    const queue = new Queue<Talk>();
    const seen = new Seen();
    const results: { readonly cost: number; readonly move: Move }[] = [];
    // Two replies to one question stay apart, also when they lead to one state.
    const reply = (replies: readonly string[]) => (told && replies[told.length]) ?? "";
    const go = (cost: number, talk: Omit<Talk, "node">, node: Node | undefined): void => {
      if (node !== undefined) queue.add(cost, { ...talk, node });
      else {
        const { run, needs, events, replies, nodes } = talk;
        results.push({
          cost,
          move: { act: { kind: "talk", scope, replies, nodes }, needs, events, run },
        });
      }
    };
    const start = { run: from, replies: [], nodes: [], needs: [], events: [], trail: null };
    for (const node of scope.graph.nodes)
      if (node.entry && map.leadsOn(node.id)) queue.add(0, { ...start, node });
    for (let next = queue.take(); next !== undefined; next = queue.take()) {
      const { node, run, replies, nodes, needs, events, trail } = next.value;
      if (endsAtLoops && nodes.includes(node.id)) {
        go(next.cost, next.value, undefined);
        continue;
      }
      // A gift between two questions is an aside. With each of them the ways through the rest would double.
      const state = `${node.id}\n${this.#stateOf(run).key}\n${rules.effectsOf(events, "harmful")}`;
      if (hasPassed(trail, state)) continue;
      const { key, assumed } = this.#stateOf(run);
      const place = [
        node.id,
        key,
        rules.effectsOf(events),
        asksForQuest(needs),
        reply(replies),
      ].join("\n");
      if (!seen.add({ key: place, assumed })) continue;
      if (seen.size > this.limits.talk) {
        this.#cuts.add(`more than ${this.limits.talk} states in ${scope.key}`);
        break;
      }
      const step = (after: QuestRun, port: string | null, reply: string | null): void => {
        const more = {
          run: after,
          replies: reply === null ? replies : [...replies, reply],
          nodes: [...nodes, node.id],
          needs: [...needs, ...after.assumptions],
          events: [...events, ...after.events],
          trail: { state, before: trail },
        };
        const cost =
          next.cost +
          (reply === null ? 0.001 : 0.02) +
          after.assumptions.reduce((sum, need) => sum + costOf(need), 0) +
          costOfEvents(after.events);
        const edges = rules
          .edgesFrom(scope, node.id)
          .filter((edge) => port === null || edge.port === port)
          // What is said after the last step changes nothing.
          .filter(({ to }) => map.leadsOn(to));
        if (edges.length === 0) go(cost, more, undefined);
        for (const { to } of edges) go(cost, more, rules.node(scope, to));
      };
      const isOpen = (one: QuestRun): boolean =>
        one.holds(node.condition, scope) && (!node.entry || one.holds(node.trigger, scope));
      if (node.replies.length === 0) {
        const results = run.after((one) => {
          if (!isOpen(one)) return null;
          one.acts(node.actions, scope);
          if (node.branches.length === 0) return { port: null };
          const taken = node.branches.find(({ condition }) => one.holds(condition, scope));
          return taken === undefined ? null : { port: taken.port };
        });
        for (const { run: after, result } of results)
          if (result !== null) step(after, result.port, null);
        continue;
      }
      const useful = node.replies.filter((option) => map.isUseful(node.id, option));
      // Whoever has something else to say can also leave it at that.
      if (useful.length < node.replies.length) go(next.cost, next.value, undefined);
      for (const option of useful) {
        if (told?.[replies.length] !== undefined && told[replies.length] !== option.text) continue;
        const results = run.after((one) => {
          if (!isOpen(one) || !one.holds(option.condition, scope)) return null;
          one.acts(node.actions, scope);
          const isPassed = one.holds(option.check, scope);
          if (!isPassed && option.failurePort === null) return null;
          one.acts(option.actions, scope);
          return isPassed ? option.port : option.failurePort;
        });
        for (const { run: after, result } of results)
          if (result !== null) step(after, result, option.text);
      }
    }
    const found = new Seen();
    return results
      .toSorted((a, b) => a.cost - b.cost)
      .filter(({ move: { act, run, events, needs } }) => {
        const { key, assumed } = this.#stateOf(run);
        const said = act.kind === "talk" ? reply(act.replies) : "";
        const parts = [said, key, rules.effectsOf(events), asksForQuest(needs)];
        return found.add({ key: parts.join("\n"), assumed });
      })
      .map(({ move }) => move);
  }
}

/** The parts of a conversation that can change something, without the questions that lead back to it. */
class TalkMap {
  readonly #useful = new Set<Reply>();
  readonly #nodes = new Set<number>();
  /** The variables of the conversation that open or close a useful part. */
  readonly #variables = new Set<string>();
  /** Every check of a useful part. */
  readonly #checks = new Set<Check>();

  constructor(
    private readonly scope: RunScope,
    private readonly rules: QuestRules,
  ) {
    for (let size = -1; size !== this.#variables.size;) {
      size = this.#variables.size;
      this.#find();
    }
    rules.keepOnly(scope, this.#variables);
    for (const check of this.#checks) rules.readsOf(check, scope);
  }

  /** Whether something can still change from this node on. */
  leadsOn(nodeId: number): boolean {
    return this.#nodes.has(nodeId);
  }

  isUseful(_: number, reply: Reply): boolean {
    return this.#useful.has(reply);
  }

  #changes(action: Action): boolean {
    if (action.kind === "setGraphVariable") return this.#variables.has(action.name ?? "");
    return this.rules.isChange(action, this.scope);
  }

  #find(): void {
    const { nodes } = this.scope.graph;
    const doing = (node: Node) => node.actions.some((action) => this.#changes(action));
    const flow = (starts: readonly number[], avoided: number): boolean => {
      const seen = new Set([avoided]);
      const open = [...starts];
      for (let id = open.pop(); id !== undefined; id = open.pop()) {
        if (seen.has(id)) continue;
        seen.add(id);
        const node = this.rules.node(this.scope, id);
        if (node === undefined) continue;
        if (doing(node)) return true;
        if (node.replies.some(({ actions }) => actions.some((one) => this.#changes(one))))
          return true;
        for (const { to } of this.rules.edgesFrom(this.scope, id)) open.push(to);
      }
      return false;
    };
    for (const node of nodes) {
      const edges = this.rules.edgesFrom(this.scope, node.id);
      for (const reply of node.replies) {
        const targets = edges
          .filter(
            ({ port }) => port !== null && (port === reply.port || port === reply.failurePort),
          )
          .map(({ to }) => to);
        if (reply.actions.some((one) => this.#changes(one)) || flow(targets, node.id)) {
          this.#useful.add(reply);
          this.#read(reply.condition);
          this.#read(reply.check);
          this.#readSources(reply.actions);
        }
      }
      const isUseful =
        doing(node) ||
        node.replies.some((reply) => this.#useful.has(reply)) ||
        (node.replies.length === 0 &&
          flow(
            edges.map(({ to }) => to),
            node.id,
          ));
      if (!isUseful) continue;
      this.#nodes.add(node.id);
      this.#read(node.condition);
      this.#readSources(node.actions);
      for (const { condition } of node.branches) this.#read(condition);
    }
  }

  /** What a step needs to work out the value that it writes into a variable. */
  #readSources(actions: readonly Action[]): void {
    for (const action of actions) if (this.#changes(action)) this.#read(sourceOf(action));
  }

  /** Collects a check, with the variables that it asks for. */
  #read(check: Check | null): void {
    if (check === null) return;
    this.#checks.add(check);
    this.#findVariables(check);
  }

  #findVariables(check: Check): void {
    if (check.kind === "graphVariable" && check.name !== null) this.#variables.add(check.name);
    for (const part of check.checks) this.#findVariables(part);
    if (check.comparedWith !== null) this.#findVariables(check.comparedWith);
  }
}
