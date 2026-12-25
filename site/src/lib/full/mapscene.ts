import { around } from "#lib/map/area.ts";
import type { Scene } from "#lib/map/world.ts";
import type { Inside } from "./marks.ts";

/** An interior as the map draws it: each of its grounds with the pictures of its floors. */
export const sceneOf = ({ address, drawings, rows }: Inside): Scene => ({
  grounds: Object.fromEntries(
    Object.entries(drawings).flatMap(([name, drawing]) => {
      if (!drawing) return [];
      const { floors, ...area } = drawing;
      const spots = rows
        .filter(({ unconfirmed }) => name === "all" || !unconfirmed)
        .flatMap((row) => row.spots)
        .map(([x, y]) => ({ west: x, east: x, south: y, north: y }));
      const pictures = Array.from(
        { length: floors },
        (_, at) => `/map/interiors/${address}/${name}-${at}.webp`,
      );
      return [[name, { area, whole: around([area, ...spots]), pictures }]];
    }),
  ),
  names: rows.filter(({ kind }) => kind === "ways").map(({ name }) => name),
});

/** Whether nothing in an interior is certain. It would open as an empty one without its unconfirmed marks. */
export const isAllUnsure = (place: Inside | undefined) =>
  place !== undefined &&
  place.rows.every(({ kind, unconfirmed }) => kind === "ways" || unconfirmed !== undefined);
