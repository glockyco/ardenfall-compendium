import type { Chance, Condition, Source } from "./document.ts";
import { sharedConditions } from "./hints.ts";
import { LOCK_LEVELS } from "./lock-levels.ts";
import { sinceMoment } from "./since.ts";
import { listed, uncapitalized } from "./text.ts";

export const CERTAIN = 1 - 1e-9;

/** The scene of a random encounter that brings something. A point draws one of its scenes at a time. */
export interface Drawn {
  readonly point: string;
  readonly scene: number;
}

/** A chance to find something in one spot. */
interface Odd {
  readonly chance: number;
  /** Null when no draw decides whether the spot is there. */
  readonly drawn: Drawn | null;
  /** The share of `chance` that the draw decides. */
  readonly ofDraw?: number | undefined;
}

/** The chance that none of some spots holds it, which are filled whatever the others hold. */
const noneOf = (chances: readonly number[]) =>
  chances.reduce((none, chance) => none * (1 - chance), 1);

/** Of spots, such as the containers of a place. All in one scene come together, and two scenes of a point never. */
export function chanceOf(odds: readonly Odd[]): Chance {
  const chances = odds.map(({ chance }) => chance);
  const [least, most] = [Math.min(...chances), Math.max(...chances)];
  if (least >= CERTAIN) return { kind: "certain" };
  return {
    kind: "chance",
    each: { from: share(least), to: share(most) },
    any: share(1 - noneOf([...eachDraw(odds)])),
  };
}

/** One chance for each spot without a draw and one for each point that draws. */
function* eachDraw(odds: readonly Odd[]): Iterable<number> {
  const scenes = new Map<string, Map<number, { share: number; holds: number[] }>>();
  for (const { chance, drawn, ofDraw } of odds) {
    if (drawn === null) {
      yield chance;
      continue;
    }
    const share = ofDraw ?? chance;
    const point = scenes.get(drawn.point) ?? new Map<number, { share: number; holds: number[] }>();
    scenes.set(drawn.point, point);
    const scene = point.get(drawn.scene) ?? { share, holds: [] };
    point.set(drawn.scene, scene);
    scene.holds.push(chance / share);
  }
  for (const point of scenes.values())
    yield [...point.values()].reduce(
      (sum, { share, holds }) => sum + share * (1 - noneOf(holds)),
      0,
    );
}

/** Four digits are more than a player can notice, and tell a rare find from an impossible one. */
function share(chance: number): number {
  return Number(chance.toPrecision(4));
}

const isTheft = ({ conditions }: Source) => conditions.some(({ kind }) => kind === "theft");

/**
 * All containers and bodies that a player searches together with this one, because they are in one place and may hold
 * the same thing. What belongs to someone counts only where nothing else has it.
 */
export function holdersAt(source: Source, all: readonly Source[]): readonly Source[] {
  const isHolder = ({ kind, chance }: Source) =>
    (kind === "container" || kind === "body") && chance.kind !== "certain";
  const { place } = source;
  if (!isHolder(source) || place === null) return [source];
  const here = all.filter(
    (other) =>
      isHolder(other) && other.place?.name === place.name && other.place.region === place.region,
  );
  const honest = here.filter((other) => !isTheft(other));
  return honest.length > 0 ? honest : here;
}

/** The chance that at least one of them has it. Every page, list and sentence takes it from here. */
export function chanceIn(holders: readonly Pick<Source, "chance">[]): Chance {
  const all = holders.map(({ chance }) => chance).filter((chance) => chance.kind === "chance");
  if (all.length < holders.length) return { kind: "certain" };
  return {
    kind: "chance",
    each: {
      from: Math.min(...all.map(({ each }) => each.from)),
      to: Math.max(...all.map(({ each }) => each.to)),
    },
    any: share(1 - noneOf(all.map(({ any }) => any))),
  };
}

/** What only some of the holders of a place ask for, such as a lock, with how many of them do. */
export interface Part {
  readonly condition: Condition;
  readonly count: number;
}

/**
 * What the chance of several holders together depends on. Empty when those that ask for nothing give the same chance in
 * whole percent, because then a player loses nothing by leaving the others alone.
 */
export function partsOf(holders: readonly Source[]): Part[] {
  const isShared = ({ text }: Condition) =>
    holders.every(({ conditions }) => conditions.some((other) => other.text === text));
  const own = holders.map(({ conditions }) =>
    conditions.filter((one) => one.kind !== "away" && !isShared(one)),
  );
  const free = holders.filter((_, at) => own[at]!.length === 0);
  const percent = (some: readonly Source[]) => {
    const chance = chanceIn(some);
    return chance.kind === "certain" ? 100 : Math.round(chance.any * 100);
  };
  if (free.length > 0 && percent(free) === percent(holders)) return [];
  const all = holders.flatMap(({ count }, at) => own[at]!.map((condition) => ({ condition, count }))); // prettier-ignore
  return [...Map.groupBy(all, ({ condition }) => condition.text).values()].map((same) => ({
    condition: same[0]!.condition,
    count: countOf(same),
  }));
}
const countOf = (parts: readonly Part[]) => parts.reduce((sum, { count }) => sum + count, 0);

const NUMBERS = ["", "one", "two", "three", "four", "five", "six"];

/** A lock of the thing itself that a lockpick opens at any hour. Several of them share a clause. */
const isPicked = ({ condition: one }: Part) =>
  one.kind === "locked" && one.of === "itself" && one.level !== null && !one.isByHours;

/** What some of them ask for, behind a word such as `one` or `two`. */
function asksFor({ condition, count }: Part): string {
  const is = count === 1 ? "is" : "are";
  if (condition.kind === "locked") return `${is} ${uncapitalized(condition.where)}`;
  if (condition.kind === "appears" && condition.hours !== null)
    return `${is} only there from ${condition.hours}`;
  if (condition.kind === "later" || condition.kind === "quest") {
    if (condition.during !== null) return `${is} only there during the quest "${condition.during}"`;
    const since = condition.moment === null ? null : sinceMoment(condition.moment);
    return since === null
      ? `${count === 1 ? "isn't" : "aren't"} there at the start of the game`
      : `${count === 1 ? "appears" : "appear"} ${since}`;
  }
  return `${count === 1 ? "has" : "have"} a condition: ${condition.text.replace(/\.$/, "")}`;
}

/** Such as `Two of them are only there from 20:00 to 4:00, and one is locked (Hard).` Null when nothing differs. */
export function partsText(parts: readonly Part[]): string | null {
  const picked = parts.filter(isPicked);
  const levels = LOCK_LEVELS.filter((level) => picked.some(({ condition: one }) => one.kind === "locked" && one.level === level)); // prettier-ignore
  const all = [
    ...parts.filter((part) => !isPicked(part)).map((part) => ({ count: part.count, asks: asksFor(part) })), // prettier-ignore
    ...(picked.length === 0
      ? []
      : [{ count: countOf(picked), asks: `${countOf(picked) === 1 ? "is" : "are"} locked (${listed(levels, "and")})` }]), // prettier-ignore
  ];
  const clauses = all.map(
    ({ count, asks }, at) => `${NUMBERS[count] ?? count}${at === 0 ? " of them" : ""} ${asks}`,
  );
  if (clauses.length === 0) return null;
  const text = clauses.length === 2 ? clauses.join(", and ") : listed(clauses, "and");
  return `${text.charAt(0).toUpperCase()}${text.slice(1)}.`;
}

/**
 * All that a player searches together with a source, as one source. A condition of only some of them falls away, because
 * a lock of one chest doesn't hold for the others, and `partsOf` has it. How high they lie becomes a range.
 */
export function wholeOf(source: Source, all: readonly Source[]): Source {
  const holders = holdersAt(source, all);
  if (holders.length === 1) return source;
  return {
    ...source,
    spots: holders.flatMap(({ spots }) => spots),
    count: holders.reduce((sum, { count }) => sum + count, 0),
    chance: chanceIn(holders),
    conditions: sharedConditions([source, ...holders].map(({ conditions }) => conditions)).filter(
      ({ kind, text }) =>
        kind === "away" ||
        holders.every(({ conditions }) => conditions.some((other) => other.text === text)),
    ),
  };
}

/** How many of them a player can meet at once, at least and at most. */
export function meeting(
  same: readonly { readonly drawn: Drawn | null; readonly count: number; readonly most: number }[],
): { readonly least: number; readonly most: number } {
  const alone = same.filter(({ drawn }) => drawn === null);
  const points = Map.groupBy(
    same.filter(({ drawn }) => drawn !== null),
    ({ drawn }) => drawn?.point,
  );
  const scenes = [...points.values()].map((point) =>
    [...Map.groupBy(point, ({ drawn }) => drawn?.scene).values()].map((scene) => ({
      least: scene.reduce((sum, { count }) => sum + count, 0),
      most: scene.reduce((sum, { most }) => sum + most, 0),
    })),
  );
  return {
    least: Math.min(
      ...alone.map(({ count }) => count),
      ...scenes.flatMap((point) => point.map(({ least }) => least)),
    ),
    most:
      alone.reduce((sum, { most }) => sum + most, 0) +
      scenes.reduce((sum, point) => sum + Math.max(...point.map(({ most }) => most)), 0),
  };
}
