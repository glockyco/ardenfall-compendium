import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";
import { photosFolder } from "./documents.server.ts";
import { slots, type Photo, type Photos, type Slot } from "./photos.ts";

// The pictures lie beside the documents as `photos/<folder>/<address>/<slot>.png`, or as .jpg or .webp. A page
// shows only those of its own address, so a missing one never turns into the picture of someone else.
const folders = { person: "people", creature: "creatures", place: "places", item: "items" };
export type PhotoKind = keyof typeof folders;

const widths = [160, 320, 480, 640, 1120, 1920];
const under = (folder: string) =>
  existsSync(folder) ? readdirSync(folder).filter((name) => !name.startsWith(".")) : [];

/** Each file of the site with its source and its width. */
export const photoFiles = new Map<string, { source: string; width: number }>();
const found = new Map<string, Photos>();
for (const folder of Object.values(folders))
  for (const address of under(join(photosFolder, folder))) {
    const own: Photos = {};
    for (const file of under(join(photosFolder, folder, address))) {
      const source = join(photosFolder, folder, address, file);
      const [slot, ending] = file.split(".") as [Slot, string];
      if (!slots.includes(slot) || !/^(?:png|jpg|webp)$/.test(ending))
        throw new Error(`${source} fits no slot for a picture`);
      own[slot] = await read(source, `/photos/${folder}/${address}/${slot}`);
      if (slot === "scene" && folder === folders.place) {
        const sky = await skyOf(source);
        if (sky > 0) own[slot].sky = sky;
      }
      if (slot === "cutout" && folder === folders.creature) own[slot].lift = await liftOf(source);
    }
    found.set(`${folder}/${address}`, own);
  }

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

/** Brings the mean light of what isn't transparent up to that of most figures, as far as its colors allow. */
async function liftOf(source: string): Promise<number> {
  const { channels } = await sharp(source).ensureAlpha().stats();
  const [red, green, blue, alpha] = channels.map(({ mean }) => mean) as [number, number, number, number]; // prettier-ignore
  const light = (0.2126 * red + 0.7152 * green + 0.0722 * blue) / (alpha / 255);
  return Math.round(Math.min(1.5, Math.max(1, 115 / light)) * 100) / 100;
}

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

/** The pictures of someone or something. A slot without a picture is missing. */
export const photosOf = (kind: PhotoKind, address: string): Photos =>
  found.get(`${folders[kind]}/${address}`) ?? {};
