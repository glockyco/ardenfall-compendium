// Positions are the game's own units. x grows to the east and y to the north.
export interface Area {
  west: number;
  east: number;
  south: number;
  north: number;
}

/** The ground that src/lib/assets/map.avif shows. `bun run pictures` draws the file from this. */
export const mapImage: Area = { west: -430, east: 90, south: -1220, north: -890 };

export const width = (area: Area) => area.east - area.west;
export const height = (area: Area) => area.north - area.south;
