import type { Block, Point } from "../reach/shapes.ts";

// The shape of the playable area as the map shows it, on a grid with one cell for each square metre.

/** How far the picture goes on beyond the ground that a player can walk on, in metres. */
const MARGIN = 22;
/** Gaps up to twice as wide as this close, such as those that rocks and houses leave. */
const CLOSED = 18;
/** The picture fades out over the last metres of the margin. */
const SOFT = 12;
/** The ground ends in teeth along a wall. This many metres to each side even them out. */
const EVEN = 4;

export interface Rectangle {
  readonly west: number;
  readonly south: number;
  readonly width: number;
  readonly height: number;
}

export interface Shape extends Rectangle {
  /** How visible each square metre is, from 0 to 255, row by row from the south. */
  readonly alpha: Uint8Array;
}

/**
 * The walkable ground with a margin and without the holes in it. The margin goes around walls, not through
 * them, and never into an area that ends the game or sends the player away.
 */
export function shapeOf(
  { west, south, width, height }: Rectangle,
  ground: Iterable<readonly Point[]>,
  walls: readonly Block[],
  ends: readonly Block[],
): Shape {
  const size = width * height;
  const draw = (cells: Uint8Array, outline: readonly Point[], reach: number): void =>
    fill(
      cells,
      width,
      height,
      outline.map(({ x, z }) => [x - west, z - south]),
      reach,
    );

  const start = new Uint8Array(size);
  for (const piece of ground) draw(start, piece, 0.71);
  const forbidden = new Uint8Array(size);
  for (const { outline } of ends) draw(forbidden, outline, 0);
  const stops = Uint8Array.from(forbidden);
  // Thick enough that no step passes between two cells of a slanted wall.
  for (const { outline } of walls) draw(stops, outline, 0.71);

  const near = spread(start, stops, width, height, MARGIN + CLOSED);
  closeHoles(near, width, height);
  for (let at = 0; at < size; at++) if (forbidden[at]) near[at] = 0;
  const depth = depths(near, width, height);
  const kept = new Uint8Array(size);
  // What stops the margin at once is an edge of its own, so only the ground itself lies up to it.
  for (let at = 0; at < size; at++)
    kept[at] = near[at] && (start[at] || depth[at]! > CLOSED) ? 1 : 0;
  const even = evened(kept, width, height);
  for (let at = 0; at < size; at++) if (forbidden[at]) even[at] = 0;
  const inside = depths(even, width, height);
  const alpha = new Uint8Array(size);
  for (let at = 0; at < size; at++) alpha[at] = Math.round(255 * Math.min(1, inside[at]! / SOFT));
  return { west, south, width, height, alpha };
}

/** Marks the cells whose middle lies in a convex outline or within `reach` of it. */
function fill(
  cells: Uint8Array,
  width: number,
  height: number,
  outline: readonly (readonly [number, number])[],
  reach: number,
): void {
  const xs = outline.map(([x]) => x);
  const ys = outline.map(([, y]) => y);
  const [left, right] = [Math.min(...xs) - reach, Math.max(...xs) + reach];
  const [low, high] = [Math.min(...ys) - reach, Math.max(...ys) + reach];
  // Pieces turn either way round.
  const turn = Math.sign(
    outline.reduce((sum, [x, y], at) => {
      const [nextX, nextY] = outline[(at + 1) % outline.length]!;
      return sum + x * nextY - nextX * y;
    }, 0),
  );
  for (let y = Math.max(0, Math.floor(low)); y < Math.min(height, Math.ceil(high)); y++) {
    for (let x = Math.max(0, Math.floor(left)); x < Math.min(width, Math.ceil(right)); x++) {
      const isIn = outline.every(([ax, ay], at) => {
        const [bx, by] = outline[(at + 1) % outline.length]!;
        const length = Math.hypot(bx - ax, by - ay);
        const side = (bx - ax) * (y + 0.5 - ay) - (by - ay) * (x + 0.5 - ax);
        return length === 0 || (turn * side) / length >= -reach;
      });
      if (isIn) cells[y * width + x] = 1;
    }
  }
}

/** Everything within some metres of the marked cells, along ways that no stop blocks. */
function spread(
  start: Uint8Array,
  stops: Uint8Array,
  width: number,
  height: number,
  metres: number,
): Uint8Array {
  // Ten for a step along the grid and fourteen across it.
  const limit = metres * 10;
  const costs = new Uint16Array(start.length).fill(65535);
  const open: number[][] = Array.from({ length: limit + 15 }, () => []);
  for (let at = 0; at < start.length; at++) {
    if (!start[at]) continue;
    costs[at] = 0;
    open[0]!.push(at);
  }
  for (let cost = 0; cost <= limit; cost++) {
    for (const at of open[cost]!) {
      if (costs[at] !== cost) continue;
      const [x, y] = [at % width, Math.floor(at / width)];
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if ((dx === 0 && dy === 0) || x + dx < 0 || x + dx >= width) continue;
          if (y + dy < 0 || y + dy >= height) continue;
          const to = at + dy * width + dx;
          const next = cost + (dx !== 0 && dy !== 0 ? 14 : 10);
          if (stops[to] || next > limit || next >= costs[to]!) continue;
          costs[to] = next;
          open[next]!.push(to);
        }
      }
    }
    open[cost] = [];
  }
  return Uint8Array.from(costs, (cost) => (cost === 65535 ? 0 : 1));
}

/** Fills every hole that the shape encloses on all sides. */
function closeHoles(cells: Uint8Array, width: number, height: number): void {
  const outside = new Uint8Array(cells.length);
  const open: number[] = [];
  const reach = (at: number): void => {
    if (cells[at] || outside[at]) return;
    outside[at] = 1;
    open.push(at);
  };
  for (let x = 0; x < width; x++) {
    reach(x);
    reach((height - 1) * width + x);
  }
  for (let y = 0; y < height; y++) {
    reach(y * width);
    reach(y * width + width - 1);
  }
  for (let at = open.pop(); at !== undefined; at = open.pop()) {
    const x = at % width;
    if (x > 0) reach(at - 1);
    if (x < width - 1) reach(at + 1);
    if (at >= width) reach(at - width);
    if (at < cells.length - width) reach(at + width);
  }
  for (let at = 0; at < cells.length; at++) if (!outside[at]) cells[at] = 1;
}

/** Keeps a cell when most of the cells around it are marked. */
function evened(cells: Uint8Array, width: number, height: number): Uint8Array {
  // The sum of everything to the south-west of a corner gives the sum of any square in four steps.
  const across = width + 1;
  const sums = new Uint32Array(across * (height + 1));
  for (let y = 0; y < height; y++) {
    let row = 0;
    for (let x = 0; x < width; x++) {
      row += cells[y * width + x]!;
      sums[(y + 1) * across + x + 1] = sums[y * across + x + 1]! + row;
    }
  }
  const even = new Uint8Array(cells.length);
  for (let y = 0; y < height; y++) {
    const [low, high] = [Math.max(0, y - EVEN), Math.min(height, y + EVEN + 1)];
    for (let x = 0; x < width; x++) {
      const [left, right] = [Math.max(0, x - EVEN), Math.min(width, x + EVEN + 1)];
      const marked =
        sums[high * across + right]! -
        sums[low * across + right]! -
        sums[high * across + left]! +
        sums[low * across + left]!;
      even[y * width + x] = 2 * marked > (high - low) * (right - left) ? 1 : 0;
    }
  }
  return even;
}

/** How far each marked cell is from the nearest unmarked one or from the edge of the grid, in metres. */
function depths(cells: Uint8Array, width: number, height: number): Float32Array {
  const far = width + height;
  const squares = new Float32Array(cells.length);
  // First along the columns, then the least of all columns along each row (Felzenszwalb and Huttenlocher).
  for (let x = 0; x < width; x++) {
    let steps = 0;
    for (let y = 0; y < height; y++) {
      steps = cells[y * width + x] ? steps + 1 : 0;
      squares[y * width + x] = steps;
    }
    steps = 0;
    for (let y = height - 1; y >= 0; y--) {
      const at = y * width + x;
      steps = cells[at] ? steps + 1 : 0;
      squares[at] = Math.min(squares[at]!, steps) ** 2;
    }
  }
  const row = new Float32Array(width);
  const corners = new Int32Array(width);
  const borders = new Float32Array(width + 1);
  for (let y = 0; y < height; y++) {
    const from = y * width;
    row.set(squares.subarray(from, from + width));
    let last = 0;
    corners[0] = 0;
    borders[0] = -far;
    borders[1] = far;
    for (let x = 1; x < width; x++) {
      const meeting = (): number => {
        const corner = corners[last]!;
        return (row[x]! + x * x - row[corner]! - corner * corner) / (2 * (x - corner));
      };
      let border = meeting();
      while (last > 0 && border <= borders[last]!) {
        last--;
        border = meeting();
      }
      last++;
      corners[last] = x;
      borders[last] = border;
      borders[last + 1] = far;
    }
    let part = 0;
    for (let x = 0; x < width; x++) {
      while (borders[part + 1]! < x) part++;
      const corner = corners[part]!;
      const edge = Math.min(x + 1, width - x);
      squares[from + x] = Math.min(edge, Math.sqrt((x - corner) ** 2 + row[corner]!));
    }
  }
  return squares;
}
