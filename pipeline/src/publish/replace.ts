import { mkdir, readdir, rename, rm } from "node:fs/promises";
import { basename, dirname, join } from "node:path";

/** What a publication writes. Everything else in the folder belongs to somebody else, such as the photos. */
const OWN: ReadonlySet<string> = new Set([
  ...["items", "places", "people", "creatures", "spells", "factions", "quests", "map", "interiors"],
  ...[
    "achievements",
    "basics",
    "bugs",
    "character",
    "closed",
    "creation",
    "effects",
    "enchantments",
    "gallery",
    "guesses",
    "interiors",
    "islands",
    "lore",
    "map",
    "places",
    "standings",
    "start",
    "things",
    "words",
  ].map((name) => `${name}.json`),
]);
/** Tells the site whom the folder is for and which game it shows. The site refuses a folder without it. */
const RELEASE = "release.json";

/**
 * Lets `write` fill a new folder beside the old one and puts it in the place of the old documents only when
 * `write` found nothing wrong. Until then the old ones stay as they are, also when something throws. The result
 * is what `write` found.
 */
export async function replaceDocuments(
  output: string,
  release: object,
  write: (folder: string) => Promise<readonly string[]>,
): Promise<readonly string[]> {
  const fresh = join(dirname(output), `.${basename(output)}.new`);
  await rm(fresh, { recursive: true, force: true });
  await mkdir(fresh, { recursive: true });
  try {
    const problems = await write(fresh);
    if (problems.length > 0) return problems;
    const written = await readdir(fresh);
    const strange = written.filter((name) => !OWN.has(name));
    if (strange.length > 0) throw new Error(`Nobody would ever remove ${strange.join(", ")}.`);
    await mkdir(output, { recursive: true });
    // While the folder holds a part of both, it has no release.
    await rm(join(output, RELEASE), { force: true });
    for (const name of OWN) await rm(join(output, name), { recursive: true, force: true });
    for (const name of written) await rename(join(fresh, name), join(output, name));
    await Bun.write(join(output, RELEASE), `${JSON.stringify(release, null, 2)}\n`);
    return [];
  } finally {
    await rm(fresh, { recursive: true, force: true });
  }
}
