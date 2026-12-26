/** How far apart two spots of one place can lie, in metres. */
const WITHIN = 100;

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
export const isSamePlace = (one: Mark, other: Mark) =>
  Math.hypot(one.x - other.x, one.y - other.y) <= WITHIN;
