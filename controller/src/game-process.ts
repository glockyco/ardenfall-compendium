import { basename, dirname } from "node:path";

/** The processes that we started of one installed game. */
export interface GameProcesses {
  running(): Promise<number[]>;
  kill(pid: number, signal: "SIGTERM" | "SIGKILL"): void;
}

/**
 * The processes of the game that we started from its folder. HotRepl's port doesn't lead to them, because Wine's
 * server holds the port, and Steam and every other game of the bottle live in that process.
 */
export function processesOf(pluginsDir: string): GameProcesses {
  const folder = basename(dirname(dirname(pluginsDir)));
  return {
    running: async () => {
      const list = Bun.spawn(["ps", "-axo", "pid=,command="], { stdout: "pipe" });
      return parseProcesses(await new Response(list.stdout).text(), folder);
    },
    kill: (pid, signal) => {
      try {
        process.kill(pid, signal);
      } catch (error) {
        // It has ended since the list was made.
        if ((error as NodeJS.ErrnoException).code !== "ESRCH") throw error;
      }
    },
  };
}

/** Each of our starts has one of these, as `scripts/launch-game.sh` gives them. A game without them is the player's. */
const OUR_ARGUMENTS = /\/Ardenfall\.exe.* -(batchmode|ardenfall-photos|ardenfall-compendium)( |$)/;

/** The Demo has a program of the same name in a folder of its own. */
export function parseProcesses(list: string, folder: string): number[] {
  return list.split("\n").flatMap((line) => {
    const [, pid, command] = /^\s*(\d+)\s+(.*)$/.exec(line) ?? [];
    const path = command?.replaceAll("\\", "/");
    const isOurs = path?.includes(`/${folder}/Ardenfall.exe`) && OUR_ARGUMENTS.test(path);
    return isOurs ? [Number(pid)] : [];
  });
}

const LOOK_EVERY_MS = 500;

/** Waits until the game has ended, and ends its processes when it doesn't do so by itself. */
export async function endGame(
  processes: GameProcesses,
  patienceMs: number,
): Promise<"ended" | "killed"> {
  if (await endsWithin(processes, patienceMs)) return "ended";
  for (const signal of ["SIGTERM", "SIGKILL"] as const) {
    for (const pid of await processes.running()) processes.kill(pid, signal);
    if (await endsWithin(processes, 10_000)) return "killed";
  }
  throw new Error("The game doesn't end. End it by hand.");
}

async function endsWithin(processes: GameProcesses, ms: number): Promise<boolean> {
  const deadline = Date.now() + ms;
  for (;;) {
    if ((await processes.running()).length === 0) return true;
    const left = deadline - Date.now();
    if (left <= 0) return false;
    await Bun.sleep(Math.min(LOOK_EVERY_MS, left));
  }
}
