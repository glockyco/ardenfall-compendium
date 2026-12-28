import { readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { BuildIdentity, Game } from "../../../pipeline/src/snapshot/identity";
import type { Light, Taken } from "./judge";
import type { Shot } from "./shot-list";

/** One entry of a run: a picture, or the reason why there is none. */
export type Entry = { shot: Shot } & (Picture | { failure: string });

export interface Picture {
  file: string;
  sha256: string;
  taken: Taken;
  light: Light;
  problems: string[];
  /** Megabytes of the whole game after the picture. */
  footprint: number;
}

/** What a run took, from which build. It lies beside the pictures. */
export interface PhotoRecord {
  game: Game;
  build: BuildIdentity;
  pictures: Entry[];
}

export const RECORD = "photos.json";

export async function readRecord(folder: string): Promise<PhotoRecord | null> {
  let text: string;
  try {
    text = await readFile(join(folder, RECORD), "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
  return JSON.parse(text) as PhotoRecord;
}

/** Whole or not at all, because the watch over the memory can end the run at any time. */
export async function writeRecord(folder: string, name: string, record: object): Promise<void> {
  const path = join(folder, name);
  await writeFile(`${path}.tmp`, `${JSON.stringify(record, null, 2)}\n`);
  await rename(`${path}.tmp`, path);
}

export async function sha256(file: string): Promise<string> {
  return new Bun.CryptoHasher("sha256").update(await readFile(file)).digest("hex");
}
