import { lstatSync, readdirSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";
import { gallery, photosFolder } from "./documents.server.ts";
import { slots, type Clip, type Photo, type Photos, type Slot } from "./photos.ts";

// The pictures lie beside the documents as `photos/<folder>/<address>/<slot>.png`, or as .jpg or .webp. A page
// shows only those of its own address, so a missing one never turns into the picture of someone else. A spell can
// also have a clip, as `cast.webm` and `cast.mp4`.
const folders = {
  person: "people",
  creature: "creatures",
  place: "places",
  item: "items",
  spell: "spells",
  race: "races",
  faction: "factions",
  kind: "kinds",
  menu: "menu",
  guess: "guesses",
  gallery: "gallery",
};
export type PhotoKind = keyof typeof folders;

/** The shape of a wallpaper for a tall phone, and the height below which it has too few pixels for one. */
const PHONE = 9 / 19.5;
const LEAST = 1600;
const widths = [160, 320, 480, 640, 1120, 1920];
/** A folder that isn't there has no pictures. One whose link leads nowhere has lost them, and reading it fails. */
const under = (folder: string) =>
  lstatSync(folder, { throwIfNoEntry: false })
    ? readdirSync(folder).filter((name) => !name.startsWith("."))
    : [];

/** Each file of the site with its source, and the width of a picture. A clip has none. */
export const photoFiles = new Map<string, PhotoFile>();
interface PhotoFile {
  source: string;
  width?: number;
  /** A file to keep, as every system reads it: all of the picture or an upright part of it, from so far left. */
  keep?: { width: number; height: number; left: number };
}
const found = new Map<string, Photos>();
const clips = new Map<string, Clip>();
const veils = new Map<Photo, number>();
/** The pictures of single steps, by `<address of the quest>/<name>`. */
const ofQuests = new Map<string, Photo>();
/** Views of single spots in a place, by `places/<address>/<name>`. */
const views = new Map<string, Photo>();
/** What the pixels of a picture tell is added to it while the next one is read. */
const measured: Promise<void>[] = [];
/** The icon of each achievement and the pictures of its guide, in the same way. */
const ofAchievements = new Map<string, Photo>();
for (const [folder, own] of [
  ["quests", ofQuests],
  ["achievements", ofAchievements],
] as const)
  // prettier-ignore
  for (const address of under(join(photosFolder, folder)))
    for (const file of under(join(photosFolder, folder, address))) {
      const name = file.split(".")[0]!;
      const source = join(photosFolder, folder, address, file);
      own.set(`${address}/${name}`, await read(source, `/photos/${folder}/${address}/${name}`));
    }
for (const folder of Object.values(folders))
  for (const address of under(join(photosFolder, folder))) {
    const own: Photos = {};
    const files = under(join(photosFolder, folder, address));
    const isClip = (file: string) => folder === folders.spell && /^cast\.(?:webm|mp4)$/.test(file);
    const parts = files.filter(isClip);
    if (parts.length === 1)
      throw new Error(`${folder}/${address} has only ${parts[0]} of its clip`);
    if (parts.length > 0) {
      const clip = { webm: `/photos/${folder}/${address}/cast.webm`, mp4: `/photos/${folder}/${address}/cast.mp4` }; // prettier-ignore
      for (const url of Object.values(clip))
        photoFiles.set(url, { source: join(photosFolder, url.slice("/photos/".length)) });
      clips.set(address, clip);
    }
    for (const file of files) {
      if (isClip(file)) continue;
      const source = join(photosFolder, folder, address, file);
      const [slot, ending] = file.split(".") as [Slot, string];
      if (folder === folders.place && !slots.includes(slot)) {
        views.set(`${folder}/${address}/${slot}`, await read(source, `/photos/${folder}/${address}/${slot}`)); // prettier-ignore
        continue;
      }
      if (!slots.includes(slot) || !/^(?:png|jpg|webp|avif)$/.test(ending))
        throw new Error(`${source} fits no slot for a picture`);
      const photo = await read(source, `/photos/${folder}/${address}/${slot}`);
      own[slot] = photo;
      if (folder === folders.gallery) keepable(address, source, photo);
      if (slot === "scene" && folder === folders.place)
        measured.push(skyOf(source).then((sky) => void (sky > 0 && (photo.sky = sky))));
      if (slot === "scene" && (folder === folders.creature || folder === folders.place))
        measured.push(veilOf(source).then((veil) => void veils.set(photo, veil)));
      if (slot === "cutout" && folder === folders.creature)
        measured.push(liftOf(source, 115, 1.5).then((lift) => void (photo.lift = lift)));
      // The sun of a thing is lighter than the page, and a blade is only a few points wide there.
      if (slot === "cutout" && folder === folders.item)
        measured.push(liftOf(source, 200, 2).then((lift) => void (photo.lift = lift)));
    }
    found.set(`${folder}/${address}`, own);
  }
await Promise.all(measured);

async function read(source: string, path: string): Promise<Photo> {
  const { width, height } = await sharp(source).metadata();
  const largest = Math.min(width, widths.at(-1)!);
  const urls = [...widths.filter((each) => each < largest), largest].map((each) => {
    const url = `${path}-${each}.avif`;
    photoFiles.set(url, { source, width: each });
    return [url, each] as const;
  });
  const [src] = urls.find(([, each]) => each >= 960) ?? urls.at(-1)!;
  return { src, srcset: urls.map(([url, each]) => `${url} ${each}w`).join(", "), width, height };
}

/** The mean of each channel, the last one of which is alpha. */
function meansOf(pixels: Uint8Array): [number, number, number, number] {
  let [red, green, blue, alpha] = [0, 0, 0, 0];
  for (let at = 0; at < pixels.length; at += 4) {
    red += pixels[at]!;
    green += pixels[at + 1]!;
    blue += pixels[at + 2]!;
    alpha += pixels[at + 3]!;
  }
  const count = pixels.length / 4;
  return [red / count, green / count, blue / count, alpha / count];
}

/** Brings the mean light of what isn't transparent up to `target`, as far as its colors allow. */
async function liftOf(source: string, target: number, most: number): Promise<number> {
  // `stats` of sharp calculates much more than this and takes seven times as long.
  const pixels = await sharp(source).ensureAlpha().raw().toBuffer();
  const [red, green, blue, alpha] = meansOf(pixels);
  const light = (0.2126 * red + 0.7152 * green + 0.0722 * blue) / (alpha / 255);
  return Math.round(Math.min(most, Math.max(1, target / light)) * 100) / 100;
}

/**
 * The least veil that keeps small words readable on the lightest spot behind them. The numbers are those of
 * `CreatureHero`: the light of the picture, the violet over it and the colour of the veil.
 */
async function veilOf(source: string): Promise<number> {
  const [width, height] = [480, 270];
  const { data, info } = await sharp(source).resize(width, height, { fit: "fill" }).removeAlpha().raw().toBuffer({ resolveWithObject: true }); // prettier-ignore
  const evening = [44, 16, 48];
  const dark = [34, 12, 16];
  const linear = (value: number) => (value <= 10 ? value / 3295 : ((value / 255 + 0.055) / 1.055) ** 2.4); // prettier-ignore
  const light = (color: readonly number[]) => 0.2126 * linear(color[0]!) + 0.7152 * linear(color[1]!) + 0.0722 * linear(color[2]!); // prettier-ignore
  const spots: number[][] = [];
  for (let at = 0; at < width * height; at++) {
    const x = (at % width) / width;
    if (x > 0.3 && x < 0.7) continue;
    const start = at * info.channels;
    spots.push([0, 1, 2].map((part) => data[start + part]! * 0.75 * 0.8 + evening[part]! * 0.2));
  }
  const lightest = spots.reduce((most, spot) => (light(spot) > light(most) ? spot : most));
  // The soft ink of the labels on it, just above the 4.5 to 1 that small text needs.
  const most = (light([223, 191, 176]) + 0.05) / 4.6 - 0.05;
  for (let veil = 0.1; veil < 0.7; veil += 0.01)
    if (light(lightest.map((value, part) => value * (1 - veil) + dark[part]! * veil)) <= most)
      return Math.round(veil * 100) / 100;
  return 0.7;
}
/** The picture as the background of a creature, with the veil that it needs. */
export const veiled = (photo: Photo): Photo => ({ ...photo, veil: veils.get(photo)! });

/** How many of the upper rows are white from side to side, as a part of the height. */
async function skyOf(source: string): Promise<number> {
  const [width, height] = [160, 90];
  const light = await sharp(source)
    .resize(width, height, { fit: "fill" })
    .greyscale()
    .raw()
    .toBuffer();
  const isWhite = (row: number) =>
    light.subarray(row * width, (row + 1) * width).filter((value) => value > 215).length >
    0.9 * width;
  let rows = 0;
  while (rows < height && isWhite(rows)) rows++;
  return Math.round((rows / height) * 100) / 100;
}

interface Wallpapers {
  desktop: string;
  /** Missing where the upright part would be too small. */
  phone?: string;
}
/** Lets a reader take a picture of the gallery with them. */
function keepable(address: string, source: string, { width, height }: Photo) {
  const url = (name: string) => `/photos/gallery/${address}/${name}.jpg`;
  photoFiles.set(url("desktop"), { source, keep: { width, height, left: 0 } });
  const middle = gallery.find((one) => one.address === address)?.middle;
  if (middle === undefined || height < LEAST) return;
  const upright = Math.round(height * PHONE);
  const left = Math.round(Math.min(width - upright, Math.max(0, middle * width - upright / 2)));
  photoFiles.set(url("phone"), { source, keep: { width: upright, height, left } });
}
export function wallpapersOf(address: string): Wallpapers {
  const phone = `/photos/gallery/${address}/phone.jpg`;
  return {
    desktop: `/photos/gallery/${address}/desktop.jpg`,
    ...(photoFiles.has(phone) && { phone }),
  };
}

/** What casting the spell looks like. */
export const clipOf = (spell: string): Clip | undefined => clips.get(spell);

/** A picture that belongs to a step of a quest. A text that names one can't do without it. */
export function questPhoto(address: string, name: string): Photo {
  const photo = ofQuests.get(`${address}/${name}`);
  if (!photo) throw new Error(`there is no picture "${name}" of the quest ${address}`);
  return photo;
}
export function achievementPhoto(address: string, name: string): Photo {
  const photo = ofAchievements.get(`${address}/${name}`);
  if (!photo) throw new Error(`there is no picture "${name}" of the achievement ${address}`);
  return photo;
}
/** A picture by its folder and name, such as `places/westford/mill`, for a text that can't do without it. */
export function namedPhoto(name: string): Photo {
  const photo = name.startsWith("quests/")
    ? ofQuests.get(name.slice("quests/".length))
    : views.get(name);
  if (!photo) throw new Error(`there is no picture "${name}"`);
  return photo;
}
/** The way into a place, seen from outside. */
export const entranceOf = (address: string): Photo | undefined =>
  views.get(`places/${address}/entrance`);
/** What stands at the head of a quest, when it has a picture of its own. */
export const questScene = (address: string): Photo | undefined => ofQuests.get(`${address}/scene`);

/** The pictures of someone or something. A slot without a picture is missing. */
export const photosOf = (kind: PhotoKind, address: string): Photos =>
  found.get(`${folders[kind]}/${address}`) ?? {};
