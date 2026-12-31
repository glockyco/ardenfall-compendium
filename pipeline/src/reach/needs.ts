import type {
  Action,
  Check,
  Graph,
  Lock,
  Participant,
  Position,
  Quest,
  QuestObject,
  Ref,
} from "../../../contract/generated/snapshot.ts";
import type { LoadedSnapshot } from "../snapshot/load.ts";
import { type Checks, readingOf } from "./checks.ts";
import { itemKey, memberKey, personKey, questKey, rowKey, unlockedKey } from "./keys.ts";
import { all, any, cut, fact, type Need, NOTHING, unread } from "./solver.ts";

/** Where a check or a step stands: in the rules of a quest, in a conversation, or in a scene. */
export interface Scope {
  /** Tells the variables of one graph apart from those of another. */
  readonly key: string;
  readonly quest: Quest | null;
  readonly graph: Graph | null;
}

export const SCENE: Scope = { key: "scene", quest: null, graph: null };

/** What the export can't tell on its own, such as whether a player gets near a place. */
export interface Surroundings {
  /** A player comes this close to one of the spots. */
  readonly near: (key: string, positions: readonly Position[], radius: number) => Need;
  readonly place: (id: string) => Need;
}

/** What the steps of all graphs do to one variable. */
interface Setters {
  readonly values: Set<string>;
  isCounted: boolean;
  /** Every step that counts adds one, so that no whole number is passed over. */
  isByOne: boolean;
  isComputed: boolean;
}

export const NEVER_CREATED = "The game never creates the quest that it needs.";
const UNREADABLE = "Needs something that isn't known yet.";
const NEVER_SET = "Nothing in the game sets the value that it waits for.";
const COMPUTED = "Depends on an unknown number.";

/** What each check of the game takes. */
export class NeedReader {
  readonly #setters = new Map<string, Setters>();
  readonly #children: ReadonlyMap<string | null, readonly { readonly id: string }[]>;
  readonly #races: readonly ReadonlySet<string>[];
  readonly #traits: ReadonlySet<string>;

  constructor(
    private readonly loaded: LoadedSnapshot,
    private readonly checks: Checks,
    private readonly surroundings: Surroundings,
    steps: Iterable<{ readonly scope: Scope; readonly action: Action }>,
  ) {
    const { snapshot, rows } = loaded;
    for (const { scope, action } of steps) {
      const key = variableOf(action, scope);
      if (key === null) continue;
      const known = this.#setters.get(key) ?? {
        values: new Set(),
        isCounted: false,
        isByOne: true,
        isComputed: false,
      };
      const value = valueOf(action);
      if (value === null) known.isComputed = true;
      else if (action.operation === "Set") known.values.add(value);
      else {
        known.isCounted = true;
        known.isByOne &&= action.operation === "Add" && Number(value) === 1;
      }
      this.#setters.set(key, known);
    }
    this.#children = Map.groupBy(snapshot.items, ({ parent }) => parent?.id ?? null);
    this.#races = snapshot.playableRaces.flatMap(({ races }) =>
      races.map(({ id }) => {
        const race = rows.race.get(id);
        return new Set([race?.name ?? "", ...(race?.groups ?? [])]);
      }),
    );
    this.#traits = new Set(
      snapshot.balance.characterCreation.traitChoices.map((choice) => choice.id),
    );
  }

  of(check: Check | null, scope: Scope): Need {
    if (check === null) return NOTHING;
    const { canHold } = this.checks.of(check);
    // A negated check passes unless its opposite always holds. What the opposite takes doesn't matter.
    if (canHold === "no") {
      const [quest] = this.checks.disabledQuests(check);
      return quest === undefined
        ? cut("What it needs never happens in this build.", null)
        : cut(NEVER_CREATED, quest);
    }
    if (check.negated) return canHold === "unknown" ? unread(UNREADABLE) : NOTHING;
    return this.#plain(check, scope);
  }

  every(checks: readonly Check[], scope: Scope): Need {
    return all(...checks.map((check) => this.of(check, scope)));
  }

  /** What it takes to open a lock. `id` is that of the door or container. */
  lock(lock: Lock | null, id: string, lockedDuring: unknown): Need {
    if (lock === null || lockedDuring !== null) return NOTHING;
    // `Door` and `Container` lock what a conversation opens, even if the lock says otherwise.
    if (lock.state === "Unlocked" && lock.dialogue === null) return NOTHING;
    const ways = [
      ...(lock.canBePicked ? [this.#lockpick()] : []),
      ...lock.keys.map((key) => fact(itemKey(key.id))),
      ...(lock.dialogue === null ? [] : [fact(unlockedKey("dialogue", lock.dialogue.id))]),
      fact(unlockedKey("object", id)),
    ];
    return any(...ways);
  }

  /** Any of the items, and those derived from them where the game counts these too. */
  items(refs: readonly Ref[], withChildren: boolean): Need {
    const ids = new Set(refs.map(({ id }) => id));
    // A set also visits what is added while it is walked.
    if (withChildren)
      for (const id of ids) for (const child of this.#children.get(id) ?? []) ids.add(child.id);
    return any(...[...ids].map((id) => fact(itemKey(id))));
  }

  object(part: { readonly quest: Ref; readonly questObject: number | null } | null) {
    if (part === null) return undefined;
    const quest = this.loaded.rows.quest.get(part.quest.id);
    return quest?.objects.find(({ number }) => number === part.questObject);
  }

  /** That a player can meet someone. A conversation always has its speaker. */
  who(who: Participant | null): Need {
    if (who === null) return unread(UNREADABLE);
    const { role, ref, quest, questObject } = who;
    if (role === "player" || role === "speaker") return NOTHING;
    if (ref?.kind === "person") return fact(personKey(ref.id));
    const object = quest === null ? undefined : this.object({ quest, questObject });
    const people = peopleOf(object);
    return people.length === 0
      ? unread(UNREADABLE)
      : any(...people.map((id) => fact(personKey(id))));
  }

  #lockpick(): Need {
    const picks = this.loaded.snapshot.items.filter(
      ({ gameClass }) => gameClass === "LockpickItemData",
    );
    if (picks.length === 0) return unread("Needs a lockpick, and the export has none.");
    return any(...picks.map(({ id }) => fact(itemKey(id))));
  }

  #plain(check: Check, scope: Scope): Need {
    const { kind, who, subjects, names, questPart, value, comparison, checks } = check;
    const questId = questPart?.quest.id ?? scope.quest?.id;
    switch (kind) {
      case "all":
        return this.every(checks, scope);
      case "any":
        return any(...checks.map((part) => this.of(part, scope)));
      case "questState":
        if (questId === undefined) return unread(UNREADABLE);
        return this.#questState(questId, value ?? "started");
      case "questPhase":
        if (questId === undefined) return unread(UNREADABLE);
        return questPart?.phase == null
          ? fact(questKey(questId, "started"))
          : fact(phaseKey(questId, questPart.phase));
      case "questObjective":
        return questId === undefined || questPart === null
          ? unread(UNREADABLE)
          : this.#objective(questId, questPart.phase, questPart.objective, value ?? "succeeded");
      case "questEvent":
        return questId === undefined || questPart?.event == null
          ? unread(UNREADABLE)
          : fact(eventKey(questId, questPart.event));
      case "questVariable":
      case "graphVariable":
      case "globalVariable":
        return this.#variable(check, scope);
      case "item":
      case "equipped":
      case "bookRead":
      case "weaponDrawn": {
        // Fewer than some number, or anything at all.
        if (subjects.length === 0) return NOTHING;
        if (comparison?.startsWith("Less")) return NOTHING;
        const items = this.items(subjects, value === "passesIfParent");
        return who?.role === "questObject" ? all(items, this.who(who)) : items;
      }
      case "dead":
      case "damaged":
      case "pickpocketed":
      case "spawned":
        return this.who(who);
      case "trait": {
        const isOffered = subjects.some(({ id }) => this.#traits.has(id));
        return isOffered || this.#traits.size === 0 || who?.role !== "player"
          ? NOTHING
          : cut("It needs a trait that no new character can have.", subjects[0]?.id ?? null);
      }
      case "race": {
        if (who?.role !== "player" || names.length === 0 || this.#races.length === 0)
          return NOTHING;
        const fits = (race: ReadonlySet<string>) =>
          comparison === "containsAll"
            ? names.every((name) => race.has(name))
            : names.some((name) => race.has(name));
        return this.#races.some(fits)
          ? NOTHING
          : cut("It needs a people that no new character can belong to.", null);
      }
      case "atPlace":
      case "placeDiscovered":
        return any(...subjects.map(({ id }) => this.surroundings.place(id)));
      case "atQuestLocation": {
        if (who !== null && who.role !== "player") return NOTHING;
        const object = this.object(questPart);
        const positions = (object?.places ?? []).flatMap(({ position }) => position ?? []);
        if (object === undefined || positions.length === 0) return unread(UNREADABLE);
        const key = `quest ${questId} place ${object.number}`;
        return this.surroundings.near(key, positions, object.radius ?? 0);
      }
      case "lock": {
        const places = this.object(questPart)?.places ?? [];
        if (value !== "Unlocked") return NOTHING;
        return any(...places.map(({ objectId }) => this.#opened(objectId)));
      }
      case "faction":
        return who?.role === "player"
          ? any(...subjects.map(({ id }) => fact(memberKey(id))))
          : NOTHING;
      case "program":
        return this.checks.of(check).canHold === "unknown" ? unread(UNREADABLE) : NOTHING;
      default:
        return readingOf(kind) === "free" ? NOTHING : unread(UNREADABLE);
    }
  }

  #opened(objectId: string | null): Need {
    const { door, container } = this.loaded.rows;
    const locked = door.get(objectId ?? "") ?? container.get(objectId ?? "");
    if (locked === undefined || objectId === null) return unread(UNREADABLE);
    const during = "lockedDuring" in locked ? locked.lockedDuring : null;
    const kind = "portal" in locked ? "door" : "container";
    return all(fact(rowKey(kind, objectId)), this.lock(locked.lock, objectId, during));
  }

  #questState(id: string, value: string): Need {
    switch (value) {
      case "unstarted":
        return NOTHING;
      case "started":
      case "succeeded":
      case "failed":
        return fact(questKey(id, value));
      case "completed":
        return any(fact(questKey(id, "succeeded")), fact(questKey(id, "failed")));
      default:
        throw new Error(`What is the state ${value} of a quest?`);
    }
  }

  #objective(questId: string, phase: number | null, objective: number | null, value: string): Need {
    const state = (name: string) => fact(objectiveKey(questId, phase, objective, name));
    switch (value.toLowerCase()) {
      case "hidden":
      case "unstarted":
        return NOTHING;
      case "completed":
        return any(state("succeeded"), state("failed"));
      case "started":
        // `QuestPhase.OnPhaseStart` starts them all.
        return any(state("started"), state("shown"), fact(phaseKey(questId, phase ?? -1)));
      case "succeeded":
      case "failed":
        return state(value);
      default:
        throw new Error(`What is the state ${value} of an objective?`);
    }
  }

  #variable(check: Check, scope: Scope): Need {
    const { comparison, amount, name, comparedWith, kind, questPart } = check;
    const key = variableOf(check, scope);
    if (key === null || comparedWith !== null) return unread(COMPUTED);
    const quest = questPart === null ? scope.quest : this.loaded.rows.quest.get(questPart.quest.id);
    const variables = kind === "questVariable" ? quest?.variables : scope.graph?.variables;
    const start = variables?.find((one) => one.name === name)?.startValue ?? null;
    const wanted = (check.value ?? (amount === null ? "True" : String(amount))).toLowerCase();
    // The time since something, such as `SecondsSince` above 12:00:00. Waiting is enough for it.
    if (comparison === "GreaterThan" && /^\d+:\d\d:\d\d$/.test(wanted)) return NOTHING;
    const setters = this.#setters.get(key);
    const passes = (value: string): boolean => {
      const [has, needed] = [Number(value), Number(wanted)];
      switch (comparison) {
        case null:
        case "EqualTo":
          return isSame(value, wanted);
        case "GreaterOrEqualTo":
          return has >= needed;
        case "GreaterThan":
          return has > needed;
        case "LessOrEqualTo":
          return has <= needed;
        case "LessThan":
          return has < needed;
        default:
          throw new Error(`What does ${comparison} mean for a variable?`);
      }
    };
    if (passes(start ?? "")) return NOTHING;
    if (setters === undefined) return cut(NEVER_SET, null);
    const ways = [...setters.values].filter(passes).map((value) => fact(`${key} = ${value}`));
    // Counting up passes every number above, but steps of three can miss a five.
    const isMet = setters.isByOne && /^\d+$/.test(wanted) && Number(wanted) > Number(start ?? 0);
    if (setters.isCounted)
      ways.push(
        comparison?.startsWith("Greater") || isMet
          ? fact(`${key} counts`)
          : all(fact(`${key} counts`), unread(COMPUTED)),
      );
    if (setters.isComputed) ways.push(all(fact(`${key} is computed`), unread(COMPUTED)));
    return ways.length === 0 ? cut(NEVER_SET, null) : any(...ways);
  }
}

/** The fact that a step makes of a variable. Null for a step that sets none. */
export function variableKey(action: Action, scope: Scope): string | null {
  const key = variableOf(action, scope);
  if (key === null) return null;
  const value = valueOf(action);
  if (value === null) return `${key} is computed`;
  return action.operation === "Set" ? `${key} = ${value}` : `${key} counts`;
}

function variableOf(
  { kind, name, questPart }: Pick<Action | Check, "name" | "questPart"> & { readonly kind: string },
  scope: Scope,
): string | null {
  if (kind === "setQuestVariable" || kind === "questVariable")
    return `variable ${name} of quest ${questPart?.quest.id ?? scope.quest?.id}`;
  if (kind === "setGraphVariable" || kind === "graphVariable")
    return `variable ${name} of ${scope.key}`;
  return kind === "setGlobalVariable" || kind === "globalVariable"
    ? `global variable ${name}`
    : null;
}

function valueOf({ value, amount, from }: Action): string | null {
  if (from !== null) return null;
  return value?.toLowerCase() ?? (amount === null ? null : String(amount));
}

const EMPTY = new Set(["", "0", "false", "null"]);

function isSame(a: string, b: string): boolean {
  const [one, other] = [a.toLowerCase(), b.toLowerCase()];
  return one === other || (EMPTY.has(one) && EMPTY.has(other));
}

export const phaseKey = (questId: string, phase: number) => `quest ${questId} phase ${phase}`;
export const eventKey = (questId: string, event: number) => `quest ${questId} event ${event}`;
export const objectiveKey = (
  questId: string,
  phase: number | null,
  objective: number | null,
  state: string,
) => `quest ${questId} objective ${phase}.${objective} ${state}`;

function peopleOf(object: QuestObject | undefined): string[] {
  const named = (object?.places ?? []).flatMap(({ who }) =>
    who?.ref?.kind === "person" ? [who.ref.id] : [],
  );
  return [...new Set([...(object?.people ?? []).map(({ id }) => id), ...named])];
}
