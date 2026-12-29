// What a mark keeps to, sees or walks along: a wash of its colour with a dotted edge, and dots along a round.
import { markSize } from "./atlas.ts";
import { colourOf, dots, dotted, paths, washes, type Colour } from "./layers.ts";
import type { Moment } from "./stage.ts";

export interface Trace {
  points: readonly (readonly [x: number, y: number])[];
  /** Whether the points run around a ground. Otherwise they are the stops of a round. */
  isGround: boolean;
  /** The custom property with its colour. */
  tone: string;
  isPicked: boolean;
}

/** Whether it reaches out from under its own mark. Otherwise it would say nothing. */
export const isWide = ({ points }: Trace, { scale }: Pick<Moment, "scale">): boolean => {
  const xs = points.map(([x]) => x);
  return (Math.max(...xs) - Math.min(...xs)) * scale > 1.6 * markSize;
};

/** The layers of these, which belong right above the ground. The last one lies on top. */
export function layersOf(container: HTMLElement, traces: readonly Trace[], moment: Moment) {
  const { scale } = moment;
  const shown = traces.filter((trace) => isWide(trace, moment));
  const lines = shown.map(({ points }) => points.map(([x, y]): [number, number] => [x, y]));
  const tones = shown.map(({ tone, isPicked }) => colourOf(container, isPicked ? "--beam" : tone));
  const edge: Colour = colourOf(container, "--ground-deep");
  return [
    washes(
      "washes",
      shown.flatMap(({ isGround, isPicked }, at) => {
        const [red, green, blue] = tones[at]!;
        const fill: Colour = [red, green, blue, isPicked ? 60 : 34];
        return isGround ? [{ ring: lines[at]!, fill }] : [];
      }),
    ),
    paths("casing", lines, edge, 6),
    dots(
      "traces",
      lines.flatMap((line, at) => dotted(line, tones[at]!, scale)),
    ),
  ];
}
