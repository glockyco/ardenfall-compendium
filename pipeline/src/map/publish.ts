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

/** Four pixels for each metre, the next power of two above the size of the game's own picture. */
const OWN_ZOOM = 2;

/**
 * Writes the map of the world, cut to the playable area, beside the documents. It shows a capture of the running
 * game, or without one the game's own smaller picture.
 */
export async function publishMap(
  loaded: LoadedSnapshot,
  evidence: Evidence,
  folder: string,
  capture: string | null,
  output: string,
): Promise<WorldMap> {
  const shape = playableShape(loaded, evidence);
  const to = join(output, "map");
  if (capture !== null) {
    const work = await mkdtemp(join(tmpdir(), "map-"));
    try {
      const { build } = loaded.snapshot;
      const { pictures, maxZoom } = await capturedPictures(capture, build, shape, work);
      return await writeWorldMap(pictures, shape, to, maxZoom);
    } finally {
      await rm(work, { recursive: true, force: true });
    }
  }
  const pictures = worldOf(loaded).pictures.map(({ imageSha256, ...edges }) => ({
    ...edges,
    file: join(folder, "images", `${imageSha256}.png`),
  }));
  return writeWorldMap(pictures, shape, to, OWN_ZOOM);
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
