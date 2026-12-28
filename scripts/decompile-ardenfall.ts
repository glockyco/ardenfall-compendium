#!/usr/bin/env bun
// Decompiles the code of a game into `.decompiled/<version>-<hash of the assembly>/csharp`, which Git ignores.
//
//   bun run decompile:game --game-version <version> [--assembly <Assembly-CSharp.dll>]
//
// Without --assembly it takes the main game's from mod/libs. The other assemblies of the game have to lie beside it.
import { mkdir, rm } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { parseArgs } from "node:util";

const root = join(import.meta.dirname, "..");
const { values } = parseArgs({
  args: Bun.argv.slice(2),
  options: {
    "game-version": { type: "string" },
    assembly: { type: "string", default: join(root, "mod/libs/Assembly-CSharp.dll") },
  },
});
const version = values["game-version"];
if (!version) throw new Error("--game-version is required");

const assembly = resolve(values.assembly);
const hash = new Bun.CryptoHasher("sha256")
  .update(await Bun.file(assembly).arrayBuffer())
  .digest("hex");
const folder = join(root, ".decompiled", `${version}-${hash.slice(0, 12)}`);
const code = join(folder, "csharp");
await rm(folder, { recursive: true, force: true });
await mkdir(code, { recursive: true });
await Bun.$`ilspycmd --disable-updatecheck --nested-directories -p -r ${dirname(assembly)} -o ${code} ${assembly}`;
process.stdout.write(`${folder}\n`);
