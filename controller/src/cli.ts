import { parseArgs } from "node:util";
import type { PhaseEvent } from "./control-types";
import { captureMap, exportSnapshot, type SessionOptions } from "./export-orchestrator";
import { takePhotos } from "./photos/run";
import { pick } from "./photos/pick";
import { candidates, chosen, parseShotList } from "./photos/shot-list";
import { SdkControllerClient } from "./sdk-control-client";

const USAGE = `Usage:
  controller export  --url <ws-url> --output <dir> --plugins <dir> [--resume | --discard-unfinished] [--no-quit]
                     [--try-cell <scene> --near=<x,y,z>]
  controller capture --url <ws-url> --output <dir> --plugins <dir> --map <id> --min-x=<n> --min-y=<n>
                     --max-x=<n> --max-y=<n> --pixels-per-unit=<n> [--no-quit]
  controller photos  --url <ws-url> --output <dir> --plugins <dir> --list <file> (--take | --scout)
                     [--only <name,name>] [--into <folder name>] [--stop-above <GB>] [--no-quit]
  controller pick    --from <run folder> --to <dir> <name>...
A negative number needs the equals sign.
--try-cell tests the crossings in one cell before the walk and lists the spots near a point. The export ends
unless the cell has clear ways and blocked ones.
--take takes the shots of a list and --scout tries the many views of its scouts in small. The game must run with
-ardenfall-photos. --into goes on with a run that ended early. Once the game
needs more than --stop-above, it quits, and the exit code 75 says that pictures are left.
pick copies pictures of a public build for the site and refuses all others.`;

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
        map: { type: "string" },
        "min-x": { type: "string" },
        "min-y": { type: "string" },
        "max-x": { type: "string" },
        "max-y": { type: "string" },
        "pixels-per-unit": { type: "string" },
      },
    });
    const area = {
      mapId: required(values.map, "--map"),
      minCellX: number(values["min-x"], "--min-x"),
      minCellY: number(values["min-y"], "--min-y"),
      maxCellX: number(values["max-x"], "--max-x"),
      maxCellY: number(values["max-y"], "--max-y"),
      pixelsPerUnit: number(values["pixels-per-unit"], "--pixels-per-unit"),
    };
    await withSession(values, (session) => captureMap({ ...session, area }));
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
} as const;

interface SessionFlags {
  url?: string | undefined;
  output?: string | undefined;
  plugins?: string | undefined;
  "no-quit": boolean;
}

async function withSession(
  flags: SessionFlags,
  run: (session: SessionOptions) => Promise<object>,
): Promise<void> {
  const url = required(flags.url, "--url");
  const log = (event: PhaseEvent) => process.stdout.write(`${JSON.stringify(event)}\n`);
  const client = new SdkControllerClient(url);
  try {
    const result = await run({
      client,
      url,
      log,
      outputBaseDir: required(flags.output, "--output"),
      pluginsDir: required(flags.plugins, "--plugins"),
      noQuit: flags["no-quit"],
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
