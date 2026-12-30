import type { CharacterDocument } from "../../../../../pipeline/src/publish/document.ts";
import type { Scale, Share } from "../../../../../pipeline/src/rules/scaling.ts";
import { type Change, pointsOf, shortOf } from "./changes.ts";
import type { Named } from "../links.ts";
import type { StatView } from "./stats.server.ts";
import { reached } from "./steps.ts";

/** What such a step can name. */
export const gearIn = ({
  followers,
  pocket,
  checks,
}: Pick<StatView, "followers" | "pocket"> & { checks: readonly Check[] }): Named[] => [
  ...checks.flatMap(({ links }) => links),
  ...followers.flatMap(({ name, href }) =>
    [name, shortOf(name)].map((said) => ({ name: said, href })),
  ),
  ...(pocket?.href ? [{ name: pocket.name, href: pocket.href }] : []),
];

/** Something that an attribute or a skill opens. */
export interface Check {
  points: number;
  /** Such as `Shove away the Heavy Board in Sinang Hollow` or `200 Diyuul from Iago the Old`. */
  thing: string;
  /** The pages behind the names in it. */
  links: readonly Named[];
}
/** What the browser needs to say what points bring. */
type Row = Pick<StatView, "stat" | "followers" | "locks"> & { checks: readonly Check[] };
type Rules = Pick<CharacterDocument, "most" | "curves">;
type ShareAt = (scale: Scale, points: number) => Share;

/** Whether a player gets it without luck, theft or killing. */
export const isSure = ({ share }: { share: number }) => share === 1;
/** A number that hardly moves is no reason for a choice. */
const FELT = 0.02;
function isFelt(one: string, other: string): boolean {
  const [a, b] = [Number.parseFloat(one), Number.parseFloat(other)];
  return Math.abs(a - b) > Math.max(Math.abs(a), Math.abs(b)) * FELT;
}

/** What more points bring, each as `Old Shortbow 12 damage instead of 5.9`: what they open, and then what grows. */
export function gainsOf(
  { stat, followers, checks }: Row,
  changes: readonly Change[],
  { from, to }: { from: number; to: number },
  { curves }: Pick<Rules, "curves">,
  shareAt: ShareAt,
): string[] {
  const opened = checks.flatMap(({ points, thing }) =>
    points > from && points <= to ? thing : [],
  );
  const told = changes.flatMap(({ at, tells, isGear }) => {
    const text = tells && isFelt(at(from), at(to)) ? tells(at(to), at(from)) : null;
    return text === null ? [] : [{ text, isGear }];
  });
  const own = told.flatMap(({ text, isGear }) => (isGear ? [] : text));
  // One weapon or spell is enough, because the table has the others.
  const [grown] = told.flatMap(({ text, isGear }) => (isGear ? text : []));
  const usable = followers.filter(({ minimum }) => stat.isAttribute || minimum <= to);
  const gear = followers.some(({ number }) => number !== null)
    ? strongestOf(usable, { from, to }, shareAt)
    : (grown ??
      fullOf(
        usable.filter(({ minimum }) => minimum > from),
        curves,
      ));
  return [...opened, ...(gear ? [gear] : []), ...own];
}

/** The best weapon that a player gets for sure against the one that is the best before, or the armor that gains most. */
function strongestOf(
  followers: Row["followers"],
  { from, to }: { from: number; to: number },
  shareAt: ShareAt,
): string | null {
  const numbered = followers.filter(isSure).flatMap(({ number, scale, isWeapon, name }) => {
    if (number === null) return [];
    const at = (points: number) => reached(number, scale, (one) => shareAt(one, points));
    return [{ name, isWeapon, before: at(from), after: at(to) }];
  });
  const mostBy = (value: (one: (typeof numbered)[number]) => number) => numbered.toSorted((a, b) => value(b) - value(a))[0]; // prettier-ignore
  const strongest = mostBy(({ after }) => Number(after));
  if (!strongest) return null;
  // Pieces of armor are worn together, so none replaces another, and the one that gains most says what the points bring.
  const best = strongest.isWeapon ? strongest : mostBy(({ after, before }) => Number(after) - Number(before))!; // prettier-ignore
  const old = best.isWeapon ? mostBy(({ before }) => Number(before))! : best;
  if (!isFelt(old.before, best.after)) return null;
  const than = `instead of ${old.before}${old.name === best.name ? "" : ` with the ${old.name}`}`;
  return `${best.name} ${best.after} ${best.isWeapon ? "damage" : "armor"} ${than}`;
}
/** For spells without a number that grows. Below their skill they keep only a part of the effect. */
function fullOf(followers: Row["followers"], curves: Rules["curves"]): string | null {
  const halved = followers.filter(({ scale: { curve } }) => curves[curve]?.tooLow === 0.5);
  const one = halved.find(isSure) ?? halved[0];
  return one ? `${one.name} at full strength` : null;
}

/** The next points that are worth it, and what they bring. Null when nothing within reach changes. */
export function nextOf(
  row: Row,
  changes: readonly Change[],
  now: number,
  rules: Rules,
  shareAt: ShareAt,
): string | null {
  const { stat, followers, locks, checks } = row;
  const most = rules.most.skill;
  const wanted = stat.isAttribute
    ? Array.from({ length: stat.most }, (_, at) => at + 1)
    : [
        ...checks.map(({ points }) => points),
        ...locks.flatMap(({ from, to }) => [from.skill, to.skill + 1]),
        ...followers.map(({ minimum }) => minimum),
      ].filter((points) => points < most + 10);
  const ahead = (points: readonly number[]) => points.filter((one) => one > now).toSorted((a, b) => a - b); // prettier-ignore
  // Where nothing new comes, prices and potions still get better from row to row of the table.
  for (const to of [...ahead(wanted), ...ahead(pointsOf(row, now, most))]) {
    const gains = gainsOf(row, changes, { from: now, to }, rules, shareAt);
    if (gains.length > 0) return `At ${to}: ${gains.join(", ")}`;
  }
  return null;
}
