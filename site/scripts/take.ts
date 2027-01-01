// Puts a publication of the game with its pictures into `game-data`, from which the site is built.
//
//   bun run --cwd site take <documents> <images> <photos>
//
// <documents> is what pipeline/src/publish.ts wrote, <images> the `images` folder of the snapshot behind it and <photos>
// the chosen pictures, with a folder for each kind of page. The old folder stays until the new one makes a whole site.
import { existsSync } from "node:fs";
import { cp, mkdir, readdir, readFile, rename, rm } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import sharp from "sharp";
import { type BuildIdentity, fingerprint } from "../../pipeline/src/snapshot/identity.ts";
import { buildRelease, drawSite } from "./build.ts";
import { drawingsIn, gameData, unusedPhotos } from "./gamedata.ts";
import { releaseOf } from "./release.ts";

const [documents, images, photos, ...rest] = Bun.argv.slice(2);
if (!documents || !images || !photos || rest.length > 0)
  throw new Error("usage: take <documents> <images> <photos>");
const owner = JSON.parse(await readFile(join(photos, ".build.json"), "utf8")) as BuildIdentity;
if (fingerprint(owner) !== releaseOf(documents).build)
  throw new Error(`${photos} shows another game build than ${documents}`);

const pictures: string[] = [];
for (const kind of await readdir(photos)) {
  if (kind.startsWith(".")) continue;
  for (const address of await readdir(join(photos, kind)))
    for (const file of await readdir(join(photos, kind, address)))
      if (!file.startsWith(".")) pictures.push(join(kind, address, file));
}
// A page would only look poorer without its picture, and nobody would notice.
const nameOf = (file: string) => file.replace(/\.\w+$/, "");
/** Whether the game still has what a picture shows. A kind of items, a race or a tile of the menu has no document. */
function isStill(file: string): boolean {
  const [kind = "", address = ""] = file.split("/");
  return !existsSync(join(documents!, kind)) || existsSync(join(documents!, kind, `${address}.json`)); // prettier-ignore
}
const placed = new Set(pictures.map(nameOf));
const known = existsSync(gameData) ? await readdir(join(gameData, "photos"), { recursive: true }) : []; // prettier-ignore
const lost = known.filter((file) => /\.\w+$/.test(file) && !placed.has(nameOf(file)) && isStill(file)); // prettier-ignore
if (lost.length > 0)
  throw new Error(
    `${photos} lacks pictures that the site has: ${lost.join(", ")}. Place them there, or delete those from game-data/photos that should go.`,
  );

const site = join(import.meta.dirname, "..");
const fresh = join(site, ".svelte-kit/game-data");
const build = join(site, ".svelte-kit/taken");
await rm(fresh, { recursive: true, force: true });
// What someone looked at before can stand among the documents as a link to the pictures.
await cp(documents, fresh, { recursive: true, filter: (path) => resolve(path) !== resolve(documents, "photos") }); // prettier-ignore

/** A few at a time, because each takes a processor. */
async function each<T>(all: Iterable<T>, work: (one: T) => Promise<unknown>) {
  const left = Iterator.from(all);
  await Promise.all(Array.from({ length: 8 }, async () => { for (const one of left) await work(one); })); // prettier-ignore
}

await mkdir(join(fresh, "images"));
const drawings = await drawingsIn(fresh);
// No larger than the site shows them. A picture in a book stands larger than an icon.
await each(drawings, ([sha256, isInBook]) => {
  const size = isInBook ? 1000 : 192;
  return sharp(join(images, `${sha256}.png`))
    .resize(size, size, { fit: "inside", withoutEnlargement: true })
    .png({ compressionLevel: 9 })
    .toFile(join(fresh, "images", `${sha256}.png`));
});

await each(pictures, async (file) => {
  const [from, to] = [join(photos, file), join(fresh, "photos", file)];
  await mkdir(dirname(to), { recursive: true });
  // Films, and pictures that a script made at the size in which the site shows them.
  if (!file.endsWith(".png")) return cp(from, to, { dereference: true });
  // Every view can fill the width of the page.
  const width = /\/cutout\.png$/.test(file) ? 960 : 1920;
  return sharp(from)
    .resize({ width, withoutEnlargement: true })
    .webp({ quality: 85 })
    .toFile(to.replace(/\.png$/, ".webp"));
});

// Only a build knows which pictures a page shows.
const parts = { documents: fresh, images: join(fresh, "images"), output: build, isPublic: true };
await drawSite(parts);
const unused = await unusedPhotos(fresh, build);
for (const file of unused) await rm(join(fresh, "photos", file));
await buildRelease(parts);

await rm(gameData, { recursive: true, force: true });
await rename(fresh, gameData);
console.warn(`${drawings.size} drawings and ${pictures.length - unused.length} pictures and films`);
if (unused.length > 0) console.warn(`No page shows ${unused.length} others: ${unused.join(", ")}`);
