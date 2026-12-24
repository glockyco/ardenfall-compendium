// What the maps draw on their canvas.
import type { Layer } from "@deck.gl/core";
import { BitmapLayer, IconLayer, PathLayer, ScatterplotLayer } from "@deck.gl/layers";
import type { Area } from "./area.ts";
import type { Point } from "./camera.ts";

export type Colour = [red: number, green: number, blue: number, alpha: number];
type Spot = [x: number, y: number];

/** Reads a colour such as `--ink` from app.css. */
export function colourOf(element: HTMLElement, name: string): Colour {
  const value = getComputedStyle(element).getPropertyValue(name).trim();
  const [, red, green, blue] = /^#(..)(..)(..)$/.exec(value) ?? [];
  if (!red || !green || !blue) throw new Error(`${name} is "${value}", not a colour like #18070a`);
  return [parseInt(red, 16), parseInt(green, 16), parseInt(blue, 16), 255];
}

/**
 * Loads a picture and decodes it beside the page, so that a scroll doesn't wait for it. The layers multiply its
 * colours with their alpha, so it must not come multiplied already. Otherwise half-transparent edges are darker
 * than in an `img`.
 */
export async function loadPicture(source: string): Promise<ImageBitmap> {
  const answer = await fetch(source);
  if (!answer.ok) throw new Error(`${source} answers with ${answer.status}`);
  return createImageBitmap(await answer.blob(), { premultiplyAlpha: "none" });
}

const edges = ({ west, south, east, north }: Area): [number, number, number, number] => [
  west,
  south,
  east,
  north,
];

export const picture = (
  id: string,
  image: ImageBitmap | HTMLCanvasElement,
  area: Area,
  opacity = 1,
) => new BitmapLayer({ id, image: image as ImageBitmap, bounds: edges(area), opacity });

export const paths = (
  id: string,
  data: Spot[][],
  colour: Colour | ((path: Spot[], at: { index: number }) => Colour),
  width: number,
) =>
  new PathLayer<Spot[]>({
    id,
    data,
    getPath: (path) => path,
    getColor: colour,
    getWidth: width,
    widthUnits: "pixels",
    capRounded: true,
    jointRounded: true,
    updateTriggers: { getColor: colour, getWidth: width },
  });

export interface Dot extends Point {
  radius: number;
  fill: Colour;
}
/** Round marks. `edge` is the colour of an outline of 2 pixels. */
export const dots = (id: string, data: Dot[], edge?: Colour) =>
  new ScatterplotLayer<Dot>({
    id,
    data,
    radiusUnits: "pixels",
    lineWidthUnits: "pixels",
    getPosition: ({ x, y }) => [x, y],
    getRadius: ({ radius }) => radius,
    getFillColor: ({ fill }) => fill,
    stroked: edge !== undefined,
    getLineColor: edge ?? [0, 0, 0, 0],
    getLineWidth: 2,
  });

/** Dots along a way, 8 pixels apart at every zoom. */
export function dotted(way: readonly Spot[], fill: Colour, scale: number): Dot[] {
  const [apart, found] = [8 / scale, [] as Dot[]];
  let next = 0;
  for (const [index, [x, y]] of way.entries()) {
    const to = way[index + 1];
    if (!to) break;
    const length = Math.hypot(to[0] - x, to[1] - y);
    for (; next <= length; next += apart) {
      const share = next / length;
      found.push({ x: x + (to[0] - x) * share, y: y + (to[1] - y) * share, radius: 1.75, fill });
    }
    next -= length;
  }
  return found;
}

/**
 * The light on the place that the reader reads about. Around it the map lies in the dark, as far as
 * `reach`, in pixels.
 */
export function light(spot: Point, reach: number, scale: number, strength: number): Layer {
  const half = reach / scale;
  return new BitmapLayer({
    id: "light",
    image: darkness(reach),
    bounds: [spot.x - half, spot.y - half, spot.x + half, spot.y + half],
    opacity: strength,
    visible: strength > 0,
  });
}

let drawn: { reach: number; image: HTMLCanvasElement } | undefined;
function darkness(reach: number) {
  if (drawn?.reach === reach) return drawn.image;
  const side = 1024;
  const image = document.createElement("canvas");
  image.width = image.height = side;
  const pen = image.getContext("2d")!;
  const [centre, unit] = [side / 2, side / 2 / reach];
  const glow = pen.createRadialGradient(centre, centre, 72 * unit, centre, centre, 208 * unit);
  glow.addColorStop(0, "rgb(24 7 10 / 0%)");
  glow.addColorStop(1, "rgb(24 7 10 / 58%)");
  pen.fillStyle = glow;
  pen.fillRect(0, 0, side, side);
  drawn = { reach, image };
  return image;
}

/** Small pictures that share one large one. */
export interface Atlas {
  image: HTMLCanvasElement;
  /** Pixels of the large picture for each pixel of the page. */
  sharpness: number;
  parts: Record<string, { x: number; y: number; width: number; height: number }>;
}
export interface Sign extends Point {
  /** The part of the atlas. */
  part: string;
  /** How far its middle lies from the spot, in pixels. */
  shift?: [right: number, down: number];
  /** From 0 to 1. */
  alpha?: number;
  /** Its size compared with the others. */
  scale?: number;
}
/** Signs that keep their size at every zoom. The last one lies on top. */
export const signs = (
  id: string,
  data: readonly Sign[],
  { image, sharpness, parts }: Atlas,
  opacity = 1,
) =>
  new IconLayer<Sign>({
    id,
    data,
    // deck.gl makes the texture itself, but its types name only a finished one.
    iconAtlas: image as unknown as string,
    iconMapping: parts,
    getIcon: ({ part }) => part,
    getPosition: ({ x, y }) => [x, y],
    getPixelOffset: ({ shift }) => shift ?? [0, 0],
    getSize: ({ part, scale }) => (parts[part]!.height / sharpness) * (scale ?? 1),
    getColor: ({ alpha }) => [0, 0, 0, 255 * (alpha ?? 1)],
    sizeUnits: "pixels",
    opacity,
  });
