import type { Reach } from "../../../../pipeline/src/publish/document.ts";
import { ringOf } from "#lib/map/reach.ts";
import type { Trace } from "#lib/map/traces.ts";
import { looks } from "./acts.ts";

/** What the map draws below the mark of something that keeps to a ground, sees that far or walks a round. */
export function tracesOf(
  row: {
    readonly kind: string;
    readonly reaches?: readonly Reach[] | undefined;
    readonly round?: readonly { readonly x: number; readonly z: number }[] | undefined;
  },
  isPicked: boolean,
): Trace[] {
  const same = { tone: looks.find(({ id }) => id === row.kind)!.tone, isPicked };
  const stops = (row.round ?? []).map(({ x, z }) => [x, z] as const);
  return [
    ...(row.reaches ?? []).map((reach) => ({ ...same, points: ringOf(reach), isGround: true })),
    // A round ends where it began.
    ...(stops.length > 1 ? [{ ...same, points: [...stops, stops[0]!], isGround: false }] : []),
  ];
}
