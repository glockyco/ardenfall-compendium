export interface Point {
  x: number;
  y: number;
}

/** Moves points apart until each two are `distance` from each other, and none moves without need. */
export function spread(points: readonly Point[], distance: number): Point[] {
  const moved = points.map(({ x, y }) => ({ x, y }));
  for (let round = 0; round < 200; round++) {
    let still = true;
    for (let i = 0; i < moved.length; i++) {
      for (let j = i + 1; j < moved.length; j++) {
        const [a, b] = [moved[i]!, moved[j]!];
        const apart = Math.hypot(b.x - a.x, b.y - a.y);
        if (apart >= distance - 0.01) continue;
        still = false;
        // Points in one spot leave it in different directions.
        const angle = apart > 0.01 ? Math.atan2(b.y - a.y, b.x - a.x) : (i + j) * 2.4;
        const push = (distance - apart) / 2;
        a.x -= Math.cos(angle) * push;
        a.y -= Math.sin(angle) * push;
        b.x += Math.cos(angle) * push;
        b.y += Math.sin(angle) * push;
      }
    }
    if (still) break;
  }
  return moved;
}
