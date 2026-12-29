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

/** Why it isn't certain that a player gets something. */
export interface Gap {
  /** The whole sentence. */
  readonly text: string;
  /**
   * `way` when a player may not get there at all, `spot` when only the last metres to it are unknown, and `distance`
   * when we know how far it is from the ground that a player surely reaches.
   */
  readonly about: "way" | "spot" | "distance";
  /** The distance in a few words, such as `28 m up`. */
  readonly distance: string | null;
}
const way = (text: string): Gap => ({ text, about: "way", distance: null });
/** A reason in words of its own is a reason that a player may not get there at all. */
export const gapOf = (gap: Gap | string): Gap => (typeof gap === "string" ? way(gap) : gap);

export const WAY_IN = "You may not be able to get in.";
export const WAY_THERE = "You may not be able to get there.";
const THIS_PART = "You may not be able to get here.";
/** Even a step or a small jump keeps its mark, because in the running game some of them led nowhere. */
const LAST_STEP = "It may be just out of reach.";

/** Why it isn't certain that a player gets to a spot, in words that help to find it. */
export function awayGap(away: Away | null): Gap {
  if (away === null) return way(THIS_PART);
  const { aside, up } = away;
  if (aside > FAR) return way(THIS_PART);
  if (up >= LEAST) return far(metres(up), "above the ground", "up");
  if (up <= -LEAST) return far(metres(-up), "below the nearest path", "down");
  if (aside >= LEAST) return far(metres(aside), "from the nearest path", "off the path");
  return { text: LAST_STEP, about: "spot", distance: null };
}
const far = (distance: string, where: string, short: string): Gap => ({
  text: `About ${distance} ${where}.`,
  about: "distance",
  distance: `${distance} ${short}`,
});

/** Whole metres, and fives above 20, because the ground isn't known better than that. */
function metres(length: number): string {
  return `${length > 20 ? Math.round(length / 5) * 5 : Math.round(length)} m`;
}
