import { type Cut, type Reach, reachable, unavailable } from "./reach.ts";

/** What has to hold. A fact goes by a key, such as `item brass-key`. */
export type Need =
  | { readonly kind: "fact"; readonly key: string }
  | { readonly kind: "all"; readonly of: readonly Need[] }
  | { readonly kind: "any"; readonly of: readonly Need[] }
  /** The export can't tell. Only the proven reading, in which nothing passes without a proof, stops there. */
  | { readonly kind: "unread"; readonly gap: string }
  /** It never holds. */
  | { readonly kind: "cut"; readonly cut: Cut };

export const NOTHING: Need = { kind: "all", of: [] };
export const fact = (key: string): Need => ({ kind: "fact", key });
export const all = (...of: readonly Need[]): Need => ({ kind: "all", of });
export const any = (...of: readonly Need[]): Need => ({ kind: "any", of });
export const unread = (gap: string): Need => ({ kind: "unread", gap });
export const cut = (reason: string, by: string | null): Need => ({
  kind: "cut",
  cut: { reason, by },
});

/**
 * What counts as passed. `proven` takes only ground to which a way is known and checks that we can read. `open` also
 * takes ground that nothing known closes and every check that we can't read. `possible` finds what lies behind the
 * things that close it.
 */
export type Reading = "proven" | "open" | "possible";

const ORDER = { proven: 0, open: 1, possible: 2 } as const satisfies Record<Reading, number>;

/** Whether something that is known in one reading also holds in another one. */
export const isIn = (known: Reading | undefined, reading: Reading): boolean =>
  known !== undefined && ORDER[known] <= ORDER[reading];

/** A fact that something outside of the rules decides, such as whether a player gets to a spot. */
interface Given {
  readonly holds: (reading: Reading) => boolean;
  /** Why it isn't proven. */
  readonly gap: () => string;
  /** What stands in its way, or null when nothing known does. */
  readonly blockOf: () => Need | null;
}

interface Known {
  readonly reading: Reading;
  /** How many facts were known before. What a fact rests on always came earlier. */
  readonly order: number;
  /** Null for a given one. */
  readonly by: Need | null;
}

interface Rule {
  readonly head: string;
  readonly need: Need;
}

/**
 * Follows from what holds to what else holds then, until nothing new appears. It starts with nothing, so
 * what only needs itself never holds. Facts are never taken back. A thing that rules out another one, such
 * as a choice between two endings, therefore goes unnoticed: each holds, but perhaps not both in one game.
 */
export class Solver {
  readonly #rules = new Map<string, Rule[]>();
  readonly #dependents = new Map<string, Rule[]>();
  readonly #given = new Map<string, Given>();
  readonly #known = new Map<string, Known>();
  readonly #gaps = new Map<string, string | null>();
  #open: string[] = [];
  /** Null while facts are still being added. */
  #openings: Set<string> | null = null;

  /** `sure` is the reading in which something is reachable. */
  constructor(private readonly sure: Reading) {}

  /** Several rules for one fact are ways that are each enough. */
  rule(head: string, need: Need): void {
    const rule = { head, need };
    push(this.#rules, head, rule);
    for (const key of factsIn(need)) push(this.#dependents, key, rule);
  }

  /** Adds a fact from outside. The same one can come again. */
  given(key: string, given: Given): void {
    this.#given.set(key, given);
  }

  isDecided(key: string): boolean {
    return this.#rules.has(key) || this.#given.has(key);
  }

  /** The facts that rules ask for and that nothing decides. */
  undecided(): string[] {
    return [...this.#dependents.keys()].filter((key) => !this.isDecided(key));
  }

  /** Follows every rule. Call it once for a reading before `ask`. */
  begin(reading: Reading): void {
    for (const rules of this.#rules.values()) for (const rule of rules) this.#try(rule, reading);
    this.#follow(reading);
  }

  /** Looks at the facts from outside again. True when one of them is new. */
  ask(reading: Reading): boolean {
    let isNew = false;
    for (const [key, { holds }] of this.#given) {
      if (this.#has(key, reading) || !holds(reading)) continue;
      this.#learn(key, reading, null);
      isNew = true;
    }
    this.#follow(reading);
    return isNew;
  }

  holds(need: Need, reading: Reading): boolean {
    switch (need.kind) {
      case "fact":
        return this.#has(need.key, reading);
      case "all":
        return need.of.every((part) => this.holds(part, reading));
      case "any":
        return need.of.some((part) => this.holds(part, reading));
      case "unread":
        return reading !== "proven";
      case "cut":
        return false;
    }
  }

  /** The class of anything that can be said with facts, once all readings are done. */
  reach(need: Need): Reach {
    if (this.holds(need, this.sure))
      return reachable("A chain of facts leads to it from a new character.");
    if (this.holds(need, "possible"))
      return unavailable(this.#gapIn(need, Infinity) ?? NO_GAP, null);
    const cut = this.#cutIn(need, new Set());
    return cut === null ? unavailable(CIRCLE, null) : unavailable(cut.reason, cut.by);
  }

  /** What rules a need out in the reading in which everything unread passes. */
  cutOf(need: Need): Cut | null {
    return this.#cutIn(need, new Set());
  }

  /**
   * The facts that still hold in the possible reading when some others never do. A need that holds only with
   * them comes after them.
   */
  without(blocked: ReadonlySet<string>): (need: Need) => boolean {
    const known = new Set<string>();
    const holds = (need: Need): boolean => {
      switch (need.kind) {
        case "fact":
          return known.has(need.key);
        case "all":
          return need.of.every(holds);
        case "any":
          return need.of.some(holds);
        default:
          return need.kind === "unread";
      }
    };
    const open: string[] = [];
    const learn = (key: string): void => {
      if (known.has(key) || blocked.has(key)) return;
      known.add(key);
      open.push(key);
    };
    for (const [key, { by }] of this.#known) if (by === null) learn(key);
    for (const rules of this.#rules.values())
      for (const { head, need } of rules) if (holds(need)) learn(head);
    for (let key = open.pop(); key !== undefined; key = open.pop())
      for (const { head, need } of this.#dependents.get(key) ?? []) if (holds(need)) learn(head);
    return holds;
  }

  #has(key: string, reading: Reading): boolean {
    return isIn(this.#known.get(key)?.reading, reading);
  }

  #try({ head, need }: Rule, reading: Reading): void {
    if (!this.#known.has(head) && this.holds(need, reading)) this.#learn(head, reading, need);
  }

  #learn(key: string, reading: Reading, by: Need | null): void {
    if (this.#known.has(key)) return;
    this.#known.set(key, { reading, order: this.#known.size, by });
    this.#open.push(key);
    this.#openings = null;
  }

  #follow(reading: Reading): void {
    for (let key = this.#open.pop(); key !== undefined; key = this.#open.pop())
      for (const rule of this.#dependents.get(key) ?? []) this.#try(rule, reading);
  }

  /** The first thing on the way that isn't proven. It only looks at facts that came before. */
  #gapIn(need: Need, before: number): string | null {
    switch (need.kind) {
      case "unread":
        return need.gap;
      case "cut":
        return null;
      case "all": {
        const part = need.of.find((one) => !this.holds(one, this.sure));
        return part === undefined ? null : this.#gapIn(part, before);
      }
      case "any": {
        for (const part of need.of) {
          const gap = this.holds(part, "possible") ? this.#gapIn(part, before) : null;
          if (gap !== null) return gap;
        }
        return null;
      }
      case "fact": {
        const known = this.#known.get(need.key);
        if (known === undefined || known.order >= before) return null;
        const told = this.#gaps.get(need.key);
        if (told !== undefined) return told;
        const gap = isIn(known.reading, this.sure)
          ? null
          : known.by === null
            ? (this.#given.get(need.key)?.gap() ?? null)
            : this.#gapIn(known.by, known.order);
        this.#gaps.set(need.key, gap);
        return gap;
      }
    }
  }

  /** The first cut in a need that is ruled out. Null for one that isn't, or that only needs itself. */
  #cutIn(need: Need, seen: Set<string>): Cut | null {
    if (need.kind === "cut") return need.cut;
    if (need.kind === "unread" || this.#isOpen(need)) return null;
    if (need.kind !== "fact") {
      for (const part of need.of) {
        const found = this.#cutIn(part, seen);
        if (found !== null) return found;
      }
      return null;
    }
    const { key } = need;
    if (seen.has(key)) return null;
    seen.add(key);
    const block = this.#given.get(key)?.blockOf() ?? null;
    const ways = (this.#rules.get(key) ?? []).map((rule) => rule.need);
    for (const way of block === null ? ways : [block, ...ways]) {
      const found = this.#cutIn(way, seen);
      if (found !== null) return found;
    }
    return null;
  }

  /** Whether something that nobody has cut could still make a need hold, once all readings are done. */
  #isOpen(need: Need): boolean {
    switch (need.kind) {
      case "fact":
        this.#openings ??= this.#uncut();
        return this.#openings.has(need.key);
      case "all":
        return need.of.every((part) => this.#isOpen(part));
      case "any":
        return need.of.some((part) => this.#isOpen(part));
      case "unread":
        return true;
      case "cut":
        return false;
    }
  }

  /** The facts with at least one way that no cut closes. What only needs itself isn't among them. */
  #uncut(): Set<string> {
    const found = new Set(this.#known.keys());
    this.#openings = found;
    for (let size = -1; size < found.size;) {
      size = found.size;
      for (const [key, { blockOf }] of this.#given) {
        if (found.has(key)) continue;
        const block = blockOf();
        // Nobody knows what keeps a player from there, so it isn't cut.
        if (block === null || this.#isOpen(block)) found.add(key);
      }
      for (const [key, rules] of this.#rules)
        if (!found.has(key) && rules.some(({ need }) => this.#isOpen(need))) found.add(key);
    }
    return found;
  }
}

const NO_GAP = "No complete way known.";
const CIRCLE = "Every known way to it needs it first.";

function factsIn(need: Need): string[] {
  if (need.kind === "fact") return [need.key];
  return need.kind === "all" || need.kind === "any" ? need.of.flatMap(factsIn) : [];
}

function push<K, V>(map: Map<K, V[]>, key: K, value: V): void {
  const known = map.get(key);
  if (known === undefined) map.set(key, [value]);
  else known.push(value);
}
