import { around } from "#lib/map/area.ts";
import type { Scene } from "#lib/map/world.ts";
import type { Inside } from "./marks.ts";

/** An interior as the map draws it. */
export const sceneOf = ({ address, area, rows }: Inside): Scene => ({
  area,
  whole: around([
    area,
    ...rows
      .flatMap(({ spots }) => spots)
      .map(([x, y]) => ({ west: x, east: x, south: y, north: y })),
  ]),
  shapes: `/map/interiors/${address}.json`,
  names: rows.filter(({ kind, isNotable }) => kind === "ways" || isNotable).map(({ name }) => name),
});
