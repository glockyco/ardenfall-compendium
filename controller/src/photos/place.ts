import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { isDeepStrictEqual } from "node:util";
import sharp from "sharp";
import type { Audience } from "../../../pipeline/src/reach/reach";
import { publicRefusal, type BuildIdentity } from "../../../pipeline/src/snapshot/identity";
import { isRecord, requireString } from "../values";
import { goodPicture } from "./pick";
import { readRecord } from "./record";
import type { Subject } from "./models";
import { readModels, type ModelPicture } from "./render";

/** The folders that the site reads beside its documents, see `site/src/lib/full/photos.server.ts`. */
const FOLDERS = {
  person: "people",
  creature: "creatures",
  place: "places",
  item: "items",
} as const;

/** A model alone is a cutout. The two others come from the running game. */
export type Slot = "scene" | "portrait" | "cutout";

/** The most that a visitor loads for one picture, in kilobytes, and the widest one it may have. */
export const BUDGETS: Record<Slot | "item", { width: number; kilobytes: number }> = {
  scene: { width: 2400, kilobytes: 450 },
  portrait: { width: 1200, kilobytes: 200 },
  cutout: { width: 960, kilobytes: 120 },
  item: { width: 480, kilobytes: 40 },
};

/** What `photos.server.ts` serves. A budget only says something about the same encoding. */
const SERVED = { quality: 80 };
/** Names the build whose pictures a folder holds. The site skips names with a dot in front. */
const OWNER = ".build.json";

export interface PlaceOptions {
  audience: Audience;
  /** Folders of runs with models, the newest first. A good picture there replaces the same one of an older run. */
  models: readonly string[];
  /** Folders of runs with pictures from the game. */
  photos: readonly string[];
  /** Which picture stands where, picked by eye, such as `places/bisawa/scene`. The key is the place and the value the shot. */
  chosen: Readonly<Record<string, string>>;
  /** The folder `photos` beside the documents. */
  to: string;
  refusal?: typeof publicRefusal;
}

interface Placed {
  /** Below the target, without an ending. */
  name: string;
  from: string;
  budget: keyof typeof BUDGETS;
}

/**
 * A model that stands for more pages than this says nothing about any of them, such as the one scroll. Weapons and
 * clothes have names of their own for an enchantment and still look like their model.
 */
const OWN_PAGES = 2;
const OWN_PAGES_WORN = 8;

/** Puts pictures where the site looks for them, as large as their budget allows, and says what each one costs. */
export async function placePictures(options: PlaceOptions) {
  const refusal = options.refusal ?? publicRefusal;
  const builds: BuildIdentity[] = [];
  const checked = (folder: string, build: BuildIdentity) => {
    const why = options.audience === "public" ? refusal(build) : null;
    if (why !== null) throw new Error(`${folder} cannot go on the public site. ${why}`);
    builds.push(build);
  };

  const found = new Map<string, Placed>();
  const looks = new Map<string, { folder: string; entry: { subject: Subject } & ModelPicture }>();
  const pagesOf = new Map<string, Set<string>>();
  const notOnlyBooks = new Set<string>();
  for (const folder of options.models.toReversed()) {
    const record = await readModels(folder);
    if (record === null) throw new Error(`${folder} holds no record of models.`);
    checked(folder, record.build);
    for (const entry of record.models) {
      if ("failure" in entry) continue;
      const key = `${entry.subject.kind}/${entry.subject.id}`;
      const pages = pagesOf.get(entry.model) ?? new Set();
      pagesOf.set(entry.model, new Set([...pages, ...entry.subject.pages]));
      if (!entry.subject.book) notOnlyBooks.add(entry.model);
      // Setting a known key keeps its place, so the first look of a page stays the first.
      if (entry.problems.length === 0) looks.set(key, { folder, entry });
    }
  }
  for (const { folder, entry } of looks.values()) {
    const { kind, name: called, pages } = entry.subject;
    // Books look alike in the game too. A sheet of paper that is also a recipe or a contract says nothing.
    const isBook = !notOnlyBooks.has(entry.model);
    const most = entry.view === "hand" || entry.view === "worn" ? OWN_PAGES_WORN : OWN_PAGES;
    // Items with a stand-in keep their icons, which differ.
    if (kind === "item" && !isBook && (pagesOf.get(entry.model)?.size ?? 0) > most) continue;
    const from = await goodPicture(folder, called, entry);
    for (const page of pages) {
      const [of, address] = page.split("/") as [keyof typeof FOLDERS, string];
      const name = `${FOLDERS[of]}/${address}/cutout`;
      // The first look of a page stands for it, as its icon does.
      if (!found.has(name))
        found.set(name, { name, from, budget: kind === "item" ? "item" : "cutout" });
    }
  }

  const shots = new Map<string, string>();
  for (const folder of options.photos) {
    const record = await readRecord(folder);
    if (record === null) throw new Error(`${folder} holds no record of pictures.`);
    checked(folder, record.build);
    for (const entry of record.pictures) {
      if ("failure" in entry || !Object.values(options.chosen).includes(entry.shot.name)) continue;
      // Whoever chose it has looked at it, and knows better than the checks.
      const chosen = { ...entry, problems: [] };
      shots.set(entry.shot.name, await goodPicture(folder, entry.shot.name, chosen));
    }
  }
  for (const [name, shot] of Object.entries(options.chosen)) {
    const [, slot] =
      /^(?:people|creatures|places|items)\/[a-z0-9-]+\/(scene|portrait)$/.exec(name) ?? [];
    if (slot === undefined) throw new Error(`"${name}" is no place for a picture.`);
    const from = shots.get(shot);
    if (from === undefined) throw new Error(`No run has the picture "${shot}" for ${name}.`);
    found.set(name, { name, from, budget: slot as "scene" | "portrait" });
  }

  await own(options.to, builds);
  const placed: { name: string; width: number; kilobytes: number }[] = [];
  for (const { name, from, budget } of found.values()) {
    const { picture, width, bytes } = await within(from, BUDGETS[budget]);
    const file = join(options.to, `${name}.png`);
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, picture);
    placed.push({ name, width, kilobytes: Math.ceil(bytes / 1000) });
  }
  return placed;
}

/** The folder belongs to one build, so that pictures of one game never lie among those of the other. */
async function own(to: string, builds: readonly BuildIdentity[]): Promise<void> {
  const [first] = builds;
  if (first === undefined) throw new Error("Name a run of models or pictures.");
  const path = join(to, OWNER);
  let before: BuildIdentity | null = null;
  try {
    before = JSON.parse(await readFile(path, "utf8")) as BuildIdentity;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }
  const other = [before ?? first, ...builds].find((build) => !isDeepStrictEqual(build, first));
  if (other !== undefined || (before !== null && !isDeepStrictEqual(before, first)))
    throw new Error(`${to} would hold pictures of two builds. Take a folder for each.`);
  await mkdir(to, { recursive: true });
  await writeFile(path, `${JSON.stringify(first, null, 2)}\n`);
}

/** Makes a picture smaller until what the site serves of it keeps to the budget. */
async function within(
  from: string,
  { width: most, kilobytes }: { width: number; kilobytes: number },
) {
  const { width: given } = await sharp(from).metadata();
  for (let width = Math.min(most, given); ; width = Math.round(width * 0.85)) {
    const picture = await sharp(from).resize({ width }).png().toBuffer();
    const { byteLength: bytes } = await sharp(picture).webp(SERVED).toBuffer();
    if (bytes <= kilobytes * 1000 || width < 200) return { picture, width, bytes };
  }
}

/** Reads which shot stands where. */
export function parseChosen(value: unknown): Record<string, string> {
  if (!isRecord(value)) throw new Error("The choice must be an object.");
  return Object.fromEntries(
    Object.entries(value).map(([name, shot]) => [name, requireString(shot, name)]),
  );
}
