import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { gameOf, type BuildIdentity, type Game } from "../../../pipeline/src/snapshot/identity";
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
import { requireString } from "../values";
import { cutOut, turned, writeCutout, type Measured } from "./matte";
import { gameFootprint, type Footprint } from "./memory";
import {
  fileOf,
  modelProblems,
  SETUP,
  turnOf,
  type Rendered,
  type Setup,
  type Subject,
} from "./models";
import { sha256 } from "./record";
import { drawSheets } from "./sheet";

/** The picture of one subject, or the reason why there is none. */
export type ModelEntry = { subject: Subject } & (ModelPicture | { failure: string });

export interface ModelPicture extends Rendered {
  /** Below the folder of the run. Subjects that consist of the same model share one file. */
  file: string;
  sha256: string;
  width: number;
  height: number;
  measured: Measured;
  problems: string[];
}

/** Which build the models come from and how they were drawn. It lies beside the pictures. */
export interface ModelRecord {
  game: Game;
  build: BuildIdentity;
  setup: Setup;
  models: ModelEntry[];
}

export const MODELS = "models.json";

export interface RenderOptions extends SessionOptions {
  /** The game that the list is for. */
  game: Game;
  subjects: readonly Subject[];
  /** The name of the folder. An existing one goes on with what it lacks. */
  run: string;
  setup?: Setup;
  /** Ends the run once the game needs more megabytes than this. The rest needs a new start of the game. */
  stopAbove?: number;
  measure?: () => Promise<Footprint>;
}

/** Draws each subject alone in the main menu, cuts it out and judges it. */
export async function renderModels(options: RenderOptions) {
  const log = options.log ?? (() => undefined);
  const { client, subjects } = options;
  const setup = options.setup ?? SETUP;
  await openSession(options, [...SHARED_COMMANDS, ["photos.render", "job"]], log);
  const jobs = new JobRunner(client, log, options.jobStallMs);
  try {
    const build = await waitForGame(client, "menu", options);
    const game = gameOf(build);
    if (game !== options.game)
      throw new Error(`The list is for the game "${options.game}", but "${game}" runs.`);
    const folder = join(resolve(options.outputBaseDir), "models", game, options.run);
    await mkdir(folder, { recursive: true });
    const record = await openRecord(folder, { game, build, setup, models: [] });

    let peak = 0;
    for (const subject of subjects) {
      if (isDone(record, subject)) continue;
      const entry = await render(jobs, folder, subject, setup, record);
      // An entry keeps its place, because the first look of a page stands for the page.
      const at = record.models.findIndex((old) => isSame(old.subject, subject));
      if (at === -1) record.models.push(entry);
      else record.models[at] = entry;
      await writeRecord(folder, record);
      const footprint = await (options.measure ?? gameFootprint)();
      peak = Math.max(peak, footprint.peak);
      log({
        phase: "photos.render",
        name: subject.name,
        id: subject.id,
        footprint: footprint.total,
        ...("failure" in entry
          ? { status: "failed", error: entry.failure }
          : { status: "completed", problems: entry.problems, clip: entry.clip }),
      });
      if (options.stopAbove !== undefined && footprint.total > options.stopAbove) break;
    }

    const entries = subjects.flatMap((subject) =>
      record.models.filter((entry) => isSame(entry.subject, subject)),
    );
    const pictures = entries.flatMap((entry) => ("failure" in entry ? [] : [entry]));
    const good = pictures.filter(({ problems }) => problems.length === 0).length;
    return {
      folder,
      good,
      withProblems: pictures.length - good,
      failed: entries.length - pictures.length,
      left: subjects.length - entries.length,
      peak,
      sheets: await drawSheets(
        folder,
        pictures.map(({ subject, file, problems }) => ({ name: subject.name, file, problems })),
        MODEL_GROUND,
      ),
    };
  } catch (error) {
    await attempt("photos cancel", log, () => jobs.cancelActive());
    throw error;
  } finally {
    if (options.noQuit !== true) await quit(client, log);
  }
}

/** Neither dark nor light, so that both kinds of models stand out from it. */
const MODEL_GROUND = "#6d7a82";

async function render(
  jobs: JobRunner,
  folder: string,
  subject: Subject,
  setup: Setup,
  record: ModelRecord,
): Promise<ModelEntry> {
  const file = fileOf(subject);
  const path = join(folder, file);
  const parts = path.slice(0, -".png".length);
  const [black, white] = [`${parts}-black.png`, `${parts}-white.png`];
  await mkdir(dirname(path), { recursive: true });
  try {
    const { output } = await jobs.run("photos.render", {
      model: {
        file: gameFolder(parts),
        kind: subject.kind,
        id: subject.id,
        level: subject.level,
        bust: subject.bust,
        size: setup.size,
        light: setup.light,
        gaze: setup.gaze,
        views: setup.views,
      },
    });
    requireString(output.model, "photos.render model");
    if (output.eyes === undefined)
      throw new Error("The mod in the game is older than the check of the eyes. Build it again.");
    const rendered = output as unknown as Rendered;
    // The same face can carry another shape under the same meshes, so only whole models share a picture.
    const same = subject.bust
      ? undefined
      : record.models.find(
          (entry): entry is { subject: Subject } & ModelPicture =>
            !("failure" in entry) &&
            !entry.subject.bust &&
            entry.model === rendered.model &&
            entry.view === rendered.view &&
            !isSame(entry.subject, subject),
        );
    if (same !== undefined) return { ...same, ...rendered, subject };

    const drawn = await cutOut(black, white, subject.bust ? setup.glow : setup.lift);
    const cutout = await turned(drawn, turnOf(setup, rendered));
    const { measured } = cutout;
    if (measured.fills === 0) return { subject, failure: "The picture is empty." };
    const size = await writeCutout(cutout, path, setup.finished, !subject.bust);
    return {
      subject,
      ...rendered,
      file,
      sha256: await sha256(path),
      ...size,
      measured,
      problems: modelProblems(subject, rendered, measured),
    };
  } catch (error) {
    if (!(error instanceof ControlCommandError)) throw error;
    return { subject, failure: error.message };
  } finally {
    await rm(black, { force: true });
    await rm(white, { force: true });
  }
}

export async function readModels(folder: string): Promise<ModelRecord | null> {
  try {
    return JSON.parse(await readFile(join(folder, MODELS), "utf8")) as ModelRecord;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}

async function openRecord(folder: string, fresh: ModelRecord): Promise<ModelRecord> {
  const found = await readModels(folder);
  if (found === null) return fresh;
  if (!isDeepStrictEqual(found.build, fresh.build) || !isDeepStrictEqual(found.setup, fresh.setup))
    throw new Error(
      `${folder} holds models of another build or in another light. Take a new folder.`,
    );
  return found;
}

async function writeRecord(folder: string, record: ModelRecord): Promise<void> {
  const path = join(folder, MODELS);
  await writeFile(`${path}.tmp`, `${JSON.stringify(record, null, 2)}\n`);
  await rename(`${path}.tmp`, path);
}

function isDone(record: ModelRecord, subject: Subject): boolean {
  return record.models.some(
    (entry) => !("failure" in entry) && isDeepStrictEqual(entry.subject, subject),
  );
}

function isSame(one: Subject, other: Subject): boolean {
  return one.kind === other.kind && one.id === other.id;
}
