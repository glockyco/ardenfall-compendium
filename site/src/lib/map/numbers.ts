/** The steps that a pin stands for. Several at one spot share it, such as `1, 3`. */
export const labelsOf = (label: string): string[] => label.split(", ");

interface Pin {
  label: string;
  tone?: string | undefined;
  x: number;
  y: number;
  inside?: string | undefined;
}
/** So near each other, in meters, two pins would push themselves away from where they are. */
const NEAR = 2;
/** Steps at one spot share a pin. */
export function joined<T extends Pin>(pins: readonly T[]): T[] {
  const all: T[] = [];
  for (const pin of pins) {
    const same = all.find(
      ({ x, y, inside }) => inside === pin.inside && Math.hypot(x - pin.x, y - pin.y) < NEAR,
    );
    if (!same) all.push({ ...pin });
    else {
      same.label += `, ${pin.label}`;
      if (same.tone !== pin.tone) same.tone = undefined;
    }
  }
  return all;
}
