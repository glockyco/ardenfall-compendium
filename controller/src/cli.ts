import { parseArgs } from "node:util";
import type { PhaseEvent } from "./control-types";
import { captureMap, exportSnapshot, type SessionOptions } from "./export-orchestrator";
import { SdkControllerClient } from "./sdk-control-client";

const USAGE = `Usage:
  controller export  --url <ws-url> --output <dir> --plugins <dir> [--resume | --discard-unfinished] [--no-quit]
                     [--try-cell <scene> --near=<x,y,z>]
  controller capture --url <ws-url> --output <dir> --plugins <dir> --map <id> --min-x=<n> --min-y=<n>
                     --max-x=<n> --max-y=<n> --pixels-per-unit=<n> [--no-quit]
A negative number needs the equals sign.
--try-cell tests the crossings in one cell before the walk and lists the spots near a point. The export ends
unless the cell has clear ways and blocked ones.`;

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
  } else {
    throw new Error(USAGE);
  }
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
