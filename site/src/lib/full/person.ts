/** How far apart two spots of one place can lie, in metres. */
const WITHIN = 100;
/** How far someone moves about at one spot. */
const AROUND = 3;

type Point = Pick<Mark, "x" | "y">;
interface Mark {
  /** The one person that it stands for, by the address of their page. */
  readonly who?: string | undefined;
  readonly x: number;
  readonly y: number;
}

/** Two marks mean two places, so each person gets one in a place. The first of their marks stays. */
export function onceEach<T extends Mark>(marks: readonly T[]): T[] {
  const known = new Map<string, Mark[]>();
  return marks.filter((mark) => {
    if (mark.who === undefined) return true;
    const own = known.get(mark.who) ?? [];
    if (own.some((other) => isSamePlace(mark, other))) return false;
    known.set(mark.who, [...own, mark]);
    return true;
  });
}
const away = (one: Point, other: Point) => Math.hypot(one.x - other.x, one.y - other.y);
export const isSamePlace = (one: Point, other: Point) => away(one, other) <= WITHIN;
export const isSameSpot = (one: Point, other: Point) => away(one, other) <= AROUND;
