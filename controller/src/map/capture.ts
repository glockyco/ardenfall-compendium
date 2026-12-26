import { mkdir, rename, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { isDeepStrictEqual } from "node:util";
import {
  MAP_RECORD,
  type CapturedCell,
  type MapCapture,
  readCapture,
} from "../../../pipeline/src/map/capture";
import { gameOf, type BuildIdentity } from "../../../pipeline/src/snapshot/identity";
import {
  attempt,
  gameFolder,
  openSession,
  quit,
  SHARED_COMMANDS,
  type SessionOptions,
} from "../export-orchestrator";
import { waitForGame } from "../game-session";
import { JobRunner } from "../jobs";
import { gameFootprint, type Footprint } from "../photos/memory";
import { sha256 } from "../photos/record";
import { requireNumber, requireString, requireStrings } from "../values";
import { type Cell, type MapLook, type MapPlan, nameOf } from "./plan";

export interface MapCaptureOptions extends SessionOptions {
  plan: MapPlan;
  /** The name of the folder. An existing one goes on with the cells that it lacks. */
  run: string;
  /** Megabytes of the game after which it draws no further cell. The rest needs a new start of the game. */
  stopAbove?: number;
  measure?: () => Promise<Footprint>;
}

/** Draws the cells of a map from above, in a new game that nobody plays. */
export async function captureMap(options: MapCaptureOptions) {
  const log = options.log ?? (() => undefined);
  const { client, plan } = options;
  await openSession(
    options,
    [...SHARED_COMMANDS, ["photos.enter", "job"], ["map.capture", "job"]],
    log,
  );
  const jobs = new JobRunner(client, log, options.jobStallMs);
  try {
    const build = await waitForGame(client, options);
    const game = gameOf(build);
    if (game !== plan.game)
      throw new Error(`The plan is for the game "${plan.game}", but "${game}" runs.`);
    const folder = join(resolve(options.outputBaseDir), "maps", game, options.run);
    await mkdir(folder, { recursive: true });
    let record = await openRecord(folder, build, plan.look);
    const isLeft = (cell: Cell) =>
      !record.empty.includes(nameOf(cell)) &&
      !record.cells.some(({ x, y }) => x === cell.x && y === cell.y);
    const left = plan.cells.filter(isLeft);
    let peak = 0;

    if (left.length > 0) {
      const { output } = await jobs.run("photos.enter", {});
      log({ phase: "photos.enter", status: "completed", map: output.map });
      if (output.map !== plan.look.map)
        throw new Error(`The new game starts on the map "${output.map as string}".`);
    }
    while (left.length > 0) {
      const cell = left.shift()!;
      const drawn = await draw(jobs, folder, cell, plan.look, record.look as MapLook);
      record = {
        ...record,
        cellSize: drawn.cellSize,
        // Each region has a clear weather of its own, so all cells take the one of the first.
        look: { ...plan.look, weather: drawn.weather },
        ...(drawn.picture === null
          ? { empty: [...record.empty, nameOf(cell)] }
          : { cells: [...record.cells, drawn.picture] }),
      };
      await writeRecord(folder, record);
      const footprint = await (options.measure ?? gameFootprint)();
      peak = Math.max(peak, footprint.peak);
      log({
        phase: "map.capture",
        status: "completed",
        cell: nameOf(cell),
        ...drawn.said,
        footprint: footprint.total,
      });
      if (options.stopAbove !== undefined && footprint.total > options.stopAbove) break;
    }
    return { folder, drawn: record.cells.length, empty: record.empty.length, left: left.length, peak }; // prettier-ignore
  } catch (error) {
    await attempt("map cancel", log, () => jobs.cancelActive());
    throw error;
  } finally {
    if (options.noQuit !== true) await quit(client, log);
  }
}

async function draw(jobs: JobRunner, folder: string, cell: Cell, plan: MapLook, look: MapLook) {
  const file = `${nameOf(cell)}.png`;
  const dryFile = `${nameOf(cell)}-dry.png`;
  const landmarkFile = plan.hide.some(({ landmark }) => landmark)
    ? `${nameOf(cell)}-landmarks.png`
    : null;
  const treeFile = plan.trees ? `${nameOf(cell)}-trees.png` : null;
  const { output } = await jobs.run("map.capture", {
    mapId: plan.map,
    cellX: cell.x,
    cellY: cell.y,
    pixelsPerMetre: plan.pixelsPerMetre,
    hour: plan.hour,
    weather: look.weather,
    exposure: plan.exposure,
    hide: plan.hide,
    file: gameFolder(join(folder, file)),
    dryFile: gameFolder(join(folder, dryFile)),
    landmarkFile: landmarkFile && gameFolder(join(folder, landmarkFile)),
    treeFile: treeFile && gameFolder(join(folder, treeFile)),
  });
  const ground = requireString(output.ground, "map.capture ground");
  const said = {
    ground,
    water: requireStrings(output.water, "map.capture water"),
    hidden: output.hidden,
    ms: output.milliseconds,
    memory: output.memory,
  };
  const cellSize = requireNumber(output.cellSize, "map.capture cellSize");
  const weather = requireString(output.weather, "map.capture weather");
  if (ground === "empty") return { cellSize, weather, said, picture: null };
  if (ground !== "authored" && ground !== "distant")
    throw new Error(`map.capture says that the ground of a cell is "${ground}".`);
  const picture: CapturedCell = {
    ...cell,
    ground,
    file,
    sha256: await sha256(join(folder, file)),
    dryFile,
    drySha256: await sha256(join(folder, dryFile)),
    landmarks: await other(folder, landmarkFile),
    trees: await other(folder, treeFile),
  };
  return { cellSize, weather, said, picture };
}

async function other(folder: string, file: string | null): Promise<CapturedCell["trees"]> {
  return file === null ? null : { file, sha256: await sha256(join(folder, file)) };
}

async function openRecord(
  folder: string,
  build: BuildIdentity,
  look: MapLook,
): Promise<MapCapture> {
  const found = await readCapture(folder);
  const { map, pixelsPerMetre } = look;
  if (found === null)
    return { build, map, cellSize: 0, pixelsPerMetre, look, cells: [], empty: [] };
  if (!isDeepStrictEqual(found.build, build))
    throw new Error(`${folder} holds a map of another build. Take a new folder.`);
  const before = found.look as MapLook;
  if (!isDeepStrictEqual({ ...before, weather: "" }, { ...look, weather: "" }))
    throw new Error(`${folder} holds a map with other settings. Take a new folder.`);
  return found;
}

/** Whole or not at all, because the watch over the memory can end the run at any time. */
async function writeRecord(folder: string, record: MapCapture): Promise<void> {
  const path = join(folder, MAP_RECORD);
  await writeFile(`${path}.tmp`, `${JSON.stringify(record, null, 2)}\n`);
  await rename(`${path}.tmp`, path);
}
