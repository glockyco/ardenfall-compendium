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
  type Scale,
  type Learned,
  type Share,
  shareOf,
  written,
} from "../../../../../pipeline/src/rules/scaling.ts";
import { reached } from "./steps.ts";
import type { Follower, StatView } from "./stats.server.ts";

/** What an attribute or a skill changes: one column of its table. */
export interface Change {
  name: string;
  at: (points: number) => string;
  /** Whether it is about one item. */
  isGear: boolean;
  /** What comes after "At 6, ", such as "you have 165 Health". Null for what needs its table. */
  says: ((value: string) => string) | null;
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
  const best = [...Map.groupBy(own, ({ minimum }) => minimum).values()].map(strongest);
  if (best.length <= MOST) return best;
  // Evenly from the first to the last level, so that a table with few columns still reaches the end.
  return Array.from({ length: MOST }, (_, at) => best[Math.round((at * (best.length - 1)) / (MOST - 1))]!); // prettier-ignore
}
/** More columns don't fit on a phone. */
const MOST = 3;

const ORDER = ["damage", "duration", "strength"] as const;
/** The slates or potions that stand for the others, all with the same kind of number. */
export function grownOf(stat: CharacterStat, followers: readonly Follower[]): Follower[] {
  const own = followers.filter(({ scale: { curve }, growing }) => growing && (curve === "slate" || curve === "potion")); // prettier-ignore
  const kind = own.some(({ scale }) => scale.curve === "potion")
    ? "strength"
    : ORDER.find((each) => own.some(({ growing }) => growing!.kind === each));
  const size = ({ growing }: Follower) => growing!.growth.by.reduce((sum, each) => sum + each, 0);
  return own
    .filter(({ growing }) => growing!.kind === kind && growing!.unit !== "%")
    .filter(
      ({ growing }, _, all) => growing!.isRestored || !all.some((each) => each.growing!.isRestored),
    ) // prettier-ignore
    .toSorted((a, b) => size(b) - size(a) || a.name.localeCompare(b.name, "en"))
    .slice(0, stat.isAttribute ? 2 : MOST);
}

export const derivedOf = ({ id }: CharacterStat, { derived }: CharacterDocument) =>
  derived.filter((each) => each.attributes.includes(id));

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
  { stat, followers, locks }: Pick<StatView, "stat" | "followers" | "locks">,
  character: CharacterDocument,
  shareAt: (scale: Scale, points: number) => Share,
  valueOf: (id: string) => number,
): Change[] {
  const at = (id: string | null, points: number) => id === null ? 0 : id === stat.id ? points : valueOf(id); // prettier-ignore
  const examples = examplesOf(stat, followers);
  const all = [
    ...examples.map(({ name, number, scale, isWeapon }) => ({
      name,
      isGear: true,
      says: (value: string) =>
        isWeapon
          ? `you do ${value} damage with the ${name}`
          : `you get ${value} armor from the ${name}`,
      at: (points: number) => reached(number!, scale, (one) => shareAt(one, points)),
    })),
    ...(examples.length > 0 ? [] : grownOf(stat, followers)).map(({ name, scale, growing }) => {
      const { growth, unit, kind } = growing!;
      const short = name.replace(/^(?:Slate|Potion) of /, "");
      return {
        name: short,
        isGear: true,
        says:
          kind === "damage"
            ? (value: string) => `you do ${value} damage with ${name}`
            : kind === "duration"
              ? (value: string) => `${name} lasts ${value.replace(" s", " seconds")}`
              : null,
        at: (points: number) =>
          `${written(grownTo(growth, shareAt(scale, points)), kind === "duration")}${unit}`,
      };
    }),
    ...locks.map((level) => ({
      name: level.name,
      isGear: false,
      says: (value: string) => `you have a ${value} chance to pick ${level.name} locks`,
      at: (points: number) => percent(chanceAt(level, character, at, points).real),
    })),
    ...(isIn(character.trade, stat)
      ? (["Buying", "Selling"] as const).map((name) => ({
          name,
          isGear: false,
          says: null,
          at: (points: number) => {
            const { trade } = character;
            const rate = mixedAt(trade, at(trade.skill, points), at(trade.attribute, points));
            const price = name === "Buying" ? trade.asks / rate : trade.pays * rate;
            return `${Math.round(price * WORTH)}`;
          },
        }))
      : []),
    ...movementOf(stat, character).map((rule) => ({
      name: rule.name,
      isGear: false,
      says: null,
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
      says: (value: string) =>
        derived.name === "Carry weight"
          ? `you can carry ${value}`
          : `you have ${value} ${derived.name}`,
      at: (points: number) => `${derivedAt(derived, 1, (id) => at(id, points))}`,
    })),
  ];
  // A column that is the same in every row says nothing.
  const points = pointsOf({ stat, followers, locks }, stat.start);
  return all.filter(({ at: cell }) => new Set(points.map(cell)).size > 1);
}
/** The value of the item whose prices the table shows. */
export const WORTH = 100;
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
export const hasPrices = (stat: CharacterStat, { trade }: CharacterDocument) => isIn(trade, stat);
const signed = (share: number) => `${Math.round(share * 100) < 0 ? "" : "+"}${percent(share)}`;
const percent = (chance: number) => `${Math.round(chance * 100)}%`;
const chanceAt = (
  level: LockLevel,
  { locks }: CharacterDocument,
  at: (id: string | null, points: number) => number,
  points: number,
) => lockChance(locks, level, at(locks.skill, points), at(locks.attribute, points));

/** The points of the table: those of the reader, those that something asks for, and even steps to the end. */
export function pointsOf(
  { stat, followers, locks }: Pick<StatView, "stat" | "followers" | "locks">,
  now: number,
): number[] {
  const fixed = [stat.start, now, ...followers.flatMap(({ minimum }) => (!stat.isAttribute && minimum > stat.start ? minimum : []))]; // prettier-ignore
  if (locks.length > 0 && !stat.isAttribute) {
    // Where one kind of lock begins to open and where it always does.
    const edges = locks.flatMap(({ from, to }) => [from.skill, to.skill + 1]);
    const last = Math.min(Math.max(...edges), stat.most);
    return [...new Set([stat.start, now, ...edges, 20])]
      .filter((points) => points === now || (points >= stat.start && points <= last))
      .toSorted((a, b) => a - b)
      .filter((points, at, all) => points === now || all[at + 1] !== points + 1);
  }
  if (stat.isAttribute) return [...new Set([1, 3, 7, FULL.attribute, ...fixed])].toSorted((a, b) => a - b); // prettier-ignore
  const even = [25, 50, 75, FULL.skill].filter((step) => fixed.every((one) => Math.abs(one - step) > 5)); // prettier-ignore
  return [...new Set([...fixed, ...even])].toSorted((a, b) => a - b);
}
