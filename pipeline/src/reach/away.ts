/** Where a spot lies, seen from the closest ground that a new character surely reaches. In metres. */
export interface Away {
  readonly aside: number;
  /** Negative for a spot below. */
  readonly up: number;
}

/** Beyond this distance, no single number helps a player to get there. */
export const FAR = 30;

/** A smaller height or distance is no help to someone who stands there. */
const LEAST = 3;

/** Where to look for something that lies above, below or beside the paths. */
export interface Hint {
  readonly is: "above" | "below" | "beside";
  /** Rounded, because the ground isn't known better than that. */
  readonly metres: number;
}

export const WAY_IN = "You may not be able to get in.";
export const WAY_THERE = "You may not be able to get there.";

/** The height or the distance of a spot, or null when it doesn't help to find it. */
export function hintFrom(away: Away | null): Hint | null {
  if (away === null || away.aside > FAR) return null;
  const { aside, up } = away;
  if (up >= LEAST) return { is: "above", metres: rounded(up) };
  if (up <= -LEAST) return { is: "below", metres: rounded(-up) };
  return aside >= LEAST ? { is: "beside", metres: rounded(aside) } : null;
}

/** Fives above 20. */
const rounded = (length: number): number =>
  length > 20 ? Math.round(length / 5) * 5 : Math.round(length);
