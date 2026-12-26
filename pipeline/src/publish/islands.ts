import type { FloatingIsland } from "../../../contract/generated/snapshot.ts";

interface Point {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

/** An island in the sky, as the boxes around its rocks. */
export interface Island {
  readonly centre: { readonly x: number; readonly z: number };
  readonly rocks: readonly FloatingIsland[];
}

/** Rocks this close to each other are one island. In metres. */
const CLOSE = 5;

const AXES = ["x", "y", "z"] as const;

const isClose = (a: FloatingIsland, b: FloatingIsland): boolean =>
  AXES.every(
    (axis) =>
      Math.abs(a.position[axis] - b.position[axis]) <= (a.size[axis] + b.size[axis]) / 2 + CLOSE,
  );

/** The islands that some rocks make up. */
export function islandsOf(rocks: readonly FloatingIsland[]): Island[] {
  const islands: FloatingIsland[][] = [];
  for (const rock of rocks) {
    const near = islands.filter((island) => island.some((other) => isClose(rock, other)));
    for (const island of near) islands.splice(islands.indexOf(island), 1);
    islands.push([...near.flat(), rock]);
  }
  return islands.map((own) => {
    const middle = (axis: "x" | "z") => {
      const ends = own.flatMap(({ position, size }) => [
        position[axis] - size[axis] / 2,
        position[axis] + size[axis] / 2,
      ]);
      return (Math.min(...ends) + Math.max(...ends)) / 2;
    };
    return { centre: { x: middle("x"), z: middle("z") }, rocks: own };
  });
}

/**
 * The island that a point is on, also in something that stands there. Small rocks can hang below an island, so the
 * highest rock under the point decides.
 */
export function islandAt(islands: readonly Island[], { x, y, z }: Point): Island | undefined {
  const under = islands.flatMap((island) =>
    island.rocks
      .filter(
        ({ position, size }) =>
          Math.abs(x - position.x) <= size.x / 2 &&
          Math.abs(z - position.z) <= size.z / 2 &&
          y >= position.y - size.y / 2,
      )
      .map(({ position }) => ({ island, height: position.y })),
  );
  return under.sort((a, b) => b.height - a.height)[0]?.island;
}
