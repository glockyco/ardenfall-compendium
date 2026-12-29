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

export const WAY_IN = "The way in is unconfirmed.";
export const WAY_THERE = "The way there is unconfirmed.";
const THIS_PART = "The way to this part is unconfirmed.";
/** Even a step or a small jump keeps its mark, because in the running game some of them led nowhere. */
export const LAST_STEP = "The last few steps to it are unconfirmed.";

/** Why it isn't certain that a player gets to a spot, in words that help to find it. */
export function awayGap(away: Away | null): string {
  if (away === null) return THIS_PART;
  const { aside, up } = away;
  if (aside > FAR) return THIS_PART;
  if (up >= LEAST) return `About ${metres(up)} above the ground.`;
  if (up <= -LEAST) return `About ${metres(-up)} below.`;
  if (aside >= LEAST) return `About ${metres(aside)} from the nearest path.`;
  return LAST_STEP;
}

/** The same in a few words, such as `28 m up`. Null for a reason that isn't a height or a distance. */
export function awayInShort(gap: string): string | null {
  const [, far, how = ""] = /^About (\d+ m) (above|below|from)/.exec(gap) ?? [];
  return far === undefined ? null : `${far} ${SHORT[how]}`;
}
const SHORT: Partial<Record<string, string>> = { above: "up", below: "down", from: "off the path" };

/** Whole metres, and fives above 20, because the ground isn't known better than that. */
function metres(far: number): string {
  return `${far > 20 ? Math.round(far / 5) * 5 : Math.round(far)} m`;
}
