/** What the operating system counts for the game, with compressed and swapped memory. In megabytes. */
export interface Footprint {
  total: number;
  /** The most that the process has needed since its start, also between two measurements. */
  peak: number;
  /** The largest parts by the system's own names. */
  largest: Record<string, number>;
}

const GAME = String.raw`Ardenfall\.exe`;
const MEGABYTE = 1024 * 1024;

/** The footprint of the largest process of the game. Without one there is nothing to protect. */
export async function gameFootprint(): Promise<Footprint> {
  const pids = (await output(["pgrep", "-f", GAME])).split("\n").filter((pid) => pid !== "");
  const found = await Promise.all(
    // A helper process can end between the two calls.
    pids.map(async (pid) => {
      try {
        return parseFootprint(await output(["footprint", "-f", "bytes", pid]), pid);
      } catch {
        return null;
      }
    }),
  );
  const largest = found
    .flatMap((footprint) => footprint ?? [])
    .toSorted((one, other) => other.total - one.total)[0];
  if (largest === undefined) throw new Error("No process of the game could be measured.");
  return largest;
}

/** Null when the text is about other processes, which `footprint` shows when it doesn't find the one. */
export function parseFootprint(text: string, pid: string): Footprint | null {
  const header = text.split("\n").find((line) => line.includes(`[${pid}]:`));
  const total = header?.match(/Footprint: (\d+) B/)?.[1];
  const peak = text.match(/phys_footprint_peak: (\d+) B/)?.[1];
  if (total === undefined || peak === undefined) return null;
  const parts = [...text.matchAll(/^ *(\d+) B +\d+ B +\d+ B +\d+ +(\S.*)$/gm)]
    .map(([, bytes, name]) => [name!.trim(), megabytes(bytes!)] as const)
    .filter(([name]) => name !== "TOTAL")
    .toSorted(([, one], [, other]) => other - one)
    .slice(0, 4);
  return { total: megabytes(total), peak: megabytes(peak), largest: Object.fromEntries(parts) };
}

function megabytes(bytes: string): number {
  return Math.round(Number(bytes) / MEGABYTE);
}

async function output(command: string[]): Promise<string> {
  const child = Bun.spawn(command, { stdout: "pipe", stderr: "pipe" });
  const [text, code] = await Promise.all([new Response(child.stdout).text(), child.exited]);
  if (code !== 0) throw new Error(`${command[0]} exited with ${code}.`);
  return text;
}
