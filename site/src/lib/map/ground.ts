// What a map lies on: the game's picture of the world, or the drawing of an interior in its place.
import type { Layer } from "@deck.gl/core";
import type { WorldMap } from "../../../../pipeline/src/map/world.ts";
import type { Area } from "./area.ts";
import { fitting, middle, scaleOf, type Point, type Size, type View } from "./camera.ts";
import { loadCave } from "./cave.ts";
import { glow } from "./glow.ts";
import { type Colour, picture } from "./layers.ts";
import type { Moment } from "./stage.ts";
import { tilesOf } from "./tiles.ts";

/** The drawing of an interior: the rectangle around it, and the address of its shapes. */
export interface Drawn {
  area: Area;
  shapes: string;
}
export interface Ground {
  area: Area;
  /** Without as many of the highest layers of an interior as `lifted` says. */
  layers: (moment: Moment, lifted: number) => Layer[];
  /** Whether the picture of the world shows ground at a spot. Undefined when nobody knows. */
  isLand?: ((spot: Point) => boolean) | undefined;
  /** Whether the levels of an interior show different ground at a spot. */
  isStack?: (spot: Point) => boolean;
  /** Whether it has levels, whose buttons lie along the lower edge of a small map. */
  hasStacks?: boolean;
}
type World = Parameters<typeof worldGround>;

/** Loads the world, or an interior, when it shows for the first time. A failed one can come at the next try. */
export function groundsOf(
  ring: Colour,
  ...world: World
): (inside: Drawn | undefined) => Promise<Ground> {
  const known = new Map<string | undefined, Promise<Ground>>();
  return (inside) => {
    const own =
      known.get(inside?.shapes) ?? (inside ? caveGround(inside, ring) : worldGround(...world));
    known.set(inside?.shapes, own);
    own.catch(() => known.delete(inside?.shapes));
    return own;
  };
}

/** `onTile` says that there is more to draw. */
async function worldGround(
  map: WorldMap,
  tileUrl: (tile: string) => string,
  shallows: string,
  onTile: () => void,
): Promise<Ground> {
  const tiles = tilesOf(map, tileUrl, onTile);
  const [light] = await Promise.all([glow(map, tileUrl, shallows), tiles.ready]);
  return {
    area: map,
    isLand: light?.isLand,
    layers: (moment) => [
      ...(light ? [picture("glow", light.image, light.area)] : []),
      ...tiles.layers(moment),
    ],
  };
}

async function caveGround({ area, shapes }: Drawn, ring: Colour): Promise<Ground> {
  const { layers, isStack, hasStacks } = await loadCave(shapes, area, ring);
  return { area, layers: (_, lifted) => layers(lifted), isStack, hasStacks };
}

/** The height of the buttons of the levels, in pixels. */
const BUTTONS = 48;

/** The buttons of a small map lie in its upper right corner. */
const CORNER = { width: 70, height: 170 };

/** The view of all of an interior on a small map, above the buttons of its levels and clear of those of the map. */
export function wholeOf(area: Area, size: Size, hasStacks = false): View {
  const below = hasStacks ? BUTTONS : 0;
  const high = size.height - below;
  const { x, y } = middle(area);
  const inRoom = (aside: number, above: number): View => {
    const room = { width: size.width - aside, height: high - above };
    const zoom = Math.min(5, fitting(area, room, { width: 40, height: 44 }));
    const scale = scaleOf(zoom);
    return { x: x + aside / 2 / scale, y: y + (above - below) / 2 / scale, zoom };
  };
  const whole = inRoom(0, 0);
  // A narrow one stands in the middle and doesn't reach the buttons.
  const isClear =
    ((area.east - area.west) * scaleOf(whole.zoom)) / 2 < size.width / 2 - CORNER.width;
  if (isClear) return whole;
  const [beside, under] = [inRoom(CORNER.width, 0), inRoom(0, CORNER.height)];
  return under.zoom > beside.zoom ? under : beside;
}
