#!/usr/bin/env bun
// Keeps a copy of the installed game, because Steam deletes a version when it installs the next one. An export of that
// version can then be repeated, and a question about it can still be answered from its files.
//
//   bun run game:keep [--measure]
//
// The copy goes to `games/<version>-<hash of the assembly>` in the output folder, without BepInEx and what else we put
// into the game. --measure only says how large it would be and how much space is free.
import { constants } from "node:fs";
import { copyFile, mkdir, readdir, readFile, rename, rm, stat, statfs } from "node:fs/promises";
import { basename, dirname, join, relative, resolve } from "node:path";
import { parseArgs } from "node:util";

/** What BepInEx, our pictures and an old setting have added to the folder. */
const NOT_THE_GAME = new Set([
  "BepInEx",
  "winhttp.dll",
  "doorstop_config.ini",
  ".doorstop_version",
  "changelog.txt",
  "capture",
  "buildsettings.txt.bak",
]);
const GIGABYTE = 1e9;
/** Stays free after the copy. macOS needs room for its swap, and an export for its files. */
const RESERVE = 30 * GIGABYTE;
/** `StateFlags` of an app that Steam has installed completely and isn't changing. */
const INSTALLED = "4";

const { values } = parseArgs({
  args: Bun.argv.slice(2),
  options: {
    game: { type: "string" },
    output: { type: "string" },
    measure: { type: "boolean", default: false },
  },
});
if (values.game === undefined || values.output === undefined)
  throw new Error("--game and --output are required");
const game = resolve(values.game);

await requireWholeInstall(game);
const name = await nameOf(game);
const files = await filesOf(game);
const size = files.reduce((sum, file) => sum + file.size, 0);
const target = join(resolve(values.output), "games", name);
await mkdir(dirname(target), { recursive: true });
const { bavail, bsize } = await statfs(dirname(target));
const free = bavail * bsize;
say(`${name}: ${files.length} files, ${gigabytes(size)}. ${gigabytes(free)} are free.`);

if (values.measure) process.exit(0);
if (await exists(target)) {
  say(`The copy is there already: ${target}`);
  process.exit(0);
}
if (free - size < RESERVE)
  throw new Error(
    `The copy would leave less than ${gigabytes(RESERVE)} free. Make room first, for example by moving older copies to another disk.`,
  );

// The folder gets its name only once it is whole.
const unfinished = `${target}.unfinished`;
await rm(unfinished, { recursive: true, force: true });
for (const { path } of files) {
  const to = join(unfinished, relative(game, path));
  await mkdir(dirname(to), { recursive: true });
  // On APFS a clone shares its blocks with the original. It takes space of its own once Steam replaces the file.
  await copyFile(path, to, constants.COPYFILE_FICLONE);
}
const copied = (await filesOf(unfinished)).reduce((sum, file) => sum + file.size, 0);
if (copied !== size || (await nameOf(game)) !== name)
  throw new Error("The game changed while it was copied. Wait until Steam is done and try again.");
await rename(unfinished, target);
say(`Copied to ${target}`);

/** Steam replaces files one by one, so a copy in the middle of an update would be neither version. */
async function requireWholeInstall(folder: string): Promise<void> {
  const library = dirname(dirname(folder));
  for (const file of await readdir(library)) {
    if (!/^appmanifest_\d+\.acf$/.test(file)) continue;
    const manifest = await readFile(join(library, file), "utf8");
    if (field(manifest, "installdir") !== basename(folder)) continue;
    const state = field(manifest, "StateFlags");
    if (state === INSTALLED) return;
    throw new Error(`Steam hasn't finished installing the game (state ${state}).`);
  }
  throw new Error(`Steam has no app in ${folder}.`);
}

function field(manifest: string, key: string): string | undefined {
  return new RegExp(`"${key}"\\s+"([^"]*)"`).exec(manifest)?.[1];
}

/** The version stands behind the names of the studio and the game in the player settings. */
async function nameOf(folder: string): Promise<string> {
  const data = join(folder, "Ardenfall_Data");
  const product = (await readFile(join(data, "app.info"), "utf8")).split("\n")[1]!.trim();
  const settings = (await readFile(join(data, "globalgamemanagers"))).toString("latin1");
  const version = /\d+(?:\.\d+){2,3}(?![\w.])/.exec(
    settings.slice(settings.indexOf(product) + product.length),
  )?.[0];
  if (!settings.includes(product) || version === undefined)
    throw new Error(`The files of ${folder} name no version.`);
  const assembly = await Bun.file(join(data, "Managed", "Assembly-CSharp.dll")).arrayBuffer();
  const hash = new Bun.CryptoHasher("sha256").update(assembly).digest("hex");
  return `${version}-${hash.slice(0, 12)}`;
}

async function filesOf(folder: string): Promise<{ path: string; size: number }[]> {
  const entries = await readdir(folder, { recursive: true, withFileTypes: true });
  const paths = entries
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name))
    .filter((path) => !NOT_THE_GAME.has(relative(folder, path).split("/")[0]!));
  return Promise.all(paths.map(async (path) => ({ path, size: (await stat(path)).size })));
}

function exists(path: string): Promise<boolean> {
  return stat(path).then(
    () => true,
    () => false,
  );
}

function gigabytes(bytes: number): string {
  return `${(bytes / GIGABYTE).toFixed(1)} GB`;
}

function say(line: string): void {
  process.stdout.write(`${line}\n`);
}
