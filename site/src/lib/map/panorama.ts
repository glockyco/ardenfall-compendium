// The quest area seen from the south at 45 degrees, as captured in the Demo.

import type { Side } from "./pins.ts";

/** The part of the capture that src/lib/assets/panorama-*.avif shows, in its pixels. */
export const panorama = { left: 1000, top: 480, width: 4900, height: 2480 };

/** Where a point of the game stands in the picture, in percent. `up` is its height. */
export function inPanorama({ x, y, up }: { x: number; y: number; up: number }) {
  const left = (x + 446) * 12;
  const top = (-560 - (up + y) * Math.SQRT1_2) * 12;
  return {
    left: ((left - panorama.left) / panorama.width) * 100,
    top: ((top - panorama.top) / panorama.height) * 100,
  };
}

/** The places in the picture: the pin of the guide, its height and the side with room for its name. */
export const stations: { pin: string; up: number; side: Side }[] = [
  { pin: "iago", up: 37, side: "left" },
  { pin: "yogek", up: 47, side: "left" },
  { pin: "creature", up: 46, side: "right" },
  { pin: "blossom", up: 112.5, side: "right" },
  { pin: "vent", up: 34.6, side: "left" },
  { pin: "flower", up: 40, side: "right" },
  { pin: "vine", up: 52.3, side: "left" },
  { pin: "trapdoor", up: 45, side: "above" },
];
