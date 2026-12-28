// Puts a public release of the Demo into the folder `demo`, from which `build` makes the public site.
//
//   bun run --cwd site take-demo <documents> <images> <photos>
//
// <documents> is what pipeline/src/publish.ts wrote for `public`, <images> the `images` folder of the snapshot
// behind it and <photos> what `controller place --public` wrote, with the pictures of the menu from
// `menu-pictures scripts/menu-demo.json <photos> <documents> <images> <captures>` in it.
import { existsSync } from "node:fs";
import { cp, mkdir, mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import sharp from "sharp";
import type {
  CharacterDocument,
  CreationDocument,
  FactionDocument,
  ItemDocument,
  SpellDocument,
  StateDocument,
} from "../../pipeline/src/publish/document.ts";
import { fingerprint, publicRefusal, type BuildIdentity } from "../../pipeline/src/snapshot/identity.ts"; // prettier-ignore
import { picturesOf } from "../src/lib/full/pictures.ts";
import { publicProblem, releaseOf } from "./release.ts";
import { cavernPath, islandsPath } from "../src/lib/guide/islands.ts";

const [documents, images, photos, ...rest] = Bun.argv.slice(2);
if (!documents || !images || !photos || rest.length > 0)
  throw new Error("usage: take-demo <documents> <images> <photos>");
const problem = publicProblem(documents);
if (problem) throw new Error(problem);
const owner = JSON.parse(await readFile(join(photos, ".build.json"), "utf8")) as BuildIdentity;
const refusal = publicRefusal(owner);
if (refusal) throw new Error(`${photos}: ${refusal}`);
if (fingerprint(owner) !== releaseOf(documents).build)
  throw new Error(`${photos} shows another game build than ${documents}`);

const demo = join(import.meta.dirname, "../demo");
/** `pictures.ts` and `achievements.ts` make these, and nobody places them. */
const drawn = ["quests", "achievements"];
/** Whether the Demo has what a picture shows. A kind of items has no document of its own, and neither has a race or the page of the floating islands. */
const isShown = (folder: string) =>
  /^(?:kinds|races)\//.test(folder) ||
  `/${folder}` === islandsPath ||
  `/${folder}` === cavernPath ||
  existsSync(join(documents, `${folder}.json`));
const lost = (await readdir(join(demo, "photos"), { recursive: true }).catch(() => []))
  .filter((file) => /\.(?:webp|webm|mp4)$/.test(file))
  .map((file) => file.replace(/\.webp$/, ".png"))
  // These stay as they are, below.
  .filter((file) => !drawn.some((folder) => file.startsWith(`${folder}/`)))
  .filter((file) => isShown(dirname(file)) && !existsSync(join(photos, file)));
if (lost.length > 0)
  throw new Error(
    `${photos} lacks pictures that the site has: ${lost.join(", ")}. Place them there, or delete those from demo/photos that should go.`,
  );
const kept = await mkdtemp(join(tmpdir(), "ardenfall-drawn-"));
for (const folder of drawn)
  await cp(join(demo, "photos", folder), join(kept, folder), { recursive: true });
await rm(demo, { recursive: true, force: true });
await cp(documents, demo, { recursive: true });
await cp(kept, join(demo, "photos"), { recursive: true });

const read = async <T>(kind: string) =>
  Promise.all(
    (await readdir(join(documents, kind))).map(
      async (file) => JSON.parse(await readFile(join(documents, kind, file), "utf8")) as T,
    ),
  );
const drawings = new Map<string, number>([
  ...(await read<ItemDocument>("items")).flatMap((item) =>
    [...picturesOf(item)].map(([url, sha256]): [string, number] => [
      sha256,
      /-[0-9a-f]{8}\.webp$/.test(url) ? 192 : 1000,
    ]),
  ),
  ...[
    ...(await read<SpellDocument>("spells")),
    ...(await read<FactionDocument>("factions")),
    ...(JSON.parse(await readFile(join(documents, "character.json"), "utf8")) as CharacterDocument).stats, // prettier-ignore
    ...(JSON.parse(await readFile(join(documents, "creation.json"), "utf8")) as CreationDocument).traits, // prettier-ignore
    ...(JSON.parse(await readFile(join(documents, "effects.json"), "utf8")) as StateDocument[]),
  ].flatMap(({ icon }) => (icon ? [[icon.sha256, 192] as const] : [])),
]);
await mkdir(join(demo, "images"));
// No larger than the site shows them. A picture in a book stands larger than an icon.
for (const [sha256, size] of drawings)
  await sharp(join(images, `${sha256}.png`))
    .resize(size, size, { fit: "inside", withoutEnlargement: true })
    .png({ compressionLevel: 9 })
    .toFile(join(demo, "images", `${sha256}.png`));

// The site reads the width of each picture and makes the smaller ones.
const taken: string[] = [];
for (const kind of ["items", "kinds", "people", "creatures", "places", "spells", "races"])
  for (const address of await readdir(join(photos, kind)).catch(() => [])) {
    if (!isShown(`${kind}/${address}`)) continue;
    for (const file of await readdir(join(photos, kind, address))) {
      if (/\.(?:webm|mp4)$/.test(file)) {
        await cp(join(photos, kind, address, file), join(demo, "photos", kind, address, file));
        continue;
      }
      if (!file.endsWith(".png")) continue;
      const target = join(demo, "photos", kind, address, file.replace(/\.png$/, ".webp"));
      await mkdir(dirname(target), { recursive: true });
      // Every view can fill the width of the page.
      const isScene = !/^cutout\b/.test(file);
      await sharp(join(photos, kind, address, file))
        .resize({ width: isScene ? 1920 : 960, withoutEnlargement: true })
        .webp({ quality: 85 })
        .toFile(target);
      taken.push(join(kind, address, file.replace(/\.png$/, "")));
    }
  }
// `menu-pictures` made these at the size in which the menu shows them.
await cp(join(photos, "menu"), join(demo, "photos/menu"), { recursive: true });
// The build makes only the pictures that a page shows. The others don't belong in the repository.
const site = join(import.meta.dirname, "..");
const env = {
  ...process.env,
  COMPENDIUM_DOCUMENTS: "",
  COMPENDIUM_IMAGES: "",
  COMPENDIUM_OUTPUT: "",
};
const code = await Bun.spawn(["bunx", "vite", "build"], { cwd: site, env, stdio: ["ignore", "ignore", "inherit"] }).exited; // prettier-ignore
if (code !== 0) throw new Error("the site doesn't build, so nobody knows which pictures it shows");
const built = (await readdir(join(site, "build/photos"), { recursive: true })).map((file) => file.replace(/-\d+\.avif$/, "")); // prettier-ignore
const unused = taken.filter((picture) => !built.includes(picture));
for (const picture of unused) await rm(join(demo, "photos", `${picture}.webp`));
console.warn(`${drawings.size} drawings and ${taken.length - unused.length} pictures. No page shows ${unused.length} others: ${unused.join(", ")}`); // prettier-ignore
