// Whether a player can have something, and how we know.

/** What rules something out, with the row of the export that does it. */
export interface Cut {
  readonly reason: string;
  readonly by: string | null;
}

export type Reach =
  /** A chain of facts leads to it from a new character. */
  | { readonly kind: "reachable"; readonly proof: string }
  /** It is in the files, but no way leads to it. */
  | { readonly kind: "unavailable"; readonly cut: Cut };

export const reachable = (proof: string): Reach => ({ kind: "reachable", proof });
export const unavailable = (reason: string, by: string | null): Reach => ({
  kind: "unavailable",
  cut: { reason, by },
});

/** Reads a class. Leaving one out is an error of the types, so nobody can forget one. */
export function byClass<T>(
  reach: Reach,
  readers: {
    readonly reachable: (proof: string) => T;
    readonly unavailable: (cut: Cut) => T;
  },
): T {
  switch (reach.kind) {
    case "reachable":
      return readers.reachable(reach.proof);
    case "unavailable":
      return readers.unavailable(reach.cut);
  }
}

/** Of facts that all have to hold. The first that doesn't gives the reason. */
export function allOf(first: Reach, ...others: readonly Reach[]): Reach {
  return [first, ...others].find(({ kind }) => kind === "unavailable") ?? first;
}
