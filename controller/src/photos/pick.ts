import { copyFile, mkdir } from "node:fs/promises";
import { join } from "node:path";
import { readRecord, sha256 } from "./record";

/** Copies single pictures at full size. Only one without a problem that is still what the game drew gets through. */
export async function pick(from: string, to: string, names: readonly string[]): Promise<string[]> {
  if (names.length === 0) throw new Error("Name the pictures to pick.");
  const record = await readRecord(from);
  if (record === null) throw new Error(`${from} holds no record of pictures.`);

  const files: { from: string; to: string }[] = [];
  for (const name of names) {
    const entry = record.pictures.find(({ shot }) => shot.name === name);
    if (entry === undefined || "failure" in entry)
      throw new Error(`${from} has no picture "${name}".`);
    files.push({ from: await goodPicture(from, name, entry), to: join(to, `${name}.png`) });
  }
  await mkdir(to, { recursive: true });
  for (const file of files) await copyFile(file.from, file.to);
  return files.map((file) => file.to);
}

/** The file of a picture without a problem that is still what the game drew. */
export async function goodPicture(
  folder: string,
  name: string,
  { file, sha256: known, problems }: { file: string; sha256: string; problems: readonly string[] },
): Promise<string> {
  if (problems.length > 0) throw new Error(`"${name}" has problems. ${problems.join(" ")}`);
  const path = join(folder, file);
  if ((await sha256(path)) !== known)
    throw new Error(`${path} is not the picture that the game took.`);
  return path;
}
