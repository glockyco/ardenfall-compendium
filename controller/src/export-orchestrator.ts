import { mkdir, rename } from "node:fs/promises";
import { basename, dirname, join, resolve } from "node:path";
import {
  CONTROLLER_TIMEOUTS,
  type ControlCommandDescriptor,
  type ControllerClient,
  type PhaseEvent,
} from "./control-types";
import { waitForGame, type WaitOptions } from "./game-session";
import { JobRunner, onceIdle } from "./jobs";
import { isGamePath, toGamePath, toHostPath } from "./paths";
import { requireSingleGame, type ListHotReplProcesses } from "./port-guard";
import { validateSnapshot } from "./validate-snapshot";
import { isRecord, requireNumber, requireString, requireStrings } from "./values";

export interface SessionOptions extends WaitOptions {
  client: ControllerClient;
  /** The WebSocket URL of the HotRepl session. */
  url: string;
  outputBaseDir: string;
  log?: (event: PhaseEvent) => void;
  noQuit?: boolean;
  jobStallMs?: number;
  listHotReplProcesses?: ListHotReplProcesses;
}

/** What to do with an export that a crash left unfinished. Without either, a new one refuses to start. */
export type Unfinished = "resume" | "discard";

/** One cell to test the crossings in before the walk through all cells. */
export interface Trial {
  /** The name of its scene. */
  cell: string;
  /** X, Y and Z of a point. The log lists the tested spots around it. */
  near: readonly [number, number, number];
}

export interface ExportOptions extends SessionOptions {
  unfinished?: Unfinished;
  trial?: Trial;
  validate?: (folder: string) => Promise<void>;
}

export interface CaptureOptions extends SessionOptions {
  area: MapArea;
}

export interface MapArea {
  mapId: string;
  minCellX: number;
  minCellY: number;
  maxCellX: number;
  maxCellY: number;
  pixelsPerUnit: number;
}

export type Kind = ControlCommandDescriptor["kind"];

export const SHARED_COMMANDS: readonly (readonly [string, Kind])[] = [
  ["compendium.preflight", "sync"],
  ["game.quit", "sync"],
];

const EXPORT_COMMANDS: readonly (readonly [string, Kind])[] = [
  ...SHARED_COMMANDS,
  ["export.begin", "job"],
  ["export.plan", "sync"],
  ["export.read", "job"],
  ["export.walk", "job"],
  ["export.crossings", "job"],
  ["export.finish", "job"],
  ["export.discard", "sync"],
];

/**
 * Exports the running game from its main menu, without a save.
 *
 * A step that fails discards the run. A crash leaves it on disk, and the next export asks what to do. When
 * only the test of the crossings fails, all the rest is published and the run stays for the next export.
 */
export async function exportSnapshot(
  options: ExportOptions,
): Promise<{ runId: string; publishedDir: string }> {
  const log = options.log ?? (() => undefined);
  const { client } = options;
  const outputBaseDir = gameFolder(options.outputBaseDir);
  await openSession(options, EXPORT_COMMANDS, log);
  await waitForGame(client, "menu", options);
  log({ phase: "menu", status: "ready" });

  const discard = () =>
    onceIdle(() =>
      client.call(
        "export.discard",
        { outputBaseDir },
        { timeoutMs: CONTROLLER_TIMEOUTS.commandMs },
      ),
    );
  if (options.unfinished === "discard") {
    const { output } = await discard();
    log({ phase: "export.discard", status: "completed", runId: output.discardedRunId });
  }

  const jobs = new JobRunner(client, log, options.jobStallMs);
  const begun = await jobs.run("export.begin", {
    outputBaseDir,
    resume: options.unfinished === "resume",
  });
  const runId = requireString(begun.output.runId, "export.begin runId");
  log({ phase: "export.begin", status: "completed", runId });

  try {
    const plan = await readPlan(client, runId);
    log({ phase: "export.plan", status: "completed", ...plan });
    await readMembers(jobs, runId, plan.pendingMembers, log);
    const pendingCrossings =
      options.trial === undefined
        ? plan.pendingCrossings
        : await tryCrossings(jobs, runId, options.trial, log);
    await repeat("export.walk", jobs, runId, plan.pendingCells, log);
    await readMembers(jobs, runId, plan.pendingMembersAfterWalk, log);
    try {
      await repeat("export.crossings", jobs, runId, pendingCrossings, log);
    } catch (error) {
      throw await withoutCrossings(jobs, runId, error, log);
    }

    const { output } = await jobs.run("export.finish", { runId });
    const publishedDir = toHostPath(
      requireString(output.publishedDir, "export.finish publishedDir"),
    );
    log({ phase: "export.finish", status: "completed", publishedDir, rows: output.rows });
    await validateOrReject(publishedDir, options.validate ?? validateSnapshot);
    log({ phase: "validate", status: "completed", publishedDir });
    return { runId, publishedDir };
  } catch (error) {
    if (error instanceof CrossingsFailed) throw error;
    // A lost connection fails here as well. The run then stays on disk for the next export.
    await attempt("export.discard", log, async () => {
      await jobs.cancelActive();
      await discard();
    });
    throw error;
  } finally {
    if (options.noQuit !== true) await quit(client, log);
  }
}

/** The test of the crossings failed after all the rest was done. The run stays for the next export. */
class CrossingsFailed extends Error {}

/** Publishes what was read before the test of the crossings failed. */
async function withoutCrossings(
  jobs: JobRunner,
  runId: string,
  cause: unknown,
  log: (event: PhaseEvent) => void,
): Promise<CrossingsFailed> {
  const crossingsFailure = cause instanceof Error ? cause.message : String(cause);
  let rest = "The rest could not be published.";
  await attempt("export.finish without crossings", log, async () => {
    await jobs.cancelActive();
    const { output } = await onceIdle(() => jobs.run("export.finish", { runId, crossingsFailure }));
    rest = `All the rest is in ${toHostPath(requireString(output.publishedDir, "export.finish publishedDir"))}.`;
  });
  return new CrossingsFailed(
    `The test of the crossings failed. ${rest} With the same mod, --resume repeats only the test. ${crossingsFailure}`,
    { cause },
  );
}

/** Captures plates of a map in the loaded world, with the player's newest save. */
export async function captureMap(options: CaptureOptions): Promise<{ publishedDir: string }> {
  const log = options.log ?? (() => undefined);
  const { client, area } = options;
  await openSession(
    options,
    [...SHARED_COMMANDS, ["compendium.continueFromMenu", "sync"], ["map.capture", "job"]],
    log,
  );
  await waitForGame(client, "world", options);
  log({ phase: "world", status: "ready" });

  const jobs = new JobRunner(client, log, options.jobStallMs);
  try {
    const { output } = await jobs.run("map.capture", {
      outputBaseDir: gameFolder(options.outputBaseDir),
      ...area,
    });
    const publishedDir = toHostPath(requireString(output.publishedDir, "map.capture publishedDir"));
    if (output.restored !== true)
      throw new Error(`map.capture did not restore the game. Its plates are in ${publishedDir}.`);
    log({ phase: "map.capture", status: "completed", publishedDir, tiles: output.tiles });
    return { publishedDir };
  } catch (error) {
    await attempt("map.capture", log, () => jobs.cancelActive());
    throw error;
  } finally {
    if (options.noQuit !== true) await quit(client, log);
  }
}

export async function openSession(
  options: SessionOptions,
  commands: readonly (readonly [string, Kind])[],
  log: (event: PhaseEvent) => void,
): Promise<void> {
  const holder = await requireSingleGame(options.url, options.listHotReplProcesses);
  log({ phase: "port", status: "completed", ...holder });
  await options.client.connect({ timeoutMs: CONTROLLER_TIMEOUTS.connectMs });
  const offered = new Map(
    (
      await options.client.describeCommands({ timeoutMs: CONTROLLER_TIMEOUTS.commandCatalogMs })
    ).map((command) => [command.name, command]),
  );
  for (const [name, kind] of commands) {
    const command = offered.get(name);
    if (command === undefined) throw new Error(`The game offers no command '${name}'.`);
    if (command.version !== 1 || command.kind !== kind)
      throw new Error(
        `'${name}' is a ${command.kind} of version ${command.version} instead of a ${kind} of version 1.`,
      );
  }
  log({ phase: "connect", status: "completed" });
}

interface Plan {
  pendingMembers: string[];
  pendingMembersAfterWalk: string[];
  pendingCells: number;
  pendingCrossings: number;
  unloadableCells: string[];
}

async function readPlan(client: ControllerClient, runId: string): Promise<Plan> {
  const { output } = await client.call(
    "export.plan",
    { runId },
    { timeoutMs: CONTROLLER_TIMEOUTS.commandMs },
  );
  return {
    pendingMembers: requireStrings(output.pendingMembers, "export.plan pendingMembers"),
    pendingMembersAfterWalk: requireStrings(
      output.pendingMembersAfterWalk,
      "export.plan pendingMembersAfterWalk",
    ),
    pendingCells: requireNumber(output.pendingCells, "export.plan pendingCells"),
    pendingCrossings: requireNumber(output.pendingCrossings, "export.plan pendingCrossings"),
    unloadableCells: requireStrings(output.unloadableCells, "export.plan unloadableCells"),
  };
}

async function readMembers(
  jobs: JobRunner,
  runId: string,
  members: readonly string[],
  log: (event: PhaseEvent) => void,
): Promise<void> {
  for (const member of members) {
    const { output } = await jobs.run("export.read", { runId, member });
    log({ phase: "export.read", status: "completed", ...output });
  }
}

/**
 * Tests one cell and stops the export before the long part unless the test tells a clear way from a blocked one. Gives the number of cells
 * that are left to test.
 */
async function tryCrossings(
  jobs: JobRunner,
  runId: string,
  { cell, near }: Trial,
  log: (event: PhaseEvent) => void,
): Promise<number> {
  const { output } = await jobs.run("export.crossings", { runId, cell, near });
  log({ phase: "export.crossings trial", status: "completed", ...output });
  const clear = requireNumber(output.clear, "export.crossings clear");
  const blocked = requireNumber(output.blocked, "export.crossings blocked");
  if (clear === 0 || blocked === 0)
    throw new Error(
      `The trial of the crossings in ${cell} found ${clear} clear spots and ${blocked} blocked ways. It needs some of both.`,
    );
  return requireNumber(output.pendingCells, "export.crossings pendingCells");
}

/** Calls a step for the next cells until none is left. */
async function repeat(
  step: "export.walk" | "export.crossings",
  jobs: JobRunner,
  runId: string,
  cells: number,
  log: (event: PhaseEvent) => void,
): Promise<void> {
  let pending = cells;
  while (pending > 0) {
    const { output } = await jobs.run(step, { runId });
    const left = requireNumber(output.pendingCells, `${step} pendingCells`);
    if (left >= pending) throw new Error(`${step} made no progress with ${left} cells left.`);
    pending = left;
    log({ phase: step, status: "completed", ...output });
    if (isRecord(output.memory) && output.memory.collectorStopped === true)
      log({
        phase: "export.memory",
        status: "warning",
        message:
          "The game no longer cleans up its memory by itself. Only the cleaning after each step does.",
      });
  }
}

/** A snapshot that breaks the contract moves out of the folder that releases read from. */
async function validateOrReject(
  publishedDir: string,
  validate: (folder: string) => Promise<void>,
): Promise<void> {
  try {
    await validate(publishedDir);
  } catch (error) {
    const rejected = join(dirname(dirname(publishedDir)), "rejected", basename(publishedDir));
    await mkdir(dirname(rejected), { recursive: true });
    await rename(publishedDir, rejected);
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error(`The snapshot breaks the contract and was moved to ${rejected}. ${reason}`, {
      cause: error,
    });
  }
}

export async function quit(
  client: ControllerClient,
  log: (event: PhaseEvent) => void,
): Promise<void> {
  await attempt("game.quit", log, () =>
    client.call("game.quit", {}, { timeoutMs: CONTROLLER_TIMEOUTS.commandMs }),
  );
}

/** Cleans up without hiding the error that made it necessary. */
export async function attempt(
  phase: string,
  log: (event: PhaseEvent) => void,
  action: () => Promise<unknown>,
): Promise<void> {
  try {
    await action();
    log({ phase, status: "completed" });
  } catch (error) {
    log({ phase, status: "failed", error: error instanceof Error ? error.message : String(error) });
  }
}

export function gameFolder(path: string): string {
  return toGamePath(isGamePath(path) ? path : resolve(path));
}
