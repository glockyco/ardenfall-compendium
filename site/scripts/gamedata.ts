// What the folder `game-data` holds: the published documents of the game, and the pictures that the pages show, reduced for
// the web. The site is built from it here, on GitHub and before a release. `take.ts` writes it.
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";

export const gameData = join(import.meta.dirname, "../game-data");

const filesIn = async (folder: string) =>
  (await readdir(folder, { recursive: true, withFileTypes: true }))
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name).slice(folder.length + 1));

/** Every drawing of the game that some documents name, by its hash, and whether it is a picture in a book. */
export async function drawingsIn(folder: string): Promise<Map<string, boolean>> {
  const found = new Map<string, boolean>();
  const collect = (value: unknown): void => {
    if (value === null || typeof value !== "object") return;
    for (const [key, part] of Object.entries(value))
      if (typeof part !== "string") collect(part);
      else if (key === "sha256" || key === "pictureSha256")
        found.set(part, found.get(part) || key === "pictureSha256");
  };
  for (const file of await filesIn(folder))
    if (file.endsWith(".json") && !/^(?:photos|images)\//.test(file))
      collect(JSON.parse(await readFile(join(folder, file), "utf8")));
  return found;
}

/** The pictures in a folder that no page of a finished site shows, by their paths below `photos`. */
export async function unusedPhotos(folder: string, build: string): Promise<string[]> {
  const nameOf = (file: string) => file.replace(/\.\w+$/, "");
  // The build makes a picture in several widths, and takes a film as it is.
  const shown = new Set((await filesIn(join(build, "photos"))).map((file) => nameOf(file.replace(/-\d+(?=\.avif$)/, "")))); // prettier-ignore
  return (await filesIn(join(folder, "photos"))).filter((file) => !shown.has(nameOf(file)));
}

/** What is missing in `game-data` or left over from an earlier release. The build finds a missing picture by itself. */
export async function misfits(folder: string, build: string): Promise<string[]> {
  const named = await drawingsIn(folder);
  const held = new Set((await filesIn(join(folder, "images"))).map((file) => file.replace(/\.png$/, ""))); // prettier-ignore
  return [
    ...[...named.keys()].filter((sha256) => !held.has(sha256)).map((sha256) => `images/${sha256}.png is missing, and a document names it`), // prettier-ignore
    ...[...held].filter((sha256) => !named.has(sha256)).map((sha256) => `images/${sha256}.png is left over, and no document names it`), // prettier-ignore
    ...(await unusedPhotos(folder, build)).map((file) => `photos/${file} is left over, and no page shows it`), // prettier-ignore
  ];
}
