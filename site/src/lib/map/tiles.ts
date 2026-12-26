import type { Layer } from "@deck.gl/core";
import type { WorldMap } from "../../../../pipeline/src/map/world.ts";
import { loadPicture, picture } from "./layers.ts";
import type { Moment } from "./stage.ts";

// deck.gl's own TileLayer comes with terrain, 3D tiles and other formats. This map has a few hundred
// tiles that never change, so it asks for those in sight and keeps them.

/** How close a map of the world comes. Beyond that, its picture would be coarse. */
export const closestOf = ({ maxZoom }: WorldMap): number => maxZoom + 0.2;

/** Tiles beyond this number make room again, the longest unseen first. */
const KEPT = 120;

type Tile = [zoom: number, x: number, y: number];

/**
 * The picture of the world in tiles. `onTile` says that another one is there. While a tile is missing, the
 * closest others show in its place. Each takes its place at once, because a map that fades in piece by piece
 * distracts.
 */
export function tilesOf(map: WorldMap, url: (tile: string) => string, onTile: () => void) {
  const known = new Set(map.tiles);
  const images = new Map<string, ImageBitmap | null>();
  const isCoarsest = (tile: string) => tile.startsWith(`${map.minZoom}/`);
  /** The coarsest tiles are there before the map shows, and stay. */
  const ready = Promise.all(
    map.tiles.filter(isCoarsest).map(async (tile) => {
      try {
        images.set(tile, await loadPicture(url(tile)));
      } catch (error) {
        console.error(error);
      }
    }),
  );

  function load(tile: string) {
    if (images.has(tile)) return;
    images.set(tile, null);
    loadPicture(url(tile)).then(
      (image) => {
        images.set(tile, image);
        onTile();
      },
      (error: unknown) => {
        console.error(error);
        images.delete(tile);
      },
    );
  }

  /** The tiles of a level that the pane shows. */
  function inSight(level: number, { under, size }: Moment): Tile[] {
    const side = map.tileSize / 2 ** level;
    const [from, to] = [under({ x: 0, y: size.height }), under({ x: size.width, y: 0 })];
    const found: Tile[] = [];
    for (let x = Math.floor(from.x / side); x * side < to.x; x++)
      for (let y = Math.floor(from.y / side); y * side < to.y; y++)
        if (known.has(`${level}/${x}/${y}`)) found.push([level, x, y]);
    return found;
  }

  function draw([level, x, y]: Tile, image: ImageBitmap): Layer {
    const side = map.tileSize / 2 ** level;
    const area = { west: x * side, east: (x + 1) * side, south: y * side, north: (y + 1) * side };
    return picture(`tile ${level}/${x}/${y}`, image, area);
  }

  return {
    ready,
    layers(moment: Moment): Layer[] {
      const sharp = moment.view.zoom + Math.log2(Math.min(2, devicePixelRatio));
      const level = Math.max(map.minZoom, Math.min(map.maxZoom, Math.round(sharp)));
      const layers: Layer[] = [];
      let missing = false;
      for (const tile of inSight(level, moment)) {
        const name = tile.join("/");
        const image = images.get(name);
        if (image) {
          layers.push(draw(tile, image));
          // The last one in the list was seen last.
          images.delete(name);
          images.set(name, image);
        } else {
          missing = true;
          load(name);
        }
      }
      if (!missing) {
        for (const [name, image] of images) {
          if (images.size <= KEPT) break;
          if (image && !isCoarsest(name)) images.delete(name);
        }
        return layers;
      }
      const below: Layer[] = [];
      // After a step away, the finer tiles are the ones that the reader has just seen.
      for (let other = map.minZoom; other <= Math.min(level + 1, map.maxZoom); other++) {
        if (other === level) continue;
        for (const tile of inSight(other, moment)) {
          const image = images.get(tile.join("/"));
          if (image) below.push(draw(tile, image));
          else if (other === map.minZoom) load(tile.join("/"));
        }
      }
      return [...below, ...layers];
    },
  };
}
