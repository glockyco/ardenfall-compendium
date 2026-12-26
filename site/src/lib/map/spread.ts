export interface Point {
  x: number;
  y: number;
}

/** Moves points apart until each two are `distance` from each other, and none moves without need. */
export function spread(points: readonly Point[], distance: number): Point[] {
  const moved = points.map(({ x, y }) => ({ x, y }));
  for (let round = 0; round < 200; round++) {
    let still = true;
    // Points in one spot leave it in different directions, so the order of the pairs has to stay the same.
    const pairs = pairsWithin(moved, distance);
    for (const [i, j] of pairs) {
      const [a, b] = [moved[i]!, moved[j]!];
      const apart = Math.hypot(b.x - a.x, b.y - a.y);
      if (apart >= distance - 0.01) continue;
      still = false;
      const angle = apart > 0.01 ? Math.atan2(b.y - a.y, b.x - a.x) : (i + j) * 2.4;
      const push = (distance - apart) / 2;
      a.x -= Math.cos(angle) * push;
      a.y -= Math.sin(angle) * push;
      b.x += Math.cos(angle) * push;
      b.y += Math.sin(angle) * push;
    }
    if (still) break;
  }
  return moved;
}

/** Each two points that can be closer than `distance`, by their places in the list and in its order. */
export function pairsWithin(points: readonly Point[], distance: number): [number, number][] {
  const squares = new Map<string, number[]>();
  const squareOf = ({ x, y }: Point) => [Math.floor(x / distance), Math.floor(y / distance)];
  const pairs: [number, number][] = [];
  for (const [at, point] of points.entries()) {
    const [column, row] = squareOf(point);
    for (let x = column! - 1; x <= column! + 1; x++)
      for (let y = row! - 1; y <= row! + 1; y++)
        for (const other of squares.get(`${x} ${y}`) ?? []) pairs.push([other, at]);
    const own = squares.get(`${column} ${row}`);
    if (own) own.push(at);
    else squares.set(`${column} ${row}`, [at]);
  }
  return pairs.sort(([a, b], [c, d]) => a - c || b - d);
}
