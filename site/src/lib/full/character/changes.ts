import type {
  CharacterDocument,
  CharacterStat,
  Movement,
} from "../../../../../pipeline/src/publish/document.ts";
import {
  derivedAt,
  FULL,
  grownTo,
  lockChance,
  type LockLevel,
  type Mixed,
  mixedAt,
  pocketChance,
  type Scale,
  type Learned,
  type Share,
  shareOf,
  written,
} from "../../../../../pipeline/src/rules/scaling.ts";
import { askingPrice, sellingPrice } from "../../../../../pipeline/src/rules/prices.ts";
import type { Check } from "./next.ts";
import { reached, stepsOf } from "./steps.ts";
import type { Follower, StatView } from "./stats.server.ts";

/** What an attribute or a skill changes: one column of its table. */
export interface Change {
  name: string;
  /** The page of the item that it is about. */
  href?: string | undefined;
  at: (points: number) => string;
  /** Whether it is about one item. */
  isGear: boolean;
  /** Such as `Health 165 instead of 160`. Null for what needs its table. */
  tells: ((to: string, from: string) => string | null) | null;
}

const strongest = (list: readonly Follower[]) =>
  list.reduce((best, each) => (each.number! > best.number! ? each : best));

/** The items that stand for the others in the table. */
export function examplesOf(stat: CharacterStat, followers: readonly Follower[]): Follower[] {
  const own = followers.filter(({ number }) => number !== null);
  if (stat.isAttribute) {
    // One of each kind that asks for the least, because the table is about the attribute and not about the skill.
    const kinds = Map.groupBy(own, ({ scale }) => `${scale.curve} ${scale.skill}`).values();
    return [...kinds]
      .map((kind) => {
        const least = Math.min(...kind.map(({ minimum }) => minimum));
        return strongest(kind.filter(({ minimum }) => minimum === least));
      })
      .toSorted((one, other) => other.number! - one.number!)
      .slice(0, 2);
  }
  // An item with a version for several levels stands for one of them, or two columns would have the same name.
  const best: Follower[] = [];
  for (const same of Map.groupBy(own, ({ minimum }) => minimum).values()) {
    const others = same.filter(({ name }) => !best.some((each) => each.name === name));
    if (others.length > 0) best.push(strongest(others));
  }
  if (best.length <= MOST) return best;
  // Evenly from the first to the last level, so that a table with few columns still reaches the end.
  return Array.from({ length: MOST }, (_, at) => best[Math.round((at * (best.length - 1)) / (MOST - 1))]!); // prettier-ignore
}
/** More columns don't fit on a phone. */
const MOST = 3;

const ORDER = ["damage", "duration", "knockback", "strength"] as const;
/** The slates or potions that stand for the others, all with the same kind of number. */
export function grownOf(stat: CharacterStat, followers: readonly Follower[]): Follower[] {
  const own = followers.filter(({ scale: { curve }, growing }) => growing && (curve === "slate" || curve === "potion")); // prettier-ignore
  const kind = own.some(({ scale }) => scale.curve === "potion")
    ? "strength"
    : ORDER.find((each) => own.some(({ growing }) => growing!.kind === each));
  const size = ({ growing }: Follower) => growing!.growth.by.reduce((sum, each) => sum + each, 0);
  return (
    own
      .filter(({ growing }) => growing!.kind === kind && growing!.unit !== "%")
      .filter(
        ({ growing }, _, all) =>
          growing!.isRestored || !all.some((each) => each.growing!.isRestored),
      ) // prettier-ignore
      .toSorted((a, b) => size(b) - size(a) || a.name.localeCompare(b.name, "en"))
      // One strength of each stands for the others.
      .filter(({ address }, at, all) => all.findIndex((each) => each.address === address) === at)
      .slice(0, stat.isAttribute ? 2 : MOST)
  );
}

export const derivedOf = ({ id }: CharacterStat, { derived }: CharacterDocument) =>
  derived.filter((each) => each.attributes.includes(id));

/** What a slate or a potion does stands for it, such as `Ice Spike`. */
export const shortOf = (name: string) => name.replace(/^(?:Slate|Potion) of /, "");

/** What the reader would have with other points in this attribute or skill. */
export const shareAt =
  (
    { isAttribute }: CharacterStat,
    { curves }: CharacterDocument,
    learnedFor: (scale: Scale) => Learned,
  ) =>
  (scale: Scale, points: number): Share =>
    shareOf(curves[scale.curve]!, scale, {
      ...learnedFor(scale),
      ...(isAttribute ? { attribute: points } : { skill: points }),
    });

export function changesOf(
  {
    stat,
    followers,
    locks,
    ware,
    pocket,
  }: Pick<StatView, "stat" | "followers" | "locks" | "ware" | "pocket">,
  character: CharacterDocument,
  shareAt: (scale: Scale, points: number) => Share,
  valueOf: (id: string) => number,
  level: number,
): Change[] {
  const at = (id: string | null, points: number) => id === null ? 0 : id === stat.id ? points : valueOf(id); // prettier-ignore
  const examples = examplesOf(stat, followers);
  const all = [
    ...examples.map(({ name, href, number, scale, isWeapon }) => ({
      name,
      href,
      isGear: true,
      tells: instead(name, isWeapon ? " damage" : " armor"),
      at: (points: number) => reached(number!, scale, (one) => shareAt(one, points)),
    })),
    ...(examples.length > 0 ? [] : grownOf(stat, followers)).map(
      ({ name, href, scale, growing }) => {
        const { growth, unit, kind, isRestored } = growing!;
        const short = shortOf(name);
        return {
          name: short,
          href,
          isGear: true,
          // A strength has no unit that a player knows.
          tells: kind === "strength" && !isRestored ? null : instead(short, kind === "damage" || kind === "knockback" ? ` ${kind}` : ""), // prettier-ignore
          at: (points: number) =>
            `${written(grownTo(growth, shareAt(scale, points)), kind === "duration")}${unit}`,
        };
      },
    ),
    ...locks.map((level) => ({
      name: level.name,
      isGear: false,
      tells: instead(`${level.name} locks`),
      at: (points: number) => percent(chanceAt(level, character, at, points).real),
    })),
    ...(pocket
      ? [
          {
            name: pocket.name,
            href: pocket.href,
            isGear: false,
            tells: instead(`Pickpocketing ${pocket.name}`),
            at: (points: number) => {
              const { pockets } = character;
              return percent(pocketChance(pockets, pocket, at(pockets.skill, points), at(pockets.attribute, points))); // prettier-ignore
            },
          },
        ]
      : []),
    ...(ware
      ? (["Buying", "Selling"] as const).map((name) => ({
          name,
          isGear: false,
          tells: name === "Buying" ? (to: string, from: string) => `Prices ${Math.round((1 - Number(to) / Number(from)) * 100)}% lower` : null, // prettier-ignore
          at: (points: number) => {
            const { trade } = character;
            const trader = { speech: at(trade.skill, points), charisma: at(trade.attribute, points) }; // prettier-ignore
            return `${name === "Buying" ? askingPrice(trade, trader, ware.value) : sellingPrice(trade, trader, ware.value, true)}`;
          },
        }))
      : []),
    ...movementOf(stat, character).map((rule) => ({
      name: rule.name,
      isGear: false,
      // Nobody notices less.
      tells: (to: string, from: string) => (Number.parseInt(to) - Number.parseInt(from) >= 5 ? `${rule.name} ${to}` : null), // prettier-ignore
      at: (points: number) =>
        signed(
          mixedAt(rule, at(rule.skill, points), at(rule.attribute, points)) /
            atStart(rule, character) -
            1,
        ),
    })),
    ...derivedOf(stat, character).map((derived) => ({
      name: derived.name,
      isGear: false,
      tells: instead(derived.name),
      at: (points: number) => `${derivedAt(derived, level, (id) => at(id, points))}`,
    })),
  ];
  // A column that is the same in every row says nothing.
  const points = pointsOf({ stat, followers, locks, checks: [] }, stat.start, character.most.skill);
  return all.filter(({ at: cell }) => new Set(points.map(cell)).size > 1);
}
const instead = (name: string, unit = "") => (to: string, from: string) => `${name} ${to}${unit} instead of ${from}`; // prettier-ignore
const isIn = ({ skill, attribute }: Mixed, { id }: CharacterStat) =>
  id === skill || id === attribute;
const atStart = (rule: Mixed, { stats }: CharacterDocument) => {
  const startOf = (id: string) => stats.find((stat) => stat.id === id)?.start ?? 0;
  return mixedAt(rule, startOf(rule.skill), startOf(rule.attribute));
};
/** Agility makes a runner 3% faster at most, which no table needs. */
const FELT = 0.1;
export const movementOf = (stat: CharacterStat, character: CharacterDocument): Movement[] =>
  character.movement.filter((rule) => {
    const { add, perSkill, perAttribute } = rule;
    const most = stat.id === rule.skill ? perSkill * FULL.skill : perAttribute * FULL.attribute;
    return isIn(rule, stat) && most / add >= FELT;
  });
const signed = (share: number) => `${Math.round(share * 100) < 0 ? "" : "+"}${percent(share)}`;
const percent = (chance: number) => `${Math.round(chance * 100)}%`;
const chanceAt = (
  level: LockLevel,
  { locks }: CharacterDocument,
  at: (id: string | null, points: number) => number,
  points: number,
) => lockChance(locks, level, at(locks.skill, points), at(locks.attribute, points));

/** The points of the table: those of the reader, those that open something, and even steps as far as a character gets. */
export function pointsOf(
  { stat, followers, locks, checks }: Pick<StatView, "stat" | "followers" | "locks"> & { checks: readonly Pick<Check, "points">[] }, // prettier-ignore
  now: number,
  most: number,
): number[] {
  const opened = checks.map(({ points }) => points);
  const sorted = (points: readonly number[]) => [...new Set([stat.start, now, ...opened, ...points])].toSorted((a, b) => a - b); // prettier-ignore
  if (stat.isAttribute) return sorted([1, 3, 7, FULL.attribute]);
  const major = stat.startAsMajor === null ? [] : [stat.startAsMajor];
  if (locks.length > 0) {
    // Where one kind of lock begins to open and where it always does.
    const edges = locks.flatMap(({ from, to }) => [from.skill, to.skill + 1]);
    const last = Math.min(Math.max(...edges), stat.most);
    return sorted([...major, ...edges, 20])
      .filter((points) => points === now || (points >= stat.start && points <= last))
      .filter((points, at, all) => points === now || all[at + 1] !== points + 1);
  }
  const known = followers.filter(({ minimum }) => minimum > stat.start && minimum < most + 10);
  return stepsOf(known, [stat.start, now, ...major, ...opened], most);
}
