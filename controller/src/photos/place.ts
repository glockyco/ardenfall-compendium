import { copyFile, mkdir, stat, writeFile } from "node:fs/promises";
import { basename, dirname, join } from "node:path";
import sharp from "sharp";
import { isRecord, requireString } from "../values";
import { readClips } from "./clips";
import { goodPicture } from "./pick";
import { readRecord, sha256 } from "./record";
import type { Subject } from "./models";
import { readModels, type ModelPicture } from "./render";

/** The folders that the site reads beside its documents, see `site/src/lib/full/photos.server.ts`. */
const FOLDERS = {
  person: "people",
  creature: "creatures",
  place: "places",
  item: "items",
} as const;

/** A model alone is a cutout. A scene comes from the running game. */
type Slot = "scene" | "cutout";

/** The most that a visitor loads for one picture, in kilobytes, and the widest one it may have. */
export const BUDGETS: Record<Slot | "item", { width: number; kilobytes: number }> = {
  scene: { width: 2400, kilobytes: 450 },
  cutout: { width: 960, kilobytes: 120 },
  item: { width: 480, kilobytes: 40 },
};

/** What `photos.server.ts` serves. A budget only says something about the same encoding. */
const SERVED = { quality: 80 };
/** The most that a press on the button loads. The site serves a clip as it is. */
export const CLIP_KILOBYTES = 650;

export interface PlaceOptions {
  /** Folders of runs with models, the newest first. A good picture there replaces the same one of an older run. */
  models: readonly string[];
  /** Folders of runs with pictures from the game. */
  photos: readonly string[];
  /** Which picture stands where, picked by eye. The key is the place, such as `places/bisawa/scene`. */
  chosen: Readonly<Record<string, Chosen>>;
  /** Folders of filmed spells, each with a still and a clip in two formats. */
  clips?: readonly string[];
  /** The folder `photos` beside the documents. */
  to: string;
}

/**
 * A picture of the world is one shot of the game. It can be cut and made smaller. Nothing here joins
 * shots, calculates another light or makes a picture larger.
 */
export interface Chosen {
  shot: string;
  /** The folder of the run, where several have a shot of this name. Without it, the last run that has one counts. */
  run?: string;
  /** Left, top, width and height of the part to keep, in pixels of the shot. */
  cut?: Cut;
}
type Cut = readonly [left: number, top: number, width: number, height: number];
/** Where a chosen picture can stand. `entrance` shows an interior or a place under a dome from outside. */
const CHOSEN =
  /^(?:(?:people|creatures|places|items|quests|factions|guesses|gallery)\/[a-z0-9-]+\/scene|people\/[a-z0-9-]+\/spot|places\/[a-z0-9-]+\/entrance)$/;

interface Placed {
  /** Below the target, without an ending. */
  name: string;
  from: string;
  cut?: Cut | undefined;
  budget: keyof typeof BUDGETS | "whole";
}

/**
 * A model that stands for more pages than this says nothing about any of them, such as the one scroll. Weapons and
 * clothes have names of their own for an enchantment and still look like their model.
 */
const OWN_PAGES = 2;
const OWN_PAGES_WORN = 8;

/** Puts pictures where the site looks for them, as large as their budget allows, and says what each one costs. */
export async function placePictures(options: PlaceOptions) {
  const found = new Map<string, Placed>();
  const looks = new Map<string, { folder: string; entry: { subject: Subject } & ModelPicture }>();
  const pagesOf = new Map<string, Set<string>>();
  const notOnlyBooks = new Set<string>();
  for (const folder of options.models.toReversed()) {
    const record = await readModels(folder);
    if (record === null) throw new Error(`${folder} holds no record of models.`);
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
  const wanted = new Set(Object.values(options.chosen).map(({ shot }) => shot));
  for (const folder of options.photos) {
    const record = await readRecord(folder);
    if (record === null) throw new Error(`${folder} holds no record of pictures.`);
    for (const entry of record.pictures) {
      if ("failure" in entry || !wanted.has(entry.shot.name)) continue;
      // Whoever chose it has looked at it, and knows better than the checks.
      const chosen = { ...entry, problems: [] };
      const from = await goodPicture(folder, entry.shot.name, chosen);
      for (const key of [entry.shot.name, `${basename(folder)}/${entry.shot.name}`])
        shots.set(key, from);
    }
  }
  for (const [name, { shot, run, cut }] of Object.entries(options.chosen)) {
    if (!CHOSEN.test(name)) throw new Error(`"${name}" is no place for a picture.`);
    const from = shots.get(run === undefined ? shot : `${run}/${shot}`);
    if (from === undefined)
      throw new Error(`${run ?? "No run"} has ${run === undefined ? "the" : "no"} picture "${shot}" for ${name}.`); // prettier-ignore
    if (cut && name.startsWith("gallery/")) throw new Error(`${name} shows all of its shot.`);
    found.set(name, { name, from, cut, budget: name.startsWith("gallery/") ? "whole" : "scene" });
  }

  const films = new Map<string, { from: string; to: string }>();
  for (const folder of options.clips ?? []) {
    const spells = await readClips(folder);
    for (const { address, still, clips } of spells) {
      const page = `spells/${address}`;
      if (found.has(`${page}/scene`)) throw new Error(`Two runs have a clip of ${address}.`);
      for (const { file, sha256: known } of [still, ...clips])
        if ((await sha256(join(folder, file))) !== known)
          throw new Error(`${join(folder, file)} is not what was filmed.`);
      found.set(`${page}/scene`, { name: `${page}/scene`, from: join(folder, still.file), budget: "scene" }); // prettier-ignore
      for (const { file, ending } of clips) {
        const from = join(folder, file);
        const kilobytes = Math.ceil((await stat(from)).size / 1000);
        if (kilobytes > CLIP_KILOBYTES) throw new Error(`${from} has ${kilobytes} KB, more than ${CLIP_KILOBYTES}.`); // prettier-ignore
        films.set(`${page}/cast.${ending}`, { from, to: join(options.to, `${page}/cast.${ending}`) }); // prettier-ignore
      }
    }
  }
  const placed: { name: string; width: number; kilobytes: number }[] = [];
  for (const { name, from, cut, budget } of found.values()) {
    if (budget === "whole") {
      // A reader can take it as a wallpaper, so it keeps all of its pixels. The site makes the smaller ones from it.
      const file = join(options.to, `${name}.avif`);
      await mkdir(dirname(file), { recursive: true });
      const { width, size } = await sharp(from).avif({ quality: 55, effort: 4 }).toFile(file);
      placed.push({ name, width, kilobytes: Math.ceil(size / 1000) });
      continue;
    }
    const { picture, width, bytes } = await within(from, BUDGETS[budget], cut);
    const file = join(options.to, `${name}.png`);
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, picture);
    placed.push({ name, width, kilobytes: Math.ceil(bytes / 1000) });
  }
  for (const { from, to } of films.values()) {
    await mkdir(dirname(to), { recursive: true });
    await copyFile(from, to);
  }
  return placed;
}

/** Makes a picture smaller until what the site serves of it keeps to the budget. */
async function within(
  from: string,
  { width: most, kilobytes }: { width: number; kilobytes: number },
  cut: Cut | undefined,
) {
  const { width: whole } = await sharp(from).metadata();
  const [left, top, given, height] = cut ?? [0, 0, whole, 0];
  const part = () => (cut ? sharp(from).extract({ left, top, width: given, height }) : sharp(from));
  for (let width = Math.min(most, given); ; width = Math.round(width * 0.85)) {
    const picture = await part().resize({ width }).png().toBuffer();
    const { byteLength: bytes } = await sharp(picture).webp(SERVED).toBuffer();
    if (bytes <= kilobytes * 1000 || width < 200) return { picture, width, bytes };
  }
}

/** Reads which shot stands where. */
export function parseChosen(value: unknown): Record<string, Chosen> {
  if (!isRecord(value)) throw new Error("The choice must be an object.");
  return Object.fromEntries(
    Object.entries(value).map(([name, each]) => [name, chosenOf(name, each)]),
  );
}

/** The name of a shot alone, or with its run and the part of it to keep. */
function chosenOf(name: string, value: unknown): Chosen {
  if (!isRecord(value)) return { shot: requireString(value, name) };
  const { shot, run, cut, ...others } = value;
  const [other] = Object.keys(others);
  if (other !== undefined) throw new Error(`${name} has "${other}", which nothing reads.`);
  if (cut !== undefined && !(Array.isArray(cut) && cut.length === 4 && cut.every(Number.isInteger)))
    throw new Error(`The cut of ${name} needs four whole numbers.`);
  return {
    shot: requireString(shot, name),
    ...(run === undefined ? {} : { run: requireString(run, name) }),
    ...(cut === undefined ? {} : { cut: cut as unknown as Cut }),
  };
}
