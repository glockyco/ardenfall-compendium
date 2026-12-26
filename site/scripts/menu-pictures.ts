// Makes the pictures of the menu from pictures of the game that someone chose by eye.
//
//   bun run --cwd site menu-pictures <recipe.json> <photos> <documents> <images> [captures]
//
// The recipe names what stands for each entry. A file in it lies in <photos>, or in [captures] when it starts with
// "captures/", and is named without its ending. The result goes to <photos>/menu, from which the site and `take-demo` take it. The recipe of the
// Demo is menu-demo.json beside this file. The one of the full game names what only it has, so it stays out of Git.
import { existsSync } from "node:fs";
import { mkdir, readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import sharp, { type OverlayOptions } from "sharp";
import type { CharacterDocument, SpellDocument } from "../../pipeline/src/publish/document.ts"; // prettier-ignore

interface Recipe {
  /**
   * A landscape. `part` is what to keep of it as left, top, width and height between 0 and 1. `dusk`, from 0 to 1,
   * colours a white sky, which would be brighter than whoever stands before it.
   */
  scene?: { from: string; part?: [number, number, number, number]; light?: number; dusk?: number };
  /** One figure or thing, or three with the most important one in the middle. */
  figure?: string;
  people?: [string, string, string];
  things?: [string, string, string];
  /** The names of a large and four small symbols, of attributes, skills or spells. */
  symbols?: [string, string, string, string, string];
}

const [recipeFile, photos, documents, images, captures, ...rest] = Bun.argv.slice(2);
if (!recipeFile || !photos || !documents || !images || rest.length > 0)
  throw new Error("usage: menu-pictures <recipe.json> <photos> <documents> <images> [captures]");
const recipes = JSON.parse(await readFile(recipeFile, "utf8")) as Record<string, Recipe>;

function fileOf(name: string): string {
  const isCapture = name.startsWith("captures/");
  if (isCapture && !captures) throw new Error(`${name} needs the folder of the captures`);
  const path = isCapture ? join(captures!, name.slice("captures/".length)) : join(photos!, name);
  const file = ["png", "webp", "jpg"].map((ending) => `${path}.${ending}`).find(existsSync);
  if (!file) throw new Error(`there is no picture ${path}`);
  return file;
}
/** The figure without the empty space around it, inside a box. */
const figure = (name: string, width: number, height: number, turn = 0) =>
  sharp(fileOf(name))
    .trim()
    .toBuffer()
    .then((found) =>
      sharp(found)
        .resize(width, height, { fit: "inside" })
        .rotate(turn, { background: "#0000" })
        .png()
        .toBuffer({ resolveWithObject: true }),
    );
/** Puts pictures on a transparent ground that is as large as they need. */
async function together(
  parts: { input: Buffer; left: number; top: number; width: number; height: number }[],
) {
  const [west, north] = [Math.min(...parts.map(({ left }) => left)), Math.min(...parts.map(({ top }) => top))]; // prettier-ignore
  const width = Math.max(...parts.map((part) => part.left + part.width)) - west;
  const height = Math.max(...parts.map((part) => part.top + part.height)) - north;
  const layers: OverlayOptions[] = parts.map(({ input, left, top }) => ({ input, left: left - west, top: top - north })); // prettier-ignore
  return sharp({ create: { width, height, channels: 4, background: "#0000" } }).composite(layers);
}
/** Pictures side by side on one ground, each by its middle. The last one lies on top. */
async function standing(
  parts: [name: string, middle: number, width: number, height: number, turn?: number][],
) {
  return together(
    await Promise.all(
      parts.map(async ([name, middle, width, height, turn]) => {
        const { data, info } = await figure(name, width, height, turn);
        return { input: data, left: Math.round(middle - info.width / 2), top: -info.height, width: info.width, height: info.height }; // prettier-ignore
      }),
    ),
  );
}

const { stats } = JSON.parse(
  await readFile(join(documents, "character.json"), "utf8"),
) as CharacterDocument;
async function iconOf(name: string): Promise<NonNullable<SpellDocument["icon"]>> {
  const icon =
    stats.find(({ address }) => address === name)?.icon ??
    (JSON.parse(await readFile(join(documents!, "spells", `${name}.json`), "utf8")) as SpellDocument).icon; // prettier-ignore
  if (!icon) throw new Error(`the documents hold no symbol of ${name}`);
  return icon;
}
async function symbol(name: string, size: number) {
  const { sha256, tint } = await iconOf(name);
  const [red, green, blue] = [1, 3, 5].map((at) => parseInt((tint ?? "#ffffffff").slice(at, at + 2), 16) / 255) as [number, number, number]; // prettier-ignore
  return sharp(join(images!, `${sha256}.png`))
    .ensureAlpha()
    .resize(size, size, { fit: "contain", background: "#0000" })
    .linear([red, green, blue, 1], [0, 0, 0, 0])
    .png()
    .toBuffer();
}
/** Where the symbols stand, with the large one first. */
const spots = [[0, 0, 420], [-400, -150, 230], [400, -150, 230], [-360, 150, 230], [360, 150, 230]] as const; // prettier-ignore

for (const [id, recipe] of Object.entries(recipes)) {
  const folder = join(photos, "menu", id);
  await rm(folder, { recursive: true, force: true });
  await mkdir(folder, { recursive: true });
  if (recipe.scene) {
    const { from, part = [0, 0, 1, 1], light = 1, dusk = 0 } = recipe.scene;
    const source = sharp(fileOf(from));
    const { width, height } = await source.metadata();
    const [left, top, wide, high] = part;
    const kept = await source
      .extract({
        left: Math.floor(left * width),
        top: Math.floor(top * height),
        width: Math.floor(wide * width),
        height: Math.floor(high * height),
      }) // prettier-ignore
      .resize({ width: 1120, withoutEnlargement: true })
      .modulate({ brightness: light })
      .toBuffer({ resolveWithObject: true });
    const tone = (color: number[]) => `rgb(${color.map((value) => Math.round(255 - (255 - value) * dusk)).join()})`; // prettier-ignore
    const sky = `<svg xmlns="http://www.w3.org/2000/svg" width="${kept.info.width}" height="${kept.info.height}"><linearGradient id="a" x2="0" y2="1"><stop stop-color="${tone([138, 90, 114])}"/><stop offset=".45" stop-color="${tone([185, 143, 152])}"/><stop offset=".8" stop-color="#fff"/></linearGradient><rect width="100%" height="100%" fill="url(#a)"/></svg>`; // prettier-ignore
    await sharp(kept.data)
      .composite([{ input: Buffer.from(sky), blend: "multiply" }])
      .webp({ quality: 88 })
      .toFile(join(folder, "scene.webp"));
  }
  const cutout =
    recipe.figure !== undefined
      ? sharp((await figure(recipe.figure, 960, 960)).data)
      : recipe.people
        ? // Those on the sides stand a little behind.
          await standing([
            [recipe.people[0], -210, 600, 660],
            [recipe.people[2], 210, 600, 660],
            [recipe.people[1], 0, 700, 760],
          ])
        : recipe.things
          ? await standing([
              [recipe.things[0], -300, 300, 560, -10],
              [recipe.things[1], 0, 640, 600],
              [recipe.things[2], 290, 380, 360],
            ])
          : recipe.symbols &&
            (await together(
              await Promise.all(
                recipe.symbols.map(async (name, at) => {
                  const [x, y, size] = spots[at]!;
                  return { input: await symbol(name, size), left: x - size / 2, top: y - size / 2, width: size, height: size }; // prettier-ignore
                }),
              ),
            ));
  if (cutout) await cutout.webp({ quality: 88 }).toFile(join(folder, "cutout.webp"));
}
console.warn(`${Object.keys(recipes).length} entries in ${join(photos, "menu")}`);
