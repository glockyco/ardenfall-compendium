import type { Chance } from "./document.ts";

export const CERTAIN = 1 - 1e-9;

/** The scene of a random encounter that brings something. A point draws one of its scenes at a time. */
export interface Drawn {
  readonly point: string;
  readonly scene: number;
}

/** A chance to find something in one spot. */
export interface Odd {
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
