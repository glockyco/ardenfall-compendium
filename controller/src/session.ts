import { resolve } from "node:path";
import type { BuildIdentity } from "../../pipeline/src/snapshot/identity";
import {
  CONTROLLER_TIMEOUTS,
  type ControlCommandDescriptor,
  type ControllerClient,
  type PhaseEvent,
} from "./control-types";
import { endGame, processesOf, type GameProcesses } from "./game-process";
import { waitForGame, type WaitOptions } from "./game-session";
import { JobRunner } from "./jobs";
import { isGamePath, toGamePath } from "./paths";
import { gameFootprint, type Footprint } from "./photos/memory";
import { requireSingleGame, type ListHotReplProcesses } from "./port-guard";
import { ConnectionLost, SessionEnded, SessionWatch } from "./session-end";

export interface SessionOptions extends WaitOptions {
  client: ControllerClient;
  /** The WebSocket URL of the HotRepl session. */
  url: string;
  outputBaseDir: string;
  /** Megabytes of the game above which it is closed at once, in the middle of its work. */
  maxMemory: number;
  measure?: () => Promise<Footprint>;
  log?: (event: PhaseEvent) => void;
  /** Leaves the game running for the next command. A stop signal and too much memory close it all the same. */
  noQuit?: boolean;
  jobStallMs?: number;
  listHotReplProcesses?: ListHotReplProcesses;
  processes?: GameProcesses;
}

export type Command = readonly [name: string, kind: ControlCommandDescriptor["kind"]];

const SHARED_COMMANDS: readonly Command[] = [
  ["compendium.preflight", "sync"],
  ["game.quit", "sync"],
];

/** A game that ends by itself frees gigabytes first. */
const PATIENCE_MS = 60_000;
/** For one that has to go because of its memory or a stop signal. */
const LITTLE_PATIENCE_MS = 5_000;

export interface GameSession {
  readonly build: BuildIdentity;
  readonly jobs: JobRunner;
  readonly log: (event: PhaseEvent) => void;
  /** From here on the game belongs to this session, which closes it at the end. */
  takeOver(): void;
}

/** Connects to the game in its main menu, does the work and closes the game, whatever happens in between. */
export async function withGame<T>(
  options: SessionOptions,
  commands: readonly Command[],
  work: (session: GameSession) => Promise<T>,
): Promise<T> {
  const log = options.log ?? (() => undefined);
  const { client, maxMemory, stop } = options;
  const watch = new SessionWatch({ maxMemory, measure: options.measure ?? gameFootprint, stop });
  const jobs = new JobRunner(client, log, watch, options.jobStallMs);
  let isOurs = false;
  let ended: SessionEnded | undefined;
  try {
    await openSession(options, [...SHARED_COMMANDS, ...commands], log);
    const build = await waitForGame(client, options);
    log({ phase: "menu", status: "ready" });
    return await work({ build, jobs, log, takeOver: () => void (isOurs = true) });
  } catch (error) {
    if (error instanceof SessionEnded) ended = error;
    if (jobs.isActive && !(error instanceof ConnectionLost))
      await attempt("cancel", log, () => jobs.cancelActive());
    throw error;
  } finally {
    const mustEnd = ended !== undefined && !(ended instanceof ConnectionLost);
    if (mustEnd || (isOurs && options.noQuit !== true)) await closeGame(options, ended, log);
  }
}

async function closeGame(
  options: SessionOptions,
  ended: SessionEnded | undefined,
  log: (event: PhaseEvent) => void,
): Promise<void> {
  // Nobody can ask a game to end that no longer answers.
  const isLost = ended instanceof ConnectionLost;
  if (!isLost)
    await attempt("game.quit", log, () =>
      options.client.call("game.quit", {}, { timeoutMs: CONTROLLER_TIMEOUTS.commandMs }),
    );
  const processes = options.processes ?? processesOf(options.pluginsDir);
  const patience = isLost ? 0 : ended === undefined ? PATIENCE_MS : LITTLE_PATIENCE_MS;
  try {
    const how = await endGame(processes, patience);
    log({ phase: "game", status: how });
  } catch (error) {
    // The error that ended the work matters more.
    log({ phase: "game", status: "failed", error: String(error) });
  }
}

async function openSession(
  options: SessionOptions,
  commands: readonly Command[],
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
