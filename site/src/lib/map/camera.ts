import { height, width, type Area } from "./area.ts";

export interface Point {
  x: number;
  y: number;
}
export interface Size {
  width: number;
  height: number;
}
/** What the pane shows: the spot of the game in its middle, and 2 ** zoom pixels for each unit. */
export interface View extends Point {
  zoom: number;
}

export const scaleOf = (zoom: number) => 2 ** zoom;
export const middle = (area: Area): Point => ({
  x: (area.west + area.east) / 2,
  y: (area.south + area.north) / 2,
});

/** The closest zoom that shows the whole area. `margin` stays free in total, in pixels. */
export const fitting = (area: Area, size: Size, margin: Size = { width: 0, height: 0 }) =>
  Math.log2(
    Math.min(
      Math.max(1, size.width - margin.width) / width(area),
      Math.max(1, size.height - margin.height) / height(area),
    ),
  );

/** Where a spot of the game stands in the pane, in pixels from its upper left corner. */
export const toPane = (view: View, size: Size, { x, y }: Point): Point => ({
  x: size.width / 2 + (x - view.x) * scaleOf(view.zoom),
  y: size.height / 2 - (y - view.y) * scaleOf(view.zoom),
});

/** The spot of the game under a point of the pane. */
export const toGame = (view: View, size: Size, { x, y }: Point): Point => ({
  x: view.x + (x - size.width / 2) / scaleOf(view.zoom),
  y: view.y - (y - size.height / 2) / scaleOf(view.zoom),
});

/** The view with this zoom that shows `spot` at a point of the pane. */
export const holding = (spot: Point, at: Point, size: Size, zoom: number): View => ({
  x: spot.x - (at.x - size.width / 2) / scaleOf(zoom),
  y: spot.y + (at.y - size.height / 2) / scaleOf(zoom),
  zoom,
});

export interface Limits {
  /** The pane never shows more than this area, unless it is larger than the area. */
  within: Area;
  /**
   * What stays within the area: all of the pane, or only its middle. A list or a panel can cover much of the
   * pane, and then a spot at the edge of the area has to come out from under it.
   */
  hold: "pane" | "middle";
  /** The view that is always allowed, also where it shows more. */
  home: View;
  minZoom: number;
  maxZoom: number;
}

const between = (low: number, value: number, high: number) => Math.max(low, Math.min(high, value));

/** The nearest view inside the limits. */
export function limited(
  view: View,
  size: Size,
  { within, hold, home, minZoom, maxZoom }: Limits,
): View {
  const zoom = between(minZoom, view.zoom, maxZoom);
  const half = hold === "pane" ? 1 / 2 / scaleOf(zoom) : 0;
  const [w, h] = [size.width * half, size.height * half];
  const along = (value: number, low: number, high: number, rest: number) =>
    low > high ? rest : between(Math.min(low, rest), value, Math.max(high, rest));
  return {
    x: along(view.x, within.west + w, within.east - w, home.x),
    y: along(view.y, within.south + h, within.north - h, home.y),
    zoom,
  };
}
