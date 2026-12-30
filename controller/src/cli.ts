import { readFile, writeFile } from "node:fs/promises";
import { parseArgs } from "node:util";
import type { PhaseEvent } from "./control-types";
import { exportSnapshot } from "./export-orchestrator";
import { captureMap } from "./map/capture";
import { chosenCells, parseMapPlan } from "./map/plan";
import { subjectsOf } from "./photos/from-snapshot";
import { seenFrom, SETUP } from "./photos/models";
import { renderModels } from "./photos/render";
import { compareWithPlayer, parseStands } from "./photos/compare";
import { takePhotos } from "./photos/run";
import { gameOf } from "../../pipeline/src/snapshot/identity";
import { shotsOf, type Look } from "./photos/shots-from-snapshot";
import { pick } from "./photos/pick";
import { parseSame } from "./photos/clips";
import { parseChosen, placePictures } from "./photos/place";
import { candidates, chosen, parseShotList } from "./photos/shot-list";
import { SdkControllerClient } from "./sdk-control-client";
import type { SessionOptions } from "./session";
import { Stopped } from "./session-end";

/** An export needs about a third of this, and a day of pictures less than all of it. */
const MAX_MEMORY_GB = 16;

const USAGE = `Usage:
  controller export  --url <ws-url> --output <dir> --plugins <dir> [--resume | --discard-unfinished] [--no-quit] [--max-memory <GB>]
                     [--try-cell <scene> --near=<x,y,z>]
  controller capture --url <ws-url> --output <dir> --plugins <dir> --plan <file> [--only=<x.y,x.y>]
                     [--into <folder name>] [--stop-above <GB>] [--no-quit] [--max-memory <GB>]
  controller photos  --url <ws-url> --output <dir> --plugins <dir> --list <file> (--take | --scout)
                     [--only <name,name>] [--into <folder name>] [--stop-above <GB>] [--no-quit] [--max-memory <GB>]
  controller compare --url <ws-url> --output <dir> --plugins <dir> --list <file>
                     [--into <folder name>] [--stop-above <GB>] [--no-quit] [--max-memory <GB>]
  controller models  --url <ws-url> --output <dir> --plugins <dir> --snapshot <dir> --plays <dir>
                     [--only <name,name>] [--kind <person,character,item>]
                     [--into <folder name>] [--stop-above <GB>] [--no-quit] [--max-memory <GB>]
  controller shots   --snapshot <dir> --plays <dir> --look <look.json> --to <list.json>
  controller place   (--public | --protected) [--models <run folder>]... [--photos <run folder>]...
                     [--chosen <chosen.json>] [--clips <folder>]... [--same <same.json>] --to <documents>/photos
  controller pick    --from <run folder> --to <dir> <name>...
A negative number needs the equals sign.
--try-cell tests the crossings in one cell before the walk and lists the spots near a point. The export ends
unless the cell has clear ways and blocked ones.
capture draws the cells of a map from above.
--take takes the shots of a list and --scout tries the many views of its scouts in small. The game must run with
-ardenfall-photos, as for capture. --into goes on with a run that ended early. Once the game
needs more than --stop-above, it quits, and the exit code 75 says that pictures are left.
compare shows that a picture is what a player sees. For each stand of a list it copies the screen of a player who
stands there, takes the picture from the same eyes and measures the difference. The game must run with
-ardenfall-photos and with a window.
models draws the people, creatures and items that have a page, each alone and transparent, in the main menu.
shots writes a list for photos that shows every place, creature and person with a page.
place puts pictures where the site looks for them, as large as their budget allows. Models know their pages, and
chosen.json says for the others which shot stands where, such as "places/bisawa/scene": "bisawa". A folder of clips
holds a still and a clip of each filmed spell. same.json names the spells whose clips may also stand for the other
build, because they look the same there.
pick copies pictures of a public build for the site and refuses all others.
A command that talks to the game closes it at the end, also after Ctrl+C. --no-quit leaves it running. Above
--max-memory, ${MAX_MEMORY_GB} GB unless you name another number, the game is closed at once.`;

async function main(argv: string[]): Promise<void> {
  const [command, ...args] = argv;
  if (command === "export") {
    const { values } = parseArgs({
      args,
      options: {
        ...SESSION_FLAGS,
        resume: { type: "boolean", default: false },
        "discard-unfinished": { type: "boolean", default: false },
        "try-cell": { type: "string" },
        near: { type: "string" },
      },
    });
    if (values.resume && values["discard-unfinished"])
      throw new Error("--resume and --discard-unfinished exclude each other");
    const cell = values["try-cell"];
    const trial =
      cell === undefined
        ? {}
        : {
            trial: { cell, near: point(values.near) },
          };
    await withSession(values, (session) =>
      exportSnapshot({
        ...session,
        ...trial,
        ...(values.resume ? { unfinished: "resume" as const } : {}),
        ...(values["discard-unfinished"] ? { unfinished: "discard" as const } : {}),
      }),
    );
  } else if (command === "capture") {
    const { values } = parseArgs({
      args,
      options: {
        ...SESSION_FLAGS,
        plan: { type: "string" },
        only: { type: "string" },
        into: { type: "string" },
        "stop-above": { type: "string" },
      },
    });
    const plan = parseMapPlan(await Bun.file(required(values.plan, "--plan")).json());
    const stopAbove = values["stop-above"];
    await withSession(values, async (session) => {
      const result = await captureMap({
        ...session,
        plan: { ...plan, cells: chosenCells(plan.cells, values.only?.split(",") ?? []) },
        run: values.into ?? `map-${stamp()}`,
        ...(stopAbove === undefined ? {} : { stopAbove: 1024 * number(stopAbove, "--stop-above") }),
      });
      if (result.left > 0) process.exitCode = 75;
      return result;
    });
  } else if (command === "photos") {
    const { values } = parseArgs({
      args,
      options: {
        ...SESSION_FLAGS,
        list: { type: "string" },
        take: { type: "boolean", default: false },
        scout: { type: "boolean", default: false },
        only: { type: "string" },
        into: { type: "string" },
        "stop-above": { type: "string" },
      },
    });
    if (values.take === values.scout) throw new Error("Give either --take or --scout");
    const list = parseShotList(await Bun.file(required(values.list, "--list")).json());
    const shots = chosen(
      values.scout ? list.scouts.flatMap(candidates) : list.shots,
      values.only?.split(",") ?? [],
    );
    const stopAbove = values["stop-above"];
    await withSession(values, async (session) => {
      const result = await takePhotos({
        ...session,
        game: list.game,
        shots,
        run: values.into ?? `${values.scout ? "scout" : "take"}-${stamp()}`,
        ...(stopAbove === undefined ? {} : { stopAbove: 1024 * number(stopAbove, "--stop-above") }),
      });
      if (result.left > 0) process.exitCode = 75;
      return result;
    });
  } else if (command === "compare") {
    const { values } = parseArgs({
      args,
      options: {
        ...SESSION_FLAGS,
        list: { type: "string" },
        into: { type: "string" },
        "stop-above": { type: "string" },
      },
    });
    const list = parseStands(await Bun.file(required(values.list, "--list")).json());
    const stopAbove = values["stop-above"];
    await withSession(values, async (session) => {
      const result = await compareWithPlayer({
        ...session,
        list,
        run: values.into ?? `compare-${stamp()}`,
        ...(stopAbove === undefined ? {} : { stopAbove: 1024 * number(stopAbove, "--stop-above") }),
      });
      if (result.left > 0) process.exitCode = 75;
      return result;
    });
  } else if (command === "models") {
    const { values } = parseArgs({
      args,
      options: {
        ...SESSION_FLAGS,
        ...SNAPSHOT_FLAGS,
        only: { type: "string" },
        kind: { type: "string" },
        angle: { type: "string" },
        above: { type: "string" },
        into: { type: "string" },
        "stop-above": { type: "string" },
      },
    });
    const { build, subjects } = await subjectsOf(...snapshotOf(values));
    const names = values.only?.split(",");
    const kinds = values.kind?.split(",");
    const chosen = subjects.filter(
      ({ name, kind }) => (names?.includes(name) ?? true) && (kinds?.includes(kind) ?? true),
    );
    if (chosen.length === 0) throw new Error("--only and --kind leave nothing to draw");
    const stopAbove = values["stop-above"];
    await withSession(values, async (session) => {
      const result = await renderModels({
        ...session,
        game: gameOf(build),
        subjects: chosen,
        setup: seenFrom(SETUP, {
          ...(values.angle === undefined ? {} : { angle: number(values.angle, "--angle") }),
          ...(values.above === undefined ? {} : { above: number(values.above, "--above") }),
        }),
        run: values.into ?? `models-${stamp()}`,
        ...(stopAbove === undefined ? {} : { stopAbove: 1024 * number(stopAbove, "--stop-above") }),
      });
      if (result.left > 0) process.exitCode = 75;
      return result;
    });
  } else if (command === "shots") {
    const { values } = parseArgs({
      args,
      options: { ...SNAPSHOT_FLAGS, look: { type: "string" }, to: { type: "string" } },
    });
    const look = JSON.parse(await readFile(required(values.look, "--look"), "utf8")) as Look;
    const { list } = await shotsOf(...snapshotOf(values), look);
    await writeFile(required(values.to, "--to"), `${JSON.stringify(list, null, 2)}\n`);
  } else if (command === "place") {
    const { values } = parseArgs({
      args,
      options: {
        public: { type: "boolean", default: false },
        protected: { type: "boolean", default: false },
        models: { type: "string", multiple: true, default: [] },
        photos: { type: "string", multiple: true, default: [] },
        chosen: { type: "string" },
        clips: { type: "string", multiple: true, default: [] },
        same: { type: "string" },
        to: { type: "string" },
      },
    });
    const placed = await placePictures({
      audience: audienceOf(values),
      models: values.models,
      photos: values.photos,
      chosen:
        values.chosen === undefined
          ? {}
          : parseChosen(JSON.parse(await readFile(values.chosen, "utf8"))),
      clips: values.clips,
      same:
        values.same === undefined
          ? undefined
          : parseSame(JSON.parse(await readFile(values.same, "utf8"))),
      to: required(values.to, "--to"),
    });
    for (const { name, width, kilobytes } of placed)
      process.stdout.write(`${name} ${width} px, ${kilobytes} KB at most\n`);
  } else if (command === "pick") {
    const { values, positionals } = parseArgs({
      args,
      allowPositionals: true,
      options: { from: { type: "string" }, to: { type: "string" } },
    });
    const picked = await pick(
      required(values.from, "--from"),
      required(values.to, "--to"),
      positionals,
    );
    process.stdout.write(`${picked.join("\n")}\n`);
  } else {
    throw new Error(USAGE);
  }
}

function stamp(): string {
  return new Date().toISOString().slice(0, 19).replaceAll(/[-:]/g, "").replace("T", "-");
}

const SESSION_FLAGS = {
  url: { type: "string" },
  output: { type: "string" },
  plugins: { type: "string" },
  "no-quit": { type: "boolean", default: false },
  "max-memory": { type: "string", default: String(MAX_MEMORY_GB) },
} as const;

const SNAPSHOT_FLAGS = {
  snapshot: { type: "string" },
  plays: { type: "string" },
} as const;

/** The snapshot and the plays. */
function snapshotOf(values: {
  snapshot?: string | undefined;
  plays?: string | undefined;
}): [string, string] {
  return [required(values.snapshot, "--snapshot"), required(values.plays, "--plays")];
}

function audienceOf(values: { public: boolean; protected: boolean }): "public" | "protected" {
  if (values.public === values.protected) throw new Error("Give either --public or --protected.");
  return values.public ? "public" : "protected";
}

interface SessionFlags {
  url?: string | undefined;
  output?: string | undefined;
  plugins?: string | undefined;
  "no-quit": boolean;
  "max-memory": string;
}

async function withSession(
  flags: SessionFlags,
  run: (session: SessionOptions) => Promise<object>,
): Promise<void> {
  const url = required(flags.url, "--url");
  const log = (event: PhaseEvent) => process.stdout.write(`${JSON.stringify(event)}\n`);
  const client = new SdkControllerClient(url);
  // The first signal closes the game before the controller ends. A second one ends the controller at once.
  const stop = new AbortController();
  for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"] as const)
    process.once(signal, () => stop.abort(new Stopped(signal)));
  try {
    const result = await run({
      client,
      url,
      log,
      outputBaseDir: required(flags.output, "--output"),
      pluginsDir: required(flags.plugins, "--plugins"),
      noQuit: flags["no-quit"],
      maxMemory: 1024 * number(flags["max-memory"], "--max-memory"),
      stop: stop.signal,
    });
    log({ phase: "done", status: "completed", ...result });
  } finally {
    await client.close();
  }
}

function required(value: string | undefined, flag: string): string {
  if (value === undefined || value.length === 0) throw new Error(`${flag} is required`);
  return value;
}

function point(value: string | undefined): [number, number, number] {
  const [x, y, z, ...more] = required(value, "--near").split(",");
  if (more.length > 0) throw new Error("--near must be three numbers");
  return [number(x, "--near"), number(y, "--near"), number(z, "--near")];
}

function number(value: string | undefined, flag: string): number {
  const parsed = Number(required(value, flag));
  if (!Number.isFinite(parsed)) throw new Error(`${flag} must be a finite number`);
  return parsed;
}

if (import.meta.main) {
  main(Bun.argv.slice(2)).catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  });
}
