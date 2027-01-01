#!/usr/bin/env bun
// Compares the code and the data of two versions of the game and names the places in this repository that depend on a
// change. It needs Diffodil and a copy of each version from `game:keep`.
//
//   bun run game:compare [--from 0.8.3.21] [--to 0.8.3.22] [--all]
//
// Without versions it compares the two newest copies. Before the new version is exported, it compares only the code and
// says which parts of our mod no longer fit. Diffodil stores the result, so `diffodil show <name>` prints a change with
// its code afterwards.
import { existsSync } from "node:fs";
import { mkdir, readdir, readFile, rm, symlink } from "node:fs/promises";
import { dirname, join, relative, resolve } from "node:path";
import { parseArgs } from "node:util";
import { bugsToTry } from "./guides/bugs.ts";
import { dialoguesWith } from "./guides/sources.ts";
import { type Played, playedAgain, type Replay } from "./update/played.ts";

interface Change {
  readonly area: "code" | "data";
  readonly name: string;
  readonly what: string;
  /** The class of a member. Empty for a class that is new or gone as a whole. */
  readonly group: string | null;
}
interface Version {
  readonly name: string;
  /** What Diffodil calls it. */
  readonly number: string;
  readonly code: string;
  /** Null until somebody has exported it. */
  readonly export: string | null;
}

const root = resolve(import.meta.dirname, "../..");
const diffodil = process.env["DIFFODIL"] || "diffodil";
const { values } = parseArgs({
  args: Bun.argv.slice(2),
  options: {
    from: { type: "string" },
    to: { type: "string" },
    all: { type: "boolean", default: false },
  },
});
const snapshots = join(root, "snapshots");
const copies = (await readdir(join(snapshots, "games")))
  .filter((name) => /^[\d.]+-\w+$/.test(name))
  .toSorted((a, b) => a.localeCompare(b, "en", { numeric: true }));
const to = copyOf(values.to ?? copies.at(-1));
const from = copyOf(values.from ?? copies[copies.indexOf(to) - 1]);
const [old, now] = [await versionOf(from), await versionOf(to)];

console.warn(`${old.name} is build ${old.number} below, and ${now.name} is build ${now.number}.\n`);
await diffodilWith(["check", "--from", `${old.number}=${old.code}`, "--to", `${now.number}=${now.code}`, ...(values.all ? ["--all"] : [])], "inherit"); // prettier-ignore
const { changes } = JSON.parse(await diffodilWith(["show", "--not-linked", "--json"], "pipe")) as { changes: Change[] }; // prettier-ignore
const linked = JSON.parse(await diffodilWith(["show", "--linked", "--json"], "pipe")) as { changes: Change[] }; // prettier-ignore
const files = await textFiles();
print("Classes that a file names without a member, and that changed", classesIn([...changes]));
print("Known bugs to try again", new Map(bugsToTry(new Map([...files].flatMap(([path, lines]) => (/\/bugs\/(?!list)/.test(path) ? [[path, lines.join("\n")] as const] : []))), now.name, [...changes, ...linked.changes].flatMap(({ name, group }) => [name, group ?? ""])).map((line) => [line, []]))); // prettier-ignore
const [before, after] = await Promise.all([old, now].map(exportIn));
if (before && after) {
  print("Guides that quote a changed conversation", talksIn([...changes, ...linked.changes], [...before.dialogues, ...after.dialogues])); // prettier-ignore
  const steps = playedAgain(files, before, after);
  printSteps(
    "Played steps that quote something changed",
    steps.filter(({ isQuoted }) => isQuoted),
  );
  printSteps("Played steps with a change elsewhere in their conversation or quest", steps.filter(({ isQuoted }) => !isQuoted)); // prettier-ignore
} else
  process.stdout.write(
    "\nThe data isn't compared, because one of the two versions has no export.\n",
  );

/** The folder of a version in `snapshots/games`. */
function copyOf(name: string | undefined): string {
  if (name === undefined) throw new Error("snapshots/games holds no two versions. Run `bun run game:keep` before Steam replaces one."); // prettier-ignore
  const named = values.from === name || values.to === name;
  const found = copies.filter((copy) => (named && copy === name) || copy.split("-")[0] === (named ? name : name.split("-")[0])); // prettier-ignore
  if (found.length !== 1) throw new Error(`snapshots/games holds ${found.length} copies of ${name}. Name the folders with --from and --to.`); // prettier-ignore
  return found[0]!;
}

async function versionOf(copy: string): Promise<Version> {
  const folder = join(snapshots, "games", copy);
  const code = [join(folder, "Ardenfall_Data/Managed"), folder].find((path) => existsSync(join(path, "Assembly-CSharp.dll"))); // prettier-ignore
  if (code === undefined) throw new Error(`${folder} holds no code of the game.`);
  const name = copy.split("-")[0]!;
  const hash = await hashOf(join(code, "Assembly-CSharp.dll"));
  // Diffodil only takes numbers. The hash tells two builds of one version apart.
  const digits = name.split(".").map((part) => part.padStart(2, "0")).join("").replace(/^0+/, ""); // prettier-ignore
  const number = `${digits}${String(parseInt(hash.slice(0, 8), 16) % 1000).padStart(3, "0")}`;
  const exported = await exportOf(name, hash);
  if (exported !== null) {
    const link = join(snapshots, "exports", number);
    await mkdir(join(snapshots, "exports"), { recursive: true });
    await rm(link, { force: true });
    await symlink(relative(dirname(link), exported), link);
  }
  return { name, number, code, export: exported };
}

/** The newest export that was made from this code. */
async function exportOf(version: string, hash: string): Promise<string | null> {
  const folder = join(snapshots, "snapshots");
  const own = (await readdir(folder)).filter((name) => name.startsWith(`${version}-`) && /-\d+$/.test(name)).toSorted(); // prettier-ignore
  for (const name of own.toReversed()) {
    const build = JSON.parse(await readFile(join(folder, name, "build.json"), "utf8")) as { gameAssemblySha256: string }; // prettier-ignore
    if (build.gameAssemblySha256 === hash) return join(folder, name);
  }
  return null;
}

async function hashOf(path: string): Promise<string> {
  return new Bun.CryptoHasher("sha256").update(await Bun.file(path).arrayBuffer()).digest("hex");
}

async function diffodilWith(args: readonly string[], stdout: "inherit" | "pipe"): Promise<string> {
  const run = Bun.spawn([diffodil, ...args], { cwd: root, stdout, stderr: "inherit" });
  const text = stdout === "pipe" ? await new Response(run.stdout as ReadableStream).text() : "";
  if ((await run.exited) !== 0) throw new Error(`diffodil ${args[0]} failed.`);
  return text;
}

/** The files that `diffodil.toml` names, with their lines. */
async function textFiles(): Promise<ReadonlyMap<string, readonly string[]>> {
  const { text } = Bun.TOML.parse(await readFile(join(root, "diffodil.toml"), "utf8")) as { text: { files: string[] } }; // prettier-ignore
  const paths = text.files.flatMap((pattern) => [...new Bun.Glob(pattern).scanSync({ cwd: root, dot: true })]); // prettier-ignore
  return new Map(await Promise.all(paths.toSorted().map(async (path) => [path, (await readFile(join(root, path), "utf8")).split("\n")] as const))); // prettier-ignore
}

/** Where a comment names a class that changed in backquotes. Diffodil only links a name with a member. */
function classesIn(all: readonly Change[]): Map<string, string[]> {
  const added = new Set(all.filter(({ what }) => what === "new").map(({ name }) => name));
  // Our files can't rest on a class that only the newer version has.
  const members = Map.groupBy(all.filter(({ area, group }) => area === "code" && group && !added.has(group)), ({ group }) => group!.split(".").at(-1)!); // prettier-ignore
  return placesOf(/`([A-Z]\w+)`/g, (name) => (members.has(name) ? [members.get(name)![0]!.group!] : [])); // prettier-ignore
}

async function exportIn(version: Version): Promise<Played | null> {
  if (version.export === null) return null;
  const read = async (file: string) => JSON.parse(await readFile(join(version.export!, file), "utf8")) as unknown; // prettier-ignore
  return { version: version.name, dialogues: await read("dialogues.json"), quests: await read("quests.json") } as Played; // prettier-ignore
}

/** Where a guide quotes a conversation as `talk 7755 #1`. The publication only checks the quoted words. */
function talksIn(all: readonly Change[], dialogues: Played["dialogues"]): Map<string, string[]> {
  const changed = new Set(all.flatMap(({ name }) => /^dialogues\/(\S+)/.exec(name)?.[1] ?? []));
  const known = new Map<string, string[]>();
  return placesOf(/talk ([\w.]+) #\d/g, (digits) => {
    if (!known.has(digits)) known.set(digits, [...new Set(dialoguesWith(digits, dialogues).map(({ id }) => id))].filter((id) => changed.has(id)).map((id) => `dialogues/${id}`)); // prettier-ignore
    return known.get(digits)!;
  });
}

function placesOf(
  pattern: RegExp,
  namesFor: (found: string) => readonly string[],
): Map<string, string[]> {
  const places = new Map<string, Map<string, Set<number>>>();
  for (const [path, lines] of files)
    for (const [index, line] of lines.entries())
      for (const [, found] of line.matchAll(pattern))
        for (const name of namesFor(found!)) {
          const own = places.get(name) ?? places.set(name, new Map()).get(name)!;
          own.set(path, (own.get(path) ?? new Set()).add(index + 1));
        }
  return new Map(
    [...places].toSorted(([a], [b]) => a.localeCompare(b, "en")).map(([name, own]) => [name, [...own].map(([path, at]) => `${path}:${[...at].join(", ")}`)]), // prettier-ignore
  );
}

function print(title: string, places: ReadonlyMap<string, readonly string[]>): void {
  const lines = [...places].flatMap(([name, at]) => [
    `  ${name}`,
    ...at.map((one) => `    ${one}`),
  ]);
  process.stdout.write(`\n${title} (${places.size}):\n${lines.join("\n")}\n`);
}

function printSteps(title: string, steps: readonly Replay[]): void {
  const lines = steps.flatMap(({ at, text, changed }) => [`  ${at} ${text.length > 90 ? `${text.slice(0, 90)}...` : text}`, `    ${changed.join(", ")}`]); // prettier-ignore
  process.stdout.write(`\n${title} (${steps.length}):\n${lines.join("\n")}\n`);
}
