import { mkdir } from "node:fs/promises";
import { isDeepStrictEqual } from "node:util";
import { join, resolve } from "node:path";
import { publicRefusal, type BuildIdentity } from "../../../pipeline/src/snapshot/identity";
import { ControlCommandError } from "../control-types";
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
import { requireNumber, requireString } from "../values";
import { measureLight, problems, type Taken } from "./judge";
import { gameFootprint, type Footprint } from "./memory";
import { readRecord, sha256, writeRecord, type PhotoRecord, type Picture } from "./record";
import { drawSheets } from "./sheet";
import type { Game, Shot } from "./shot-list";

export interface PhotoOptions extends SessionOptions {
  /** The game that the list is for. */
  game: Game;
  shots: readonly Shot[];
  /** The name of the folder. An existing one goes on with the pictures that it lacks. */
  run: string;
  /**
   * Megabytes of the game after which it takes no further picture, because it keeps some memory of each. The
   * rest needs a new start of the game.
   */
  stopAbove?: number;
  measure?: () => Promise<Footprint>;
}

export interface PhotoRun {
  folder: string;
  good: number;
  withProblems: number;
  failed: number;
  /** The pictures that need a new start of the game. */
  left: number;
  /** The most megabytes that the game needed. */
  peak: number;
  sheets: string[];
}

/** The game that a build belongs to. It decides the folder, so a wrong list can't mix the two. */
export function gameOf(build: BuildIdentity): Game {
  return publicRefusal(build) === null ? "demo" : "main";
}

/** Takes the shots in a new game and judges each picture. A shot that fails doesn't stop the others. */
export async function takePhotos(options: PhotoOptions): Promise<PhotoRun> {
  const log = options.log ?? (() => undefined);
  const { client, shots } = options;
  await openSession(
    options,
    [...SHARED_COMMANDS, ["photos.enter", "job"], ["photos.take", "job"]],
    log,
  );
  const jobs = new JobRunner(client, log, options.jobStallMs);
  try {
    const build = await waitForGame(client, "menu", options);
    const game = gameOf(build);
    if (game !== options.game)
      throw new Error(`The list is for the game "${options.game}", but "${game}" runs.`);
    log({ phase: "menu", status: "ready", game });
    let peak = 0;
    const measure = async (after: string) => {
      const footprint = await (options.measure ?? gameFootprint)();
      peak = Math.max(peak, footprint.peak);
      log({ phase: "memory", status: "measured", after, ...footprint });
      return footprint.total;
    };

    const folder = join(resolve(options.outputBaseDir), "photos", game, options.run);
    await mkdir(folder, { recursive: true });
    const record = await openRecord(folder, game, build);
    const failedBefore = (shot: Shot) =>
      record.pictures.some((entry) => "failure" in entry && isDeepStrictEqual(entry.shot, shot));
    // One that failed before comes last, or it could use up each new start of the game.
    const left = shots
      .filter((shot) => !isDone(record, shot))
      .toSorted((one, other) => Number(failedBefore(one)) - Number(failedBefore(other)));
    await measure("menu");
    let current = "";
    let moved = false;

    if (left.length > 0) {
      const { output } = await jobs.run("photos.enter", {});
      log({ phase: "photos.enter", status: "completed", ...output });
      await measure("world");
      const start = requireString(output.map, "photos.enter map");
      // The game draws wrong light after it has come back from another map, so each start leaves its first map
      // once at most.
      left.sort((one, other) => Number(one.map !== start) - Number(other.map !== start));
      current = start;
    }
    while (left.length > 0) {
      if (left[0]!.map !== current && moved) break;
      moved ||= left[0]!.map !== current;
      current = left[0]!.map;
      const shot = left.shift()!;
      const taken = await take(jobs, folder, shot);
      const footprint = await measure(shot.name);
      const entry = "failure" in taken ? taken : { ...taken, footprint };
      record.pictures = [...record.pictures.filter((old) => old.shot.name !== shot.name), entry];
      await writeRecord(folder, record);
      log({
        phase: "photos.take",
        name: shot.name,
        ...("failure" in entry
          ? { status: "failed", error: entry.failure }
          : {
              status: "completed",
              problems: entry.problems,
              ms: entry.taken.milliseconds,
              memory: entry.taken.memory,
            }),
      });
      if (options.stopAbove !== undefined && footprint > options.stopAbove) break;
    }

    const entries = shots.flatMap((shot) =>
      record.pictures.filter((entry) => entry.shot.name === shot.name),
    );
    const pictures = entries.flatMap((entry) => ("failure" in entry ? [] : [entry]));
    const good = pictures.filter((picture) => picture.problems.length === 0).length;
    return {
      folder,
      good,
      withProblems: pictures.length - good,
      failed: entries.length - pictures.length,
      left: left.filter((shot) => !failedBefore(shot)).length,
      peak,
      sheets: await drawSheets(
        folder,
        pictures.map(({ shot, file, problems }) => ({ name: shot.name, file, problems })),
      ),
    };
  } catch (error) {
    await attempt("photos cancel", log, () => jobs.cancelActive());
    throw error;
  } finally {
    if (options.noQuit !== true) await quit(client, log);
  }
}

async function take(
  jobs: JobRunner,
  folder: string,
  shot: Shot,
): Promise<{ shot: Shot } & (Omit<Picture, "footprint"> | { failure: string })> {
  const file = `${shot.name}.png`;
  // The game knows neither the name nor what the judging needs.
  const { name: _name, dark: _dark, ...wanted } = shot;
  let taken: Taken;
  try {
    const { output } = await jobs.run("photos.take", {
      shot: { ...wanted, file: gameFolder(join(folder, file)) },
    });
    requireNumber(output.visible, "photos.take visible");
    taken = output as unknown as Taken;
  } catch (error) {
    // The game answered and refused this shot. Anything else means that it no longer answers.
    if (!(error instanceof ControlCommandError)) throw error;
    return { shot, failure: error.message };
  }
  const path = join(folder, file);
  const light = await measureLight(path);
  return {
    shot,
    file,
    sha256: await sha256(path),
    taken,
    light,
    problems: problems(shot, taken, light),
  };
}

async function openRecord(folder: string, game: Game, build: BuildIdentity): Promise<PhotoRecord> {
  const found = await readRecord(folder);
  if (found === null) return { game, build, pictures: [] };
  if (!isDeepStrictEqual(found.build, build))
    throw new Error(`${folder} holds pictures of another build. Take a new folder.`);
  return found;
}

function isDone(record: PhotoRecord, shot: Shot): boolean {
  return record.pictures.some(
    (entry) => !("failure" in entry) && isDeepStrictEqual(entry.shot, shot),
  );
}
