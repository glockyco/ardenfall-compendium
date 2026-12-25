import type { Quest } from "../../../contract/generated/snapshot.ts";
import type { QuestRun } from "../rules/quest-run.ts";
import type { QuestDeed, QuestOption } from "./document.ts";
import type { QuestFacts } from "./quest-facts.ts";
import { isApart, keyOfResult, type Result, type ResultReader } from "./quest-results.ts";
import { plural, type StepReader } from "./quest-steps.ts";
import {
  costOfMove,
  isOver,
  type Move,
  nameOfMove,
  type QuestScene,
  QuestWays,
  type Way,
} from "./quest-ways.ts";
import { listed, said, unique } from "./text.ts";

export type Talk = Extract<Move["act"], { readonly kind: "talk" }>;

export interface Alternative {
  readonly move: Move;
  readonly way: Way;
  readonly result: Result;
  /** Other moves with the same result. */
  readonly same: readonly Move[];
}

/** Finds where a player can go another way, and words what they can say or do there. */
export class ChoiceReader {
  readonly #quest: Quest;
  /** The moves that do the same as the move of the main way at that number. */
  readonly #equal = new Map<number, Move[]>();

  constructor(
    private readonly facts: QuestFacts,
    private readonly ways: QuestWays,
    private readonly start: Way,
    private readonly steps: StepReader,
    private readonly results: ResultReader,
    scene: QuestScene,
  ) {
    this.#quest = scene.quest;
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
      for (const option of withoutAsides(open, [{ move: own, result: rest }])) {
        const { move, result } = option;
        const name = nameOfMove(move);
        if (seen.has(name)) continue;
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
        seen.add(name);
      }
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
    const isFailing = needs.some(({ check, holds }) => !holds && check.kind === "stat");
    const isForeign = needs.some(({ check }) => check.kind.startsWith("quest"));
    const isTimed = act.kind === "trigger" && act.node.trigger?.kind === "time";
    return !isFailing && !isForeign && !isTimed;
  }

  /** Whether a step asks for something that another way to the same result doesn't. */
  hasOtherNeeds(main: Way, at: number): boolean {
    const needs = main.moves[at]?.needs.flatMap((need) => this.facts.condition(need) ?? []) ?? [];
    return needs.length > 0 && this.options(main, at, []).some(({ ways }) => ways.length > 1);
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
    const going = all.filter(({ result }) => !result.isLost);
    const isShared = (has: (result: Result) => boolean) => going.every(({ result }) => has(result));
    const isEnd = ({ move }: Alternative) => isOver(move.run.stateOf(this.#quest.id));
    return all.map((one) => {
      const { move, result, same } = one;
      const { isLost } = result;
      const others = all.flatMap((other) => (other === one ? [] : [other.move]));
      const option = {
        ways: unique(
          [move, ...same].flatMap((each) => this.#deeds(each, from, others)),
          ({ kind, label }) => `${kind} ${label}`,
        ),
        ends: isEnd(one) && !all.every(isEnd),
        outcome: [
          ...(isLost ? ["The quest fails."] : []),
          ...result.changes.filter(
            (line) => isLost || !isShared((other) => other.changes.includes(line)),
          ),
          ...(result.awards.some(
            (one) => isLost || !isShared((other) => other.awards.includes(one)),
          )
            ? ["You get a Steam achievement."]
            : []),
        ],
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
      return { ...option, outcome: [isEnd(one) ? "The quest ends." : "The quest goes on."] };
    });
  }

  /**
   * What a player does for a move, with every other reply at the same point that leads to just the same.
   * `beside` are the moves with other results.
   */
  #deeds(move: Move, from: QuestRun, beside: readonly Move[]): QuestDeed[] {
    const { act } = move;
    const deed = (kind: QuestDeed["kind"], label: string, then: readonly string[], by: Move) => ({
      kind,
      label,
      then,
      conditions: unique(
        by.needs.flatMap((need) => this.facts.condition(need) ?? []),
        ({ text }) => text,
      ),
    });
    if (act.kind === "talk") {
      const at = this.#splitOf(act, beside);
      const spoken = (by: Move) => {
        const replies = by.act.kind === "talk" ? by.act.replies.slice(at) : [];
        const [label, ...then] = replies.flatMap((reply) => said(reply) ?? []);
        return deed("say", label ?? "Say nothing", then, by);
      };
      const replies = this.ways.repliesAt(from, move, at);
      const open = withoutAsides(
        [...replies.values()].flat().flatMap((one) => this.#follow(one, from) ?? []),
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
        return isSame && easiest !== undefined ? [spoken(easiest.move)] : [];
      });
      return [spoken(move), ...others];
    }
    if (act.kind === "death") {
      const names = this.steps
        .dead(act.people)
        .map(({ name, count }) => (count > 1 ? `${count} ${plural(name)}` : name));
      return [deed("kill", listed(names, "and"), [], move)];
    }
    const { trigger } = act.node;
    if (trigger?.kind === "damaged") {
      const [hit] = this.steps.dead(this.steps.peopleOf(act));
      if (hit !== undefined) return [deed("do", `Attack ${hit.name}`, [], move)];
    }
    const item = trigger?.subjects.flatMap(({ id }) => this.steps.itemName(id) ?? [])[0];
    return [deed("do", item ?? this.steps.taskOf(move)?.title ?? "Go on", [], move)];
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

const byEase = (a: Alternative, b: Alternative): number =>
  a.way.moves.length - b.way.moves.length || costOfMove(a.move) - costOfMove(b.move);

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

type Judged = Pick<Alternative, "move" | "result">;

/**
 * Leaves out a talk that comes back to a question and then goes on like another one of them. Who asks something
 * in between can still give every answer, so it is no choice, even when it brings a gift.
 */
function withoutAsides<T extends Judged>(all: readonly T[], others: readonly Judged[] = []): T[] {
  return all.filter((one) => ![...all, ...others].some((other) => isAside(one, other)));
}

function isAside(one: Judged, other: Judged): boolean {
  const [long, short] = [one.move.act, other.move.act];
  return (
    long.kind === "talk" &&
    short.kind === "talk" &&
    long.scope.key === short.scope.key &&
    long.nodes.length > short.nodes.length &&
    isWithLoops(stepsOfTalk(long), stepsOfTalk(short)) &&
    // A question in between can only add to the journal.
    other.result.closing.every((line) => one.result.closing.includes(line)) &&
    keyOfResult({ ...one.result, gains: other.result.gains, closing: other.result.closing }) ===
      keyOfResult(other.result)
  );
}

/** Whether the first talk is the second one with loops, each from a question back to the same question. */
function isWithLoops(long: readonly Said[], short: readonly Said[], at = 0, to = 0): boolean {
  if (at === long.length) return to === short.length;
  const [here, there] = [long[at], short[to]];
  if (here?.node === there?.node && here?.reply === there?.reply)
    if (isWithLoops(long, short, at + 1, to + 1)) return true;
  return long.some(
    ({ node }, back) => back > at && node === here?.node && isWithLoops(long, short, back, to),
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
