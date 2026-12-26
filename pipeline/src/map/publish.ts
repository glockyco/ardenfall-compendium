import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { zonesOf } from "../reach/areas.ts";
import type { Evidence } from "../reach/evidence.ts";
import { boxBlock } from "../reach/shapes.ts";
import type { LoadedSnapshot } from "../snapshot/load.ts";
import { capturedPictures } from "./capture.ts";
import { shapeOf, type Shape } from "./playable.ts";
import { type WorldMap, writeWorldMap } from "./world.ts";

/** Writes the map of the world, cut to the playable area, beside the documents. It shows a capture of the running game. */
export async function publishMap(
  loaded: LoadedSnapshot,
  evidence: Evidence,
  capture: string,
  output: string,
): Promise<WorldMap> {
  const work = await mkdtemp(join(tmpdir(), "map-"));
  try {
    const shape = playableShape(loaded, evidence);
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

/** What the map shows of the world. It is the same on both sites, because it holds only proven ground. */
function playableShape(loaded: LoadedSnapshot, evidence: Evidence): Shape {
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
    area.groundOf(map.id),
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
