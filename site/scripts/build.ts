// Builds the site and checks what it built.
//
//   bun run --cwd site build                                             everyone's site from `game-data`, into `build`
//   bun run --cwd site build --protected                                 the same for the preview behind a password
//   bun run --cwd site build <documents> <images> <output> [--protected] another publication, to look at it
//
// <documents> is what pipeline/src/publish.ts wrote, with the pictures as `photos` in it. <images> is the `images` folder
// of the snapshot behind it.
import { existsSync } from "node:fs";
import { appendFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { compare } from "./compare.ts";
import { gameData, misfits } from "./gamedata.ts";
import { unanswered } from "./questions.ts";
import { strayRedirects } from "./redirects.ts";
import { undecided } from "./things.ts";

const site = join(import.meta.dirname, "..");
/** `live/wrangler.toml` and `preview/wrangler.toml` publish these folders. */
export const publicBuild = join(site, "build");
export const protectedBuild = join(site, ".svelte-kit/preview");

interface Parts {
  documents: string;
  images: string;
  output: string;
  /** Whether it is for everyone. Search engines stay away from the other one, and it has no links for reports. */
  isPublic: boolean;
}
/** Lets Vite build a site. */
export async function drawSite({ documents, images, output, isPublic }: Parts) {
  for (const folder of [join(documents, "items"), images])
    if (!existsSync(folder)) throw new Error(`there is no folder ${resolve(folder)}`);
  const code = await Bun.spawn(["bunx", "vite", "build"], {
    cwd: site,
    stdio: ["inherit", "inherit", "inherit"],
    env: {
      ...process.env,
      COMPENDIUM_DOCUMENTS: resolve(documents),
      COMPENDIUM_IMAGES: resolve(images),
      COMPENDIUM_OUTPUT: resolve(output),
      COMPENDIUM_AUDIENCE: isPublic ? "public" : "protected",
    },
  }).exited;
  if (code !== 0) throw new Error("the site doesn't build");
  // Search engines must skip the data files of a protected site too, and those can't carry a meta tag.
  if (!isPublic) await appendFile(join(output, "_headers"), "\n/*\n  X-Robots-Tag: noindex\n");
}

/** Builds a site and stops when a reader would meet a fault in it. */
export async function buildSite(parts: Parts) {
  await drawSite(parts);
  refuse(await compare(parts.output, parts.documents, parts.isPublic));
}
/** The same for documents of the game. The invented ones answer no question of a player and hold no world. */
async function buildGame(parts: Parts) {
  await buildSite(parts);
  refuse([
    ...unanswered(await Bun.file(join(parts.output, "search.json")).json()),
    ...(await undecided(parts.output, parts.documents)),
  ]);
}
/** The same for a folder that holds a release: nothing in it may be missing or left over, and old addresses still lead here. */
export async function buildRelease(parts: Parts) {
  await buildGame(parts);
  refuse([
    ...(await misfits(parts.documents, parts.output)),
    ...(await strayRedirects(parts.output)),
  ]);
}
function refuse(found: readonly string[]) {
  if (found.length > 0)
    throw new Error(`${found.slice(0, 60).join("\n")}\n${found.length} faults of the site`);
}

if (import.meta.main) {
  const given = Bun.argv.slice(2);
  const isPublic = !given.includes("--protected");
  const folders = given.filter((one) => one !== "--protected");
  const [documents, images, output] = folders;
  if (folders.some((one) => one.startsWith("-")) || (folders.length !== 0 && folders.length !== 3))
    throw new Error("usage: build [<documents> <images> <output>] [--protected]");
  if (documents && images && output) {
    if ([publicBuild, protectedBuild].includes(resolve(output)))
      throw new Error(`${output} can be published, so only the site from game-data goes there`);
    await buildGame({ documents, images, output, isPublic });
  } else
    await buildRelease({
      documents: gameData,
      images: join(gameData, "images"),
      output: isPublic ? publicBuild : protectedBuild,
      isPublic,
    });
}
