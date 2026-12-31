import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { isRecord, requireString } from "../values";

/** What was filmed of spells, from which build. It lies beside the stills and clips. */
const CLIPS = "clips.json";

interface FilmedFile {
  file: string;
  sha256: string;
}
interface FilmedSpell {
  /** The address of the spell's page. */
  address: string;
  still: FilmedFile;
  /** The same few seconds in both formats, for browsers that differ in what they play. */
  clips: (FilmedFile & { ending: "webm" | "mp4" })[];
}

function fileOf(value: unknown, what: string): FilmedFile {
  if (!isRecord(value)) throw new Error(`${what} names no file.`);
  return { file: requireString(value.file, what), sha256: requireString(value.sha256, what) };
}

export async function readClips(folder: string): Promise<FilmedSpell[]> {
  const record: unknown = JSON.parse(await readFile(join(folder, CLIPS), "utf8"));
  if (!isRecord(record) || !Array.isArray(record.spells))
    throw new Error(`${join(folder, CLIPS)} is no record of filmed spells.`);
  const spells = record.spells.map((each: unknown): FilmedSpell => {
    if (!isRecord(each)) throw new Error("A filmed spell must be an object.");
    const address = requireString(each.address, "address");
    if (!/^[a-z0-9-]+$/.test(address)) throw new Error(`"${address}" is no address.`);
    return {
      address,
      still: fileOf(each.still, `The still of ${address}`),
      clips: (["webm", "mp4"] as const).map((ending) => ({
        ...fileOf(each[ending], `The ${ending} of ${address}`),
        ending,
      })),
    };
  });
  return spells;
}
