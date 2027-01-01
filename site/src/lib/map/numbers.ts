/** The steps that a pin stands for. Several at one spot share it, such as `1, 3` or `3-12`. */
export const labelsOf = (label: string): string[] =>
  label.split(", ").flatMap((part) => {
    const [, from, to] = /^(\d+)-(\d+)$/.exec(part) ?? [];
    if (from === undefined || to === undefined) return [part];
    return Array.from({ length: Number(to) - Number(from) + 1 }, (_, at) => `${Number(from) + at}`);
  });
/** The same the other way round. Three or more in a row become one range, because a long label covers the map. */
function labelOf(labels: readonly string[]): string {
  const runs: string[][] = [];
  for (const label of labels) {
    const last = runs.at(-1);
    if (last && /^\d+$/.test(label) && Number(label) === Number(last.at(-1)) + 1) last.push(label);
    else runs.push([label]);
  }
  return runs.flatMap((run) => (run.length > 2 ? [`${run[0]}-${run.at(-1)}`] : run)).join(", ");
}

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
  const labels = new Map<T, string[]>();
  for (const pin of pins) {
    const same = all.find(
      ({ x, y, inside }) => inside === pin.inside && Math.hypot(x - pin.x, y - pin.y) < NEAR,
    );
    if (!same) {
      const own = { ...pin };
      all.push(own);
      labels.set(own, [pin.label]);
    } else {
      labels.get(same)!.push(pin.label);
      if (same.tone !== pin.tone) same.tone = undefined;
    }
  }
  for (const [pin, own] of labels) pin.label = labelOf(own);
  return all;
}
