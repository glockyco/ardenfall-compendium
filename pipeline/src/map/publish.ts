import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { zonesOf } from "../reach/areas.ts";
import type { Evidence } from "../reach/evidence.ts";
import { boxBlock } from "../reach/shapes.ts";
import type { LoadedSnapshot } from "../snapshot/load.ts";
import type { Spot } from "../publish/document.ts";
import { type MapCapture, capturedPictures, readCapture } from "./capture.ts";
import { shapeOf, type Shape } from "./playable.ts";
import { type WorldMap, writeWorldMap } from "./world.ts";

/** So far around a mark without a certain way, the map shows the ground that it stands on. In metres. */
const AROUND = 45;

/**
 * Writes the map of the world, cut to the playable area, beside the documents. It shows a capture of the running game.
 * Beside it lie people and quests to which no certain way leads. The map shows their ground too, because it would
 * otherwise put them into the sea.
 */
export async function publishMap(
  loaded: LoadedSnapshot,
  evidence: Evidence,
  /** The spots of the documents that are unconfirmed. */
  doubted: readonly Spot[],
  capture: string,
  output: string,
): Promise<WorldMap> {
  const work = await mkdtemp(join(tmpdir(), "map-"));
  try {
    const proven = playableShape(loaded, evidence, []);
    const outside = doubted.filter((spot) => spot.map === "world" && !isOn(proven, spot) && isBeside(proven, spot)); // prettier-ignore
    const shape =
      outside.length === 0
        ? proven
        : withinCapture(playableShape(loaded, evidence, outside), proven, await readCapture(capture)); // prettier-ignore
    const { pictures, maxZoom } = await capturedPictures(
      capture,
      loaded.snapshot.build,
      shape,
      work,
    );
    return await writeWorldMap(pictures, shape, join(output, "map"), maxZoom);
  } finally {
    await rm(work, { recursive: true, force: true });
  }
}

/** The cell of a spot, or -1 beside the shape. */
function at({ west, south, width }: Shape, x: number, z: number): number {
  const column = Math.floor(x) - west;
  return column < 0 || column >= width ? -1 : (Math.floor(z) - south) * width + column;
}
const isOn = (shape: Shape, { x, z }: Pick<Spot, "x" | "z">): boolean =>
  (shape.alpha[at(shape, x, z)] ?? 0) > 0;

/** Whether the certain ground is close to a spot. Land of its own would promise a way there, so it stays off the map. */
function isBeside(shape: Shape, { x, z }: Spot): boolean {
  for (let east = -AROUND; east <= AROUND; east += 3)
    for (let north = -AROUND; north <= AROUND; north += 3)
      if (Math.hypot(east, north) <= AROUND && isOn(shape, { x: x + east, z: z + north }))
        return true;
  return false;
}

/** The picture fades out over the last metres before the end of a capture. */
const SOFT = 12;

/** Nobody took a picture of the far end of the world, so ground there stays off the map unless it is proven. */
function withinCapture(shape: Shape, proven: Shape, capture: MapCapture | null): Shape {
  if (capture === null) return shape;
  const { cells, empty, cellSize } = capture;
  const drawn = new Set([...cells.map(({ x, y }) => `${x}.${y}`), ...empty]);
  const alpha = shape.alpha.map((visible, index) => {
    if (visible === 0 || proven.alpha[index]! > 0) return visible;
    const [x, z] = [
      shape.west + (index % shape.width),
      shape.south + Math.floor(index / shape.width),
    ];
    const [column, row] = [Math.floor(x / cellSize), Math.floor(z / cellSize)];
    if (!drawn.has(`${column}.${row}`)) return 0;
    const [right, up] = [x - column * cellSize, z - row * cellSize];
    const ends = [
      [column - 1, row, right],
      [column + 1, row, cellSize - 1 - right],
      [column, row - 1, up],
      [column, row + 1, cellSize - 1 - up],
    ] as const;
    const left = ends.flatMap(([a, b, far]) => (drawn.has(`${a}.${b}`) ? [] : [far]));
    return Math.round(visible * Math.min(1, ...left.map((far) => far / SOFT)));
  });
  return { ...shape, alpha };
}

/** The certain ground of a player, and the ground around some more spots. */
function playableShape(loaded: LoadedSnapshot, evidence: Evidence, more: readonly Spot[]): Shape {
  const map = worldOf(loaded);
  const { checks, chain, area } = evidence;
  const zones = zonesOf(loaded, checks, chain.presences, (door) => chain.lockOf(door)).get(map.id);
  return shapeOf(
    {
      west: map.gridOffsetX * map.cellSize,
      south: map.gridOffsetY * map.cellSize,
      width: map.gridWidth * map.cellSize,
      height: map.gridHeight * map.cellSize,
    },
    [...area.groundOf(map.id), ...area.groundNear(map.id, more, AROUND)],
    loaded.snapshot.barriers.flatMap((barrier) =>
      barrier.position.map.id === map.id &&
      barrier.presentAtStart &&
      chain.presences.of("barrier", barrier).isLasting
        ? [boxBlock(barrier.position, barrier)]
        : [],
    ),
    (zones ?? []).flatMap(({ inside, block }) => (inside === null ? [] : [block])),
  );
}

function worldOf({ snapshot }: LoadedSnapshot) {
  const map = snapshot.maps.find(({ doorName }) => doorName !== null);
  if (map === undefined) throw new Error("The export has no map of the world.");
  return map;
}
