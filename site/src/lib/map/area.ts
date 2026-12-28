// Positions are the game's own units. x grows to the east and y to the north.
export interface Area {
  west: number;
  east: number;
  south: number;
  north: number;
}

/** The ground that src/lib/assets/map.avif shows, for the menu. `bun run pictures` draws the file from this. */
export const mapImage: Area = { west: -430, east: 90, south: -1220, north: -890 };

export const width = (area: Area) => area.east - area.west;
export const height = (area: Area) => area.north - area.south;

/** The rectangle around all of these. */
export const around = (areas: readonly Area[]): Area => ({
  west: Math.min(...areas.map(({ west }) => west)),
  east: Math.max(...areas.map(({ east }) => east)),
  south: Math.min(...areas.map(({ south }) => south)),
  north: Math.max(...areas.map(({ north }) => north)),
});
/** The rectangle around some spots. */
export const aroundSpots = (spots: readonly { x: number; y: number }[]): Area =>
  around(spots.map(({ x, y }) => ({ west: x, east: x, south: y, north: y })));
