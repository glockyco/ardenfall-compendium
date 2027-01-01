// The rules of the guessing game: which pictures make a round, and what a guess brings.
import { grouped } from "../../../pipeline/src/publish/numbers.ts";
import type { Point } from "./map/camera.ts";
import { guessPath } from "./site.ts";

/** How many pictures a round has, and the most points that one of them brings. */
export const ROUND = 5;
export const FULL = 100;
/** The most points of a round. */
export const MOST = ROUND * FULL;

export interface Guessable extends Point {
  code: string;
  /** The name of what it shows. */
  name: string;
  region: string;
  /** It shows something that stands only there, such as a tower. */
  isEasy: boolean;
}

export const between = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
/** All points within 25 m, and half of them at 200 m. */
export const pointsAt = (away: number) =>
  Math.round(FULL * Math.exp(-Math.max(0, away - 25) / 250));
/** Exact close by, and in tens of metres farther away. */
export const metres = (away: number) =>
  `${grouped(away < 100 ? Math.round(away) : Math.round(away / 10) * 10)} m`;

/**
 * The pictures of a round, the easier ones first. Those that a player hasn't seen come before the others, and no two
 * show the same place as long as there are enough. `seen` has the latest one last.
 */
export function drawRound<T extends Guessable>(
  all: readonly T[],
  seen: readonly string[],
  random: () => number = Math.random,
): T[] {
  const last = new Map(seen.map((code, at) => [code, at]));
  const shuffled = all
    .map((one) => ({ one, at: random() }))
    .toSorted((a, b) => a.at - b.at)
    .map(({ one }) => one)
    .toSorted((a, b) => (last.get(a.code) ?? -1) - (last.get(b.code) ?? -1));
  const round: T[] = [];
  for (const apart of [150, 60, 0])
    for (const [isEasy, most] of [
      [true, 2],
      [false, ROUND],
      [true, ROUND],
    ] as const)
      for (const one of shuffled) {
        if (round.length === ROUND) break;
        if (one.isEasy !== isEasy || round.includes(one)) continue;
        if (round.filter((each) => each.isEasy === isEasy).length >= most) continue;
        if (round.every((each) => between(each, one) >= apart && (apart === 0 || each.name !== one.name))) round.push(one); // prettier-ignore
      }
  return round.toSorted((a, b) => Number(b.isEasy) - Number(a.isEasy));
}

/** A round that a friend has played, and their points when the address holds them. */
export interface Invitation<T> {
  round: T[];
  points: number | null;
}
/** What the address of a friend asks to play. Null without a whole round, such as when one of its pictures is gone. */
export function invitationIn<T extends Guessable>(
  query: URLSearchParams,
  all: readonly T[],
): Invitation<T> | null {
  const known = new Map(all.map((one) => [one.code, one]));
  const codes = new Set(query.get("round")?.split("."));
  const round = [...codes].flatMap((code) => known.get(code) ?? []);
  if (round.length !== ROUND) return null;
  const points = /^\d{1,3}$/.test(query.get("points") ?? "") ? Number(query.get("points")) : null;
  return { round, points: points !== null && points <= ROUND * FULL ? points : null };
}
/**
 * The address for a friend, such as `/guess-the-place/310?round=abc.def.ghi.jkl.mno`. The build writes a small page for
 * each score, because a chat app draws its card from the file and no code runs for a request. That page leads on to the
 * round.
 */
export const invitationTo = (round: readonly Guessable[], points: number) =>
  `${guessPath}/${points}?round=${round.map(({ code }) => code).join(".")}`;
/** Whether an address belongs to one of these pages. They differ only in a number, so most checks leave them out. */
export const isCard = (path: string) => new RegExp(`^${guessPath}/\\d+$`).test(path);
