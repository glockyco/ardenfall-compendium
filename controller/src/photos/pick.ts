import { copyFile, mkdir } from "node:fs/promises";
import { join } from "node:path";
import { publicRefusal } from "../../../pipeline/src/snapshot/identity";
import { readRecord, sha256 } from "./record";

/**
 * Copies pictures for the public site. The record says which build a picture shows, and only a public one gets
 * through. Nothing overrides that.
 */
export async function pick(
  from: string,
  to: string,
  names: readonly string[],
  refusal: typeof publicRefusal = publicRefusal,
): Promise<string[]> {
  if (names.length === 0) throw new Error("Name the pictures to pick.");
  const record = await readRecord(from);
  if (record === null) throw new Error(`${from} holds no record of pictures.`);
  const why = refusal(record.build);
  if (why !== null) throw new Error(`These pictures cannot go on the public site. ${why}`);

  const files: { from: string; to: string }[] = [];
  for (const name of names) {
    const entry = record.pictures.find(({ shot }) => shot.name === name);
    if (entry === undefined || "failure" in entry)
      throw new Error(`${from} has no picture "${name}".`);
    if (entry.problems.length > 0)
      throw new Error(`"${name}" has problems. ${entry.problems.join(" ")}`);
    const file = join(from, entry.file);
    if ((await sha256(file)) !== entry.sha256)
      throw new Error(`${file} is not the picture that the game took.`);
    files.push({ from: file, to: join(to, `${name}.png`) });
  }
  await mkdir(to, { recursive: true });
  for (const file of files) await copyFile(file.from, file.to);
  return files.map((file) => file.to);
}
