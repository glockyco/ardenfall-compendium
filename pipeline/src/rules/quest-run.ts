import type {
  Action,
  Check,
  Graph,
  Node,
  Position,
  Quest,
  QuestObject,
  QuestPart,
  RewardSet,
} from "../../../contract/generated/snapshot.ts";
import type { LoadedSnapshot } from "../snapshot/load.ts";
import type { Standings } from "./standings.ts";

// How the game runs the rules of its quests: `QuestInstance`, `QuestPhase`, `QuestObjective` and the nodes
// `PhaseStateFlowNode` and `SetQuestPhaseNode`. It follows one game from step to step, so it knows what a
// choice rules out, which the calculation of `src/reach/` can't tell.

/** Where a check or a step stands. */
export interface RunScope {
  /** Tells the variables of one graph apart from those of another. */
  readonly key: string;
  readonly quest: Quest | null;
  readonly graph: Graph;
}

/** What a player notices of a step, in the order in which it happens. */
export type RunEvent =
  | {
      readonly kind: "journal";
      readonly questId: string;
      readonly text: string;
      /** Whether it says what to do now or what is done. */
      readonly isDone: boolean;
      /** The task that it is about, or null for one about the whole quest. */
      readonly task: { readonly phase: number; readonly objective: number } | null;
    }
  | {
      readonly kind: "objective";
      readonly questId: string;
      readonly phase: number;
      readonly objective: number;
      readonly state: "succeeded" | "failed";
    }
  | { readonly kind: "phase"; readonly questId: string; readonly phase: number }
  | { readonly kind: "state"; readonly questId: string; readonly state: string }
  | { readonly kind: "rewards"; readonly questId: string; readonly set: RewardSet }
  | { readonly kind: "action"; readonly scope: RunScope; readonly action: Action };

/** Something that happens in the world and that the rules of a quest wait for. */
export type Happening =
  | { readonly kind: "death"; readonly people: readonly string[] }
  | { readonly kind: "trigger"; readonly scope: RunScope; readonly node: Node };

/** A check that nothing in the run decides, such as a skill of the player. */
export interface Assumption {
  readonly check: Check;
  readonly holds: boolean;
}

/** What the player can have or be, which stays as it is through a conversation. */
const LASTING = new Set<Check["kind"]>(["stat", "trait", "race", "item", "equipped", "bookRead"]);
const GAINED = new Set<Check["kind"]>(["item", "equipped", "bookRead"]);
/** Steps after which something is different for the player, besides the state of a quest. */
const NOTABLE = new Set<Action["kind"]>([
  "giveItem",
  "startFight",
  "kill",
  "giveAchievement",
  "changeFactionStanding",
  "switchDiscount",
  "switchShopStock",
  "changeFactionEnemy",
  "changeMoney",
  "learnRecipe",
  "imprison",
  "changeBounty",
  "changeHostility",
]);
/** Steps that only write down a state. The run holds it, and the others are events of their own. */
const STORED = new Set<Action["kind"]>([
  "setQuestState",
  "setQuestPhase",
  "setObjective",
  "setQuestVariable",
  "setGraphVariable",
  "triggerQuestEvent",
  "enableRewards",
  "giveRewards",
  "addJournalEntry",
]);
/** Those that can hurt. A question with one of them is more than an aside. */
const HARMFUL = new Set<Action["kind"]>([
  "startFight",
  "kill",
  "imprison",
  "changeBounty",
  "changeHostility",
]);
/** Steps that change the state of a quest. */
export const CHANGING = new Set<Action["kind"]>([
  "setQuestState",
  "setQuestPhase",
  "setObjective",
  "setQuestVariable",
  "triggerQuestEvent",
  "enableRewards",
  "giveRewards",
  "takeItem",
  "addJournalEntry",
]);
const isOver = (state: string) => state === "succeeded" || state === "failed";
/** Deeper than any rules of the game go. */
const DEEPEST = 200;
/** Counters go on at least this far, also when nothing asks for so much, because they can count down again. */
const COUNTED = 9;
/** What a variable holds after a step that the run can't work out, such as one that looks at the clock. */
const UNKNOWN = "?";
/** Where the game works out a sum from two other values. */
const SUMS: Readonly<Record<string, 1 | -1>> = {
  "FlowCanvas.Nodes.IntegerAdd": 1,
  "FlowCanvas.Nodes.IntegerSubtract": -1,
};

/** A question that the run can't answer, for whoever explores it. */
class Undecided extends Error {}

/** Values that say whether one of them has changed. */
class Values extends Map<string, string> {
  changes = 0;

  override set(name: string, value: string): this {
    if (this.get(name) !== value) this.changes++;
    return super.set(name, value);
  }

  override delete(name: string): boolean {
    const had = super.delete(name);
    if (had) this.changes++;
    return had;
  }
}

export class QuestRun {
  readonly #values: Values;
  /** What happened since the last call of `after`. */
  events: RunEvent[] = [];
  assumptions: Assumption[] = [];
  #answers: readonly boolean[] = [];
  #asked = 0;
  #depth = 0;
  /** The nodes that the run is in, each with how many values had changed when it came there. */
  readonly #within = new Map<Node, number>();
  /** Null until someone asks. A run no longer changes then. */
  #key: string | null = null;

  constructor(
    private readonly rules: QuestRules,
    values: ReadonlyMap<string, string> = new Map(),
  ) {
    this.#values = new Values(values);
  }

  /**
   * Equal for two runs in which the same can happen from here on. What no rule and no reply asks for is left
   * out, or a gift on the way would make two states of one.
   */
  get key(): string {
    this.#key ??= this.#sum((name) => this.rules.matters(name));
    return this.#key;
  }

  /**
   * Equal for two runs that differ at most in what they assume about the player, such as a trait. With `names`,
   * only these values count.
   */
  keyWithoutAssumptions(names: ReadonlySet<string> | null = null): string {
    return this.#sum((name) => !isAssumed(name) && (names?.has(name) ?? this.rules.matters(name)));
  }

  /**
   * What the run assumes about the player. A run that assumes less can do all that this one can, because an
   * assumption can wait until something asks for it.
   */
  assumed(names: ReadonlySet<string> | null = null): readonly string[] {
    const found: string[] = [];
    for (const [name, value] of this.#values)
      if (isAssumed(name) && (names === null || names.has(name))) found.push(`${name}=${value}`);
    return found;
  }

  /** A sum over the values, so their order doesn't matter. It is short, because a search holds many of them. */
  #sum(counts: (name: string) => boolean): string {
    let sum = 0n;
    for (const [name, value] of this.#values)
      if (counts(name)) sum += this.rules.hashOf(name, value);
    return BigInt.asUintN(64, sum).toString(36);
  }

  /**
   * Every run that can come out of a step, with what the step says about it, one for each answer to what the
   * run can't know.
   */
  after<T>(step: (run: QuestRun) => T): { readonly run: QuestRun; readonly result: T }[] {
    const found: { readonly run: QuestRun; readonly result: T }[] = [];
    const open: (readonly boolean[])[] = [[]];
    for (let answers = open.pop(); answers !== undefined; answers = open.pop()) {
      const run = new QuestRun(this.rules, this.#values);
      run.#answers = answers;
      try {
        const result = step(run);
        found.push({ run, result });
      } catch (error) {
        if (!(error instanceof Undecided)) throw error;
        open.push([...answers, false], [...answers, true]);
      }
    }
    return found;
  }

  stateOf(questId: string): string {
    const starts = this.rules.quest(questId)?.startsByItself === true;
    return this.#values.get(`state ${questId}`) ?? (starts ? "started" : "unstarted");
  }

  phaseOf(questId: string): number | null {
    const phase = this.#values.get(`phase ${questId}`);
    return phase === undefined ? null : Number(phase);
  }

  objectiveState(questId: string, phase: number, objective: number): string {
    return this.#values.get(`objective ${questId} ${phase} ${objective}`) ?? "unstarted";
  }

  isHidden(questId: string, phase: number, objective: number): boolean {
    const forced = this.#values.get(`shown ${questId} ${phase} ${objective}`);
    if (forced !== undefined) return forced === "Hidden";
    return this.rules.objective(questId, phase, objective)?.hidden === true;
  }

  /**
   * Whether nobody can talk to someone any more. The search through a quest doesn't tell its states apart by
   * who has left, so ask only once the quest is over.
   */
  isAway(personId: string): boolean {
    return this.isDead(personId) || this.#values.has(`gone ${personId}`);
  }

  isDead(personId: string): boolean {
    return this.#values.has(`dead ${personId}`);
  }

  /** Where a quest has put someone. Null for whoever is still where they were. */
  placeOf(personId: string): Position | null {
    const [quest = "", object, at] = this.#values.get(`place ${personId}`)?.split(" ") ?? [];
    const row = this.rules.quest(quest)?.objects.find(({ number }) => String(number) === object);
    return row?.places[Number(at)]?.position ?? null;
  }

  /** What the rules do before a player has done anything, such as to put captives into their cell. */
  loads(): this {
    for (const { scope, node } of [
      ...this.rules.triggersOf("questCreated"),
      ...this.rules.triggersOf("started"),
    ])
      if (node.gameClass.endsWith("OnQuestLoadState")) this.#fire(scope, node, null);
    this.events.length = 0;
    return this;
  }

  /** Whether the player got a thing in this run. */
  hasItem(itemId: string): boolean {
    return this.#values.get(`given item ${itemId}`) === "true";
  }

  happens(happening: Happening): void {
    if (happening.kind === "death") {
      for (const id of happening.people) this.#values.set(`dead ${id}`, "yes");
      for (const { scope, node } of this.rules.triggersOf("dead"))
        if (node.trigger !== null && this.holds(node.trigger, scope)) this.#fire(scope, node, null);
      // Each member of a group sets its rule off again.
      for (const { scope, node } of this.rules.triggersOf("spawned")) {
        const group = this.rules.peopleIn(node.trigger?.who ?? null, scope.quest);
        for (const id of happening.people)
          if (group.includes(id)) this.#fire(scope, node, "On Death");
      }
      this.#loseNeeded(happening.people);
      return;
    }
    const { scope, node } = happening;
    const { trigger } = node;
    if (trigger !== null && LASTING.has(trigger.kind))
      this.#values.set(`given ${lastingKey(trigger)}`, "true");
    this.#fire(scope, node, null);
  }

  /** Whether a check passes. What the run can't know becomes an assumption. */
  holds(check: Check | null, scope: RunScope): boolean {
    if (check === null) return true;
    if (check.kind === "never") return check.negated;
    const plain = this.#plain(check, scope);
    if (plain !== null) return check.negated !== plain;
    return check.negated !== this.#assume(check);
  }

  /** The steps of a node, and of a reply that hangs on it. */
  acts(actions: readonly Action[], scope: RunScope): void {
    for (const action of actions) this.#act(action, scope, false);
  }

  #assume(check: Check): boolean {
    const isLasting = LASTING.has(check.kind);
    const key = `given ${lastingKey(check)}`;
    const known = isLasting ? this.#values.get(key) : undefined;
    if (known !== undefined) return known === "true";
    const answer = this.#answers[this.#asked++];
    if (answer === undefined) throw new Undecided();
    this.assumptions.push({ check, holds: answer });
    // What someone doesn't have yet, they can still get.
    if (isLasting && (answer || !GAINED.has(check.kind))) this.#values.set(key, String(answer));
    return answer;
  }

  /** Null for what the run can't know. */
  #plain(check: Check, scope: RunScope): boolean | null {
    const { kind, checks, questPart, value, name, who, amount } = check;
    const questId = questPart?.quest.id ?? scope.quest?.id;
    switch (kind) {
      case "all":
        return checks.every((part) => this.holds(part, scope));
      case "any":
        return checks.some((part) => this.holds(part, scope));
      case "once":
      case "alreadySpoken":
      case "started":
      case "questCreated":
      case "conversation":
        // The run stands for any number of talks, so this never keeps something from happening.
        return !check.negated;
      case "constant":
        return value !== "False";
      case "questState":
        if (questId === undefined || !this.#isFollowed(questId, "state")) return null;
        return value === "completed"
          ? isOver(this.stateOf(questId))
          : this.stateOf(questId) === (value ?? "started");
      case "questPhase":
        if (questId === undefined || !this.#isFollowed(questId, "phase")) return null;
        return this.phaseOf(questId) === (questPart?.phase ?? null);
      case "questObjective": {
        const { phase, objective } = questPart ?? {};
        if (questId === undefined || phase == null || objective == null) return null;
        if (!this.#isFollowed(questId, "phase")) return null;
        if (value === "hidden") return this.isHidden(questId, phase, objective);
        if (value === "notCurrentPhase") return this.phaseOf(questId) !== phase;
        const state = this.objectiveState(questId, phase, objective);
        return value === "completed" ? isOver(state) : state === (value ?? "succeeded");
      }
      case "questVariable":
      case "graphVariable": {
        const isQuest = kind === "questVariable";
        if (isQuest && (questId === undefined || !this.rules.isFollowed(questId))) {
          if (!this.#values.has(`variable ${questId} ${name}`)) return null;
        }
        const own = isQuest ? this.rules.quest(questId ?? "")?.variables : scope.graph.variables;
        const start = own?.find((one) => one.name === name)?.startValue ?? "";
        const key = `variable ${isQuest ? questId : scope.key} ${name}`;
        const has = this.#values.get(key) ?? start.toLowerCase();
        const wanted =
          check.comparedWith === null
            ? (value ?? (amount === null ? "True" : String(amount)))
            : this.#variable(check.comparedWith, scope);
        return wanted === null || has === UNKNOWN ? null : compared(has, wanted, check);
      }
      case "dead": {
        const people = this.rules.peopleIn(who, scope.quest);
        if (people.length === 0) return null;
        const dead = people.filter((id) => this.isDead(id)).length;
        return dead >= (amount === null ? people.length : Math.min(amount, people.length));
      }
      case "factionStanding":
      case "relationship": {
        const step = this.#values.get(`standing ${keyOfStanding(check)}`);
        return step === undefined ? null : this.rules.standings.passesAt(check, Number(step));
      }
      default:
        return null;
    }
  }

  /** The same state for a player whose standing is known. */
  withStanding(check: Check, step: number): QuestRun {
    const run = new QuestRun(this.rules, this.#values);
    run.#values.set(`standing ${keyOfStanding(check)}`, String(step));
    return run;
  }

  /** The same state with a variable of a quest that the run doesn't follow. */
  withVariable(questId: string, name: string, value: string): QuestRun {
    const run = new QuestRun(this.rules, this.#values);
    run.#values.set(`variable ${questId} ${name}`, value.toLowerCase());
    return run;
  }

  /** The value of the variable that a check compares with. Null for anything else and for what nobody knows. */
  #variable({ kind, questPart, name }: Check, scope: RunScope): string | null {
    const isQuest = kind === "questVariable";
    if (!isQuest && kind !== "graphVariable") return null;
    const questId = questPart?.quest.id ?? scope.quest?.id ?? "";
    const known = this.#values.get(`variable ${isQuest ? questId : scope.key} ${name}`);
    if (known !== undefined) return known === UNKNOWN ? null : known;
    if (isQuest && !this.rules.isFollowed(questId)) return null;
    const own = isQuest ? this.rules.quest(questId)?.variables : scope.graph.variables;
    return (own?.find((one) => one.name === name)?.startValue ?? "").toLowerCase();
  }

  /** What a step works out before it writes it into a variable. Null for what nobody knows. */
  #computed(source: Check, scope: RunScope): string | null {
    const { kind, checks, comparison, value, amount, gameClass } = source;
    if (kind === "constant") return value ?? (amount === null ? null : String(amount));
    if (comparison !== null || kind === "all" || kind === "any")
      return String(this.holds(source, scope));
    const sign = SUMS[gameClass];
    if (sign === undefined) return this.#variable(source, scope);
    const [one, other] = checks.map((part) => this.#computed(part, scope));
    return one == null || other == null
      ? null
      : String(Number(one || 0) + sign * Number(other || 0));
  }

  /** A step up or down. The bounds keep a talk that can go round for ever from having states without end. */
  #counted(key: string, before: string, by: number, start: string): string {
    const now = Number(before || 0);
    const { least, most } = this.rules.boundsOf(key, Number(start || 0));
    // Behind a bound nobody knows how far to come back.
    if ((by < 0 && now >= most) || (by > 0 && now <= least))
      this.rules.leaveOut(`a counter that goes beyond ${by < 0 ? most : least} and back in ${key}`);
    return String(Math.max(least, Math.min(now + by, most)));
  }

  /** A quest that the run doesn't follow keeps its secrets until a step of the run changes it. */
  #isFollowed(questId: string, what: "state" | "phase"): boolean {
    return this.rules.isFollowed(questId) || this.#values.has(`${what} ${questId}`);
  }

  #fire(scope: RunScope, node: Node, port: string | null): void {
    if (!this.holds(node.condition, scope)) return;
    this.#leave(scope, node, port);
  }

  #leave({ graph, ...rest }: RunScope, node: Node, port: string | null): void {
    const scope = { graph, ...rest };
    const next = this.rules.edgesFrom(scope, node.id);
    for (const { to, port: own } of next) {
      if (port !== null && own !== port) continue;
      const target = this.rules.node(scope, to);
      if (target !== undefined) this.#enter(scope, target);
    }
  }

  #enter(scope: RunScope, node: Node): void {
    // Some rules ask the same thing again until it holds. Nothing more happens until something else does.
    const before = this.#within.get(node);
    if (before === this.#values.changes) return;
    if (this.#depth > DEEPEST) {
      this.rules.leaveOut(`more than ${DEEPEST} steps one after another in ${scope.key}`);
      return;
    }
    this.#depth++;
    this.#within.set(node, this.#values.changes);
    if (this.holds(node.condition, scope)) {
      const isPhase = node.gameClass.endsWith("PhaseStateFlowNode");
      for (const action of node.actions) this.#act(action, scope, isPhase);
      if (isPhase) this.#passSucceeded(scope, node);
      else if (node.branches.length > 0) {
        const taken = node.branches.find(({ condition }) => this.holds(condition, scope));
        if (taken !== undefined) this.#leave(scope, node, taken.port);
      } else this.#leave(scope, node, null);
    }
    this.#depth--;
    if (before === undefined) this.#within.delete(node);
    else this.#within.set(node, before);
  }

  #act(action: Action, scope: RunScope, isPhaseFlow: boolean): void {
    if (!this.rules.canHappen(action)) return;
    const { kind, value, questPart, name, amount, operation, from } = action;
    const questId = questPart?.quest.id ?? scope.quest?.id ?? "";
    // Nobody dies twice.
    if (kind === "kill") {
      const people = this.rules.peopleIn(action.who, scope.quest);
      if (people.length > 0 && people.every((id) => this.isDead(id))) return;
    }
    if (NOTABLE.has(kind)) this.#values.set(`did ${this.rules.numberOf(action)}`, "yes");
    if (!STORED.has(kind)) this.events.push({ kind: "action", scope, action });
    switch (kind) {
      case "setQuestState":
        this.#setState(questId, value ?? "started");
        return;
      case "setQuestPhase":
        if (questPart?.phase != null) this.#setPhase(questId, questPart.phase, isPhaseFlow);
        return;
      case "setObjective": {
        const { phase, objective } = questPart ?? {};
        if (phase == null || objective == null || value === null) return;
        if (value === "Shown" || value === "Hidden") this.#show(questId, phase, objective, value);
        else this.#setObjective(questId, phase, objective, value);
        return;
      }
      case "setQuestVariable":
      case "setGraphVariable": {
        const isQuest = kind === "setQuestVariable";
        if (!isQuest && !this.rules.isKept(scope, name ?? "")) return;
        const key = `variable ${isQuest ? questId : scope.key} ${name}`;
        const given =
          from === null
            ? (value ?? (amount === null ? "" : String(amount)))
            : this.#computed(from, scope);
        const own = isQuest ? this.rules.quest(questId)?.variables : scope.graph.variables;
        const start = own?.find((one) => one.name === name)?.startValue ?? "";
        const before = this.#values.get(key) ?? start.toLowerCase();
        const isCounting = operation === "Add" || operation === "Subtract";
        // A step without a number of its own counts one.
        const by = Number(given || (from === null ? 1 : 0)) * (operation === "Subtract" ? -1 : 1);
        const isKnown = given !== null && !(isCounting && (before === UNKNOWN || Number.isNaN(by)));
        const now = !isKnown
          ? UNKNOWN
          : isCounting
            ? this.#counted(key, before, by, start)
            : given.toLowerCase();
        this.#set(key, now, start.toLowerCase());
        if (isQuest && before !== now) this.#tell("questVariable", questId, null, name);
        return;
      }
      case "triggerQuestEvent":
        if (questPart?.event != null) this.#tell("questEvent", questId, null, questPart.event);
        return;
      case "enableRewards":
        this.#set(`rewards ${questId} ${questPart?.rewardSet}`, value === "False" ? "no" : "yes");
        return;
      case "giveRewards": {
        const set = this.rules
          .quest(questId)
          ?.rewardSets.find(({ number }) => number === questPart?.rewardSet);
        // `GiveRewardSetNode.Execute` looks at the same switch as the end of the quest.
        if (set !== undefined && this.#isEnabled(questId, set)) this.#give(questId, set);
        return;
      }
      case "addJournalEntry":
        this.#journal(questId, this.rules.object(questPart)?.journalEntry ?? null);
        return;
      case "giveItem":
        if (action.who?.role !== "player") return;
        for (const { id } of action.subjects) {
          this.#values.set(`given item ${id}`, "true");
          for (const { scope: other, node } of this.rules.triggersOf("item"))
            if (node.trigger?.subjects.some((one) => one.id === id) === true)
              this.#fire(other, node, null);
        }
        return;
      case "takeItem":
        for (const { id } of action.subjects)
          for (const key of [...this.#values.keys()])
            if (key.startsWith("given ") && key.includes(id)) this.#values.delete(key);
        return;
      case "teleport": {
        const object = this.rules.object(questPart);
        const places = object?.places ?? [];
        if (action.value === "PreviousPoint") {
          const people = action.who === null ? places.map(({ who }) => who) : [action.who];
          for (const id of people.flatMap((who) => this.rules.peopleIn(who, scope.quest))) {
            const back = this.#values.get(`last place ${id}`);
            if (back === undefined) this.#values.delete(`place ${id}`);
            else this.#values.set(`place ${id}`, back);
            this.#values.delete(`last place ${id}`);
          }
          return;
        }
        // One action can move a whole group, each person to a place of their own.
        for (const [at, { who, position }] of places.entries()) {
          if (position === null || (action.who !== null && at > 0)) continue;
          for (const id of this.rules.peopleIn(action.who ?? who, scope.quest)) {
            const old = this.#values.get(`place ${id}`);
            if (old === undefined) this.#values.delete(`last place ${id}`);
            else this.#values.set(`last place ${id}`, old);
            this.#values.set(`place ${id}`, `${questPart?.quest.id} ${object?.number} ${at}`);
          }
        }
        return;
      }
      case "kill":
      case "despawn": {
        const people = this.rules.peopleIn(action.who, scope.quest);
        if (kind === "kill" && people.length > 0) this.happens({ kind: "death", people });
        if (kind === "despawn") for (const id of people) this.#values.set(`gone ${id}`, "yes");
        return;
      }
      default:
    }
  }

  /** `QuestInstance.OnRequiredCharacterDeath`: some quests fail when someone dies in a certain stage. */
  #loseNeeded(people: readonly string[]): void {
    for (const quest of this.rules.running) {
      const state = this.stateOf(quest.id);
      const stage =
        state === "unstarted" ? "BeforeQuest" : isOver(state) ? "AfterQuest" : "DuringQuest";
      const isLost = quest.requiredPeople.some(
        ({ who, failsOnDeath, needed }) =>
          failsOnDeath &&
          needed.includes(stage) &&
          this.rules.peopleIn(who, quest).some((id) => people.includes(id)),
      );
      if (isLost) this.#setState(quest.id, "failed");
    }
  }

  /** `QuestInstance.SetQuestState`: what has ended never changes again. */
  #setState(questId: string, state: string): void {
    const before = this.stateOf(questId);
    if (before === state || isOver(before)) return;
    this.#values.set(`state ${questId}`, state);
    const quest = this.rules.quest(questId);
    this.events.push({ kind: "state", questId, state });
    if (state === "started") this.#journal(questId, quest?.journalOnStart ?? null);
    if (state === "succeeded") this.#journal(questId, quest?.journalOnSuccess ?? null, true);
    if (state === "failed") this.#journal(questId, quest?.journalOnFailure ?? null, true);
    if (isOver(state)) {
      const phase = this.phaseOf(questId);
      if (phase !== null) this.#endPhase(questId, phase, true);
      const end = state === "succeeded" ? "OnSuccess" : "OnFailure";
      for (const set of quest?.rewardSets ?? [])
        if (set.given === end && this.#isEnabled(questId, set)) this.#give(questId, set);
    }
    const port = state === "started" ? "On Start" : state === "failed" ? "On Fail" : "On Succeed";
    this.#tell("questState", questId, port, null);
  }

  #isEnabled(questId: string, set: RewardSet): boolean {
    const isOn = this.#values.get(`rewards ${questId} ${set.number}`);
    return isOn === undefined ? set.enabledAtStart : isOn === "yes";
  }

  #give(questId: string, set: RewardSet): void {
    this.#values.set(`given rewards ${questId} ${set.number}`, "yes");
    this.events.push({ kind: "rewards", questId, set });
  }

  /** `QuestInstance.SetCurrentPhaseIndex`. A phase flow also runs what follows the phase that it leaves. */
  #setPhase(questId: string, phase: number, isPhaseFlow: boolean): void {
    const before = this.phaseOf(questId);
    if (before === phase) return;
    this.#values.set(`phase ${questId}`, String(phase));
    if (before !== null) this.#endPhase(questId, before, !isPhaseFlow);
    this.#setStateIfNew(questId);
    this.events.push({ kind: "phase", questId, phase });
    const row = this.rules.phase(questId, phase);
    this.#journal(questId, row?.journalEntry ?? null);
    for (const { number } of row?.objectives ?? [])
      if (this.objectiveState(questId, phase, number) === "unstarted")
        this.#setObjective(questId, phase, number, "started");
    this.#tell("questPhase", questId, `phase_${phase}`, null);
  }

  #setStateIfNew(questId: string): void {
    if (this.stateOf(questId) === "unstarted") this.#setState(questId, "started");
  }

  #endPhase(questId: string, phase: number, isSkipped: boolean): void {
    this.#journal(questId, this.rules.phase(questId, phase)?.completedJournalEntry ?? null, true);
    if (isSkipped) return;
    for (const { scope, node } of this.rules.phaseFlows(questId, phase))
      this.#complete(scope, node);
  }

  #show(questId: string, phase: number, objective: number, value: string): void {
    const wasHidden = this.isHidden(questId, phase, objective);
    this.#values.set(`shown ${questId} ${phase} ${objective}`, value);
    const isStarted = this.objectiveState(questId, phase, objective) === "started";
    if (isStarted && wasHidden && value === "Shown") this.#appear(questId, phase, objective);
  }

  /** The journal tells about an objective once a player can see it. */
  #appear(questId: string, phase: number, objective: number): void {
    const key = `seen ${questId} ${phase} ${objective}`;
    if (this.#values.has(key)) return;
    this.#values.set(key, "yes");
    const row = this.rules.objective(questId, phase, objective);
    this.#journal(questId, row?.journalEntry ?? null, false, { phase, objective });
  }

  #setObjective(questId: string, phase: number, objective: number, state: string): void {
    const before = this.objectiveState(questId, phase, objective);
    if (before === state) return;
    this.#values.set(`objective ${questId} ${phase} ${objective}`, state);
    const row = this.rules.objective(questId, phase, objective);
    if (state === "started" && !this.isHidden(questId, phase, objective))
      this.#appear(questId, phase, objective);
    if (state === "succeeded" || state === "failed") {
      this.events.push({ kind: "objective", questId, phase, objective, state });
      if (before === "started" && this.#values.has(`seen ${questId} ${phase} ${objective}`))
        this.#journal(
          questId,
          (state === "succeeded" ? row?.successJournalEntry : row?.failureJournalEntry) ?? null,
          true,
          { phase, objective },
        );
    }
    const isCurrent = this.stateOf(questId) === "started" && this.phaseOf(questId) === phase;
    if (isCurrent && state === "failed" && row?.optional === false)
      this.#setState(questId, "failed");
    if (isCurrent && state === "succeeded") {
      for (const { scope, node } of this.rules.phaseFlows(questId, phase)) {
        this.#leave(scope, node, `objective_${objective}`);
        if (row?.optional === false) this.#tryComplete(scope, node, questId, phase);
      }
    }
    const port = state === "succeeded" ? "On Succeed" : state === "failed" ? "On Fail" : "On Start";
    this.#tell("questObjective", questId, port, `${phase} ${objective}`);
  }

  /** `PhaseStateFlowNode.Begin`: what was done before the phase began counts at once. */
  #passSucceeded(scope: RunScope, node: Node): void {
    const [action] = node.actions;
    const questId = action?.questPart?.quest.id ?? scope.quest?.id ?? "";
    const phase = action?.questPart?.phase ?? -1;
    for (const { number, optional } of this.rules.phase(questId, phase)?.objectives ?? []) {
      if (this.objectiveState(questId, phase, number) !== "succeeded") continue;
      this.#leave(scope, node, `objective_${number}`);
      if (!optional) this.#tryComplete(scope, node, questId, phase);
    }
  }

  #tryComplete(scope: RunScope, node: Node, questId: string, phase: number): void {
    const needed = (this.rules.phase(questId, phase)?.objectives ?? []).filter(
      ({ optional }) => !optional,
    );
    if (needed.every(({ number }) => this.objectiveState(questId, phase, number) === "succeeded"))
      this.#complete(scope, node);
  }

  #complete(scope: RunScope, node: Node): void {
    const key = `complete ${scope.key} ${node.id}`;
    if (this.#values.has(key)) return;
    this.#values.set(key, "yes");
    this.#leave(scope, node, "output");
  }

  /** Runs the rules that wait for a change of a quest. */
  #tell(
    kind: Check["kind"],
    questId: string,
    port: string | null,
    about: string | number | null,
  ): void {
    for (const { scope, node } of this.rules.triggersOf(kind)) {
      const part: QuestPart | null = node.trigger?.questPart ?? null;
      if ((part?.quest.id ?? scope.quest?.id) !== questId) continue;
      if (node.gameClass.endsWith("PhaseStateFlowNode")) continue;
      if (kind === "questEvent" && part?.event !== about) continue;
      if (kind === "questVariable" && node.trigger?.name !== about) continue;
      if (kind === "questObjective" && `${part?.phase} ${part?.objective}` !== about) continue;
      if (kind === "questState" && node.gameClass.endsWith("QuestStartFlowNode")) {
        if (port === "On Start") this.#fire(scope, node, null);
      } else this.#fire(scope, node, port);
    }
  }

  #journal(
    questId: string,
    text: string | null,
    isDone = false,
    task: { readonly phase: number; readonly objective: number } | null = null,
  ): void {
    if (text !== null && text.trim() !== "")
      this.events.push({ kind: "journal", questId, text, isDone, task });
  }

  /** Forgets a value that is back at its start, so that two runs in the same state are equal. */
  #set(key: string, value: string, start: string | null = null): void {
    if (value === start) this.#values.delete(key);
    else this.#values.set(key, value);
  }
}

/** An item can also be a gift, which is more than an assumption. */
export const isStanding = ({ kind }: Check): boolean =>
  kind === "factionStanding" || kind === "relationship";
export const keyOfStanding = ({ kind, subjects, who, towards }: Check): string =>
  JSON.stringify([kind, subjects.map(({ id }) => id), who, towards]);

/** What a step looks at to work out the new value of a variable. */
export const sourceOf = ({ kind, from }: Action): Check | null =>
  kind === "setQuestVariable" || kind === "setGraphVariable" ? from : null;

const isAssumed = (name: string): boolean => name.startsWith("given [");

const lastingKey = ({ kind, subjects, names, amount, value, name, comparison }: Check) =>
  // Whoever has got a thing passes every check for it.
  kind === "item"
    ? `item ${subjects.map(({ id }) => id).join()}`
    : JSON.stringify([kind, subjects.map(({ id }) => id), names, amount, value, name, comparison]);

const EMPTY = new Set(["", "0", "false", "null"]);

function compared(has: string, wanted: string, { comparison }: Check): boolean {
  const [one, other] = [has.toLowerCase(), wanted.toLowerCase()];
  const [a, b] = [Number(one || 0), Number(other || 0)];
  switch (comparison) {
    case "GreaterOrEqualTo":
      return a >= b;
    case "GreaterThan":
      return a > b;
    case "LessOrEqualTo":
      return a <= b;
    case "LessThan":
      return a < b;
    default: {
      const isNumber = one !== "" && other !== "" && !Number.isNaN(a) && !Number.isNaN(b);
      return isNumber ? a === b : one === other || (EMPTY.has(one) && EMPTY.has(other));
    }
  }
}

/** The rules of the quests of a build, for the runs through them. */
export class QuestRules {
  readonly #triggers = new Map<string, { readonly scope: RunScope; readonly node: Node }[]>();
  readonly #nodes = new Map<string, Map<number, Node>>();
  readonly #edges = new Map<string, Map<number, Graph["edges"][number][]>>();
  readonly #flows = new Map<string, { readonly scope: RunScope; readonly node: Node }[]>();
  readonly #hashes = new Map<string, bigint>();
  /** The variables and items that a check of the scene asks for. */
  readonly #asked = new Set<string>();
  /** The least and the most that a check compares each variable with. */
  readonly #compared = new Map<string, { least: number; most: number }>();
  readonly #leftOut = new Set<string>();
  readonly #matter = new Map<string, boolean>();
  readonly #gifting = new Set<string>();
  readonly #kept = new Map<string, ReadonlySet<string>>();
  readonly #numbers = new Map<Action, number>();

  /** `followed` are the quests whose rules run. Of the others, a run only knows what its own steps change.
   * With `keepsAll`, also what nothing asks for tells two states apart. */
  constructor(
    private readonly loaded: LoadedSnapshot,
    private readonly followed: ReadonlySet<string>,
    readonly canHappen: (action: Action) => boolean,
    readonly keepsAll: boolean,
  ) {
    for (const quest of loaded.snapshot.quests) {
      if (!followed.has(quest.id) || quest.graph === null) continue;
      const scope = { key: `quest ${quest.id}`, quest, graph: quest.graph };
      for (const node of quest.graph.nodes) {
        if (node.gameClass.endsWith("PhaseStateFlowNode")) {
          const part = node.actions[0]?.questPart;
          push(this.#flows, `${part?.quest.id ?? quest.id} ${part?.phase}`, { scope, node });
        } else if (node.trigger !== null) push(this.#triggers, node.trigger.kind, { scope, node });
        for (const one of [node.condition, node.trigger, ...node.branches.map((b) => b.condition)])
          this.readsOf(one, scope);
        for (const action of node.actions) this.readsOf(sourceOf(action), scope);
      }
    }
  }

  get standings(): Standings {
    return this.loaded.rules.standings;
  }

  /** The quests whose rules run. */
  get running(): readonly Quest[] {
    return [...this.followed].flatMap((id) => this.quest(id) ?? []);
  }

  isFollowed(questId: string): boolean {
    return this.followed.has(questId);
  }

  quest(id: string): Quest | undefined {
    return this.loaded.rows.quest.get(id);
  }

  phase(questId: string, phase: number) {
    return this.quest(questId)?.phases.find(({ number }) => number === phase);
  }

  objective(questId: string, phase: number, objective: number) {
    return this.phase(questId, phase)?.objectives.find(({ number }) => number === objective);
  }

  object(part: QuestPart | null): QuestObject | undefined {
    return this.quest(part?.quest.id ?? "")?.objects.find(
      ({ number }) => number === part?.questObject,
    );
  }

  peopleIn(who: Action["who"], quest: Quest | null): readonly string[] {
    if (who?.ref?.kind === "person") return [who.ref.id];
    const owner = who?.quest == null ? quest : this.quest(who.quest.id);
    const object = owner?.objects.find(({ number }) => number === who?.questObject);
    return who === null ? [] : (object?.people ?? []).map(({ id }) => id);
  }

  triggersOf(kind: Check["kind"]) {
    return this.#triggers.get(kind) ?? [];
  }

  /** The nodes that lead a quest from one phase to the next. */
  phaseFlows(questId: string, phase: number) {
    return this.#flows.get(`${questId} ${phase}`) ?? [];
  }

  node(scope: RunScope, id: number): Node | undefined {
    let nodes = this.#nodes.get(scope.key);
    if (nodes === undefined) {
      nodes = new Map(scope.graph.nodes.map((node) => [node.id, node]));
      this.#nodes.set(scope.key, nodes);
    }
    return nodes.get(id);
  }

  edgesFrom(scope: RunScope, id: number): readonly Graph["edges"][number][] {
    let edges = this.#edges.get(scope.key);
    if (edges === undefined) {
      edges = Map.groupBy(scope.graph.edges, ({ from }) => from);
      this.#edges.set(scope.key, edges);
    }
    return edges.get(id) ?? [];
  }

  /** Of the variables of a conversation, a run keeps only those that something asks for. */
  keepOnly({ key }: RunScope, names: ReadonlySet<string>): void {
    this.#kept.set(key, names);
  }

  isKept({ key }: RunScope, name: string): boolean {
    return this.#kept.get(key)?.has(name) ?? true;
  }

  /** Names conversations in which a gift counts, although they belong to no followed quest. */
  countGiftsIn(scopes: readonly RunScope[]): void {
    for (const { key } of scopes) this.#gifting.add(key);
  }

  /**
   * Whether a step can make a difference for the followed quests or, in a conversation of one of them, for
   * the player.
   */
  isChange({ kind, questPart }: Action, { key, quest }: RunScope): boolean {
    const isOwn = quest !== null && this.followed.has(quest.id);
    if (isOwn || this.#gifting.has(key)) return CHANGING.has(kind) || NOTABLE.has(kind);
    return CHANGING.has(kind) && this.followed.has(questPart?.quest.id ?? "");
  }

  /** Tells the rules of a check that can come up, so that a run remembers what it asks for. */
  readsOf(check: Check | null, scope: RunScope): void {
    for (const name of this.namesIn(check, scope)) this.#asked.add(name);
    if (check !== null) this.#compare(check, scope);
  }

  #compare(check: Check, scope: RunScope): void {
    for (const part of check.checks) this.#compare(part, scope);
    const wanted = check.amount ?? Number(check.value ?? NaN);
    if (Number.isNaN(wanted)) return;
    for (const name of this.namesIn({ ...check, checks: [], comparedWith: null }, scope)) {
      const { least, most } = this.#compared.get(name) ?? { least: wanted, most: wanted };
      this.#compared.set(name, { least: Math.min(least, wanted), most: Math.max(most, wanted) });
    }
  }

  /** How far a counter goes. Beyond the bounds every check of it has the same answer. */
  boundsOf(name: string, start: number): { readonly least: number; readonly most: number } {
    const { least, most } = this.#compared.get(name) ?? { least: 0, most: 0 };
    return {
      least: Math.min(least - 1, start, -COUNTED),
      most: Math.max(most + 1, start, COUNTED),
    };
  }

  /** Notes what a run gave up on, in words for the person who runs the build. */
  leaveOut(what: string): void {
    this.#leftOut.add(what);
  }

  get leftOut(): readonly string[] {
    return [...this.#leftOut];
  }

  /** The values of a run that a check looks at. */
  namesIn(check: Check | null, scope: RunScope): string[] {
    if (check === null) return [];
    const { kind, name, questPart, subjects, checks, comparedWith, who } = check;
    const quest = questPart?.quest.id ?? scope.quest?.id;
    const { phase, objective, event } = questPart ?? {};
    const own: Partial<Record<Check["kind"], readonly string[]>> = {
      graphVariable: [`variable ${scope.key} ${name}`],
      questVariable: [`variable ${quest} ${name}`],
      questState: [`state ${quest}`],
      questPhase: [`phase ${quest}`],
      questObjective: [
        `phase ${quest}`,
        `objective ${quest} ${phase} ${objective}`,
        `shown ${quest} ${phase} ${objective}`,
      ],
      questEvent: [`event ${quest} ${event}`],
      dead: this.peopleIn(who, scope.quest).map((id) => `dead ${id}`),
      item: subjects.map(({ id }) => `given item ${id}`),
    };
    return [
      ...(own[kind] ?? []),
      ...(LASTING.has(kind) ? [`given ${lastingKey(check)}`] : []),
      ...checks.flatMap((part) => this.namesIn(part, scope)),
      ...this.namesIn(comparedWith, scope),
    ];
  }

  /** The values of a run that a step changes. */
  namesOf(action: Action, scope: RunScope): string[] {
    if (!this.canHappen(action)) return [];
    const { kind, name, value, questPart, subjects, who } = action;
    const quest = questPart?.quest.id ?? scope.quest?.id;
    const { phase, objective, event } = questPart ?? {};
    switch (kind) {
      case "setQuestState":
        return [`state ${quest}`];
      case "setQuestPhase":
        return [`phase ${quest}`];
      case "setObjective":
        return value === "Shown" || value === "Hidden"
          ? [`shown ${quest} ${phase} ${objective}`]
          : [`objective ${quest} ${phase} ${objective}`];
      case "setQuestVariable":
        return [`variable ${quest} ${name}`];
      case "setGraphVariable":
        return [`variable ${scope.key} ${name}`];
      case "triggerQuestEvent":
        return [`event ${quest} ${event}`];
      case "giveItem":
      case "takeItem":
        return subjects.map(({ id }) => `given item ${id}`);
      case "kill":
        return this.peopleIn(who, scope.quest).map((id) => `dead ${id}`);
      default:
        return [];
    }
  }

  /** Whether a value can decide what happens next. */
  matters(name: string): boolean {
    let known = this.#matter.get(name);
    if (known === undefined) {
      known =
        this.keepsAll ||
        (name.startsWith("variable ") || name.startsWith("given item ")
          ? this.#asked.has(name)
          : !/^(?:did|given rewards|gone) /.test(name));
      this.#matter.set(name, known);
    }
    return known;
  }

  hashOf(name: string, value: string): bigint {
    const entry = `${name}=${value}`;
    let hash = this.#hashes.get(entry);
    if (hash === undefined) {
      hash = BigInt(Bun.hash(entry));
      this.#hashes.set(entry, hash);
    }
    return hash;
  }

  /**
   * What the events change for the player beside the state of the run, such as a gift. A step is judged by its
   * own events and not by what the run did before, because runs with one key share their next steps.
   */
  effectsOf(events: readonly RunEvent[], which: "all" | "harmful" = "all"): string {
    const effects = events.flatMap((event) =>
      event.kind === "action" &&
      (which === "all"
        ? NOTABLE.has(event.action.kind) || event.action.kind === "takeItem"
        : HARMFUL.has(event.action.kind))
        ? [`${this.numberOf(event.action)}`]
        : event.kind === "rewards" && which === "all"
          ? [`rewards ${event.questId} ${event.set.number}`]
          : event.kind === "journal" && which === "all"
            ? [`journal ${event.text}`]
            : [],
    );
    return [...new Set(effects)].sort().join();
  }

  numberOf(action: Action): number {
    const known = this.#numbers.get(action);
    if (known !== undefined) return known;
    this.#numbers.set(action, this.#numbers.size);
    return this.#numbers.size - 1;
  }
}

function push<T>(map: Map<string, T[]>, key: string, value: T): void {
  const known = map.get(key);
  if (known === undefined) map.set(key, [value]);
  else known.push(value);
}
