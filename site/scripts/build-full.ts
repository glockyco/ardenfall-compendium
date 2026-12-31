// Builds the full compendium, which holds data that isn't public. Never publish its output without
// a password in front of it.
//
//   bun run --cwd site build:full <documents> <images> [output]
//
// <documents> is what pipeline/src/publish.ts wrote, <images> the `images` folder of the snapshot
// behind it. The output is snapshots/site unless
// another folder is named, because Git and the linters ignore everything in snapshots.
import { existsSync } from "node:fs";
import { appendFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { compare } from "./compare.ts";
import { unanswered } from "./questions.ts";
import { releaseOf } from "./release.ts";

const [documents, images, output = join(import.meta.dirname, "../../snapshots/site"), ...rest] =
  Bun.argv.slice(2);
if (!documents || !images || rest.length > 0) {
  throw new Error("usage: build:full <documents> <images> [output]");
}
for (const folder of [join(documents, "items"), images]) {
  if (!existsSync(folder)) throw new Error(`there is no folder ${resolve(folder)}`);
}
const site = join(import.meta.dirname, "..");
const target = resolve(output);
// wrangler.toml publishes this folder without a password.
if (target === join(site, "build")) throw new Error(`${target} is the folder of the public site`);
const code = await Bun.spawn(["bunx", "vite", "build"], {
  cwd: site,
  stdio: ["inherit", "inherit", "inherit"],
  env: {
    ...process.env,
    COMPENDIUM_DOCUMENTS: resolve(documents),
    COMPENDIUM_IMAGES: resolve(images),
    COMPENDIUM_OUTPUT: target,
  },
}).exited;
if (code !== 0) process.exit(code);
// Search engines must skip the data files of a protected site too, and those can't carry a meta tag.
if (releaseOf(resolve(documents)).audience === "protected")
  await appendFile(join(target, "_headers"), "\n/*\n  X-Robots-Tag: noindex\n");

const found = await compare(target, resolve(documents));
if (found.length > 0) {
  console.error(found.slice(0, 60).join("\n"));
  console.error(`${found.length} differences between the site and ${documents}`);
  process.exit(1);
}

// The documents of the tests lie in this folder, and their invented names answer no question of a player.
const isInvented = resolve(documents).startsWith(join(site, "/"));
const lost = isInvented ? [] : unanswered(await Bun.file(join(target, "search.json")).json());
if (lost.length > 0) {
  console.error(lost.join("\n"));
  console.error(`${lost.length} words of players no longer lead to their answer`);
  process.exit(1);
}
