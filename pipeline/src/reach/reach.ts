// Whether a player can have something, and how we know.
import { type Gap, gapOf } from "./away.ts";

export type Audience = "public" | "protected";

/** What rules something out, with the row of the export that does it. */
export interface Cut {
  readonly reason: string;
  readonly by: string | null;
}

export type Reach =
  /** A chain of facts leads to it from a new character. */
  | { readonly kind: "reachable"; readonly proof: string }
  /** It is in the files, but every way to it is cut. */
  | { readonly kind: "unavailable"; readonly cut: Cut }
  /** No complete way is known, and nothing rules one out. */
  | { readonly kind: "unconfirmed"; readonly gap: Gap };

export const reachable = (proof: string): Reach => ({ kind: "reachable", proof });
export const unavailable = (reason: string, by: string | null): Reach => ({
  kind: "unavailable",
  cut: { reason, by },
});
export const unconfirmed = (gap: Gap | string): Reach => ({
  kind: "unconfirmed",
  gap: gapOf(gap),
});

/** Reads a class. Leaving one out is an error of the types, so nobody can forget one. */
export function byClass<T>(
  reach: Reach,
  readers: {
    readonly reachable: (proof: string) => T;
    readonly unavailable: (cut: Cut) => T;
    readonly unconfirmed: (gap: Gap) => T;
  },
): T {
  switch (reach.kind) {
    case "reachable":
      return readers.reachable(reach.proof);
    case "unavailable":
      return readers.unavailable(reach.cut);
    case "unconfirmed":
      return readers.unconfirmed(reach.gap);
  }
}

const RANK = { reachable: 2, unconfirmed: 1, unavailable: 0 } as const satisfies Record<
  Reach["kind"],
  number
>;

/** Of facts that all have to hold, the worst one decides. The first of equals gives the reason. */
export function allOf(first: Reach, ...others: readonly Reach[]): Reach {
  return others.reduce((worst, next) => (RANK[next.kind] < RANK[worst.kind] ? next : worst), first);
}
