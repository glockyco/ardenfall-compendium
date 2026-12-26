// Builds the invented documents in tests/full twice for the tests: as the protected site, and as the public site of
// the full game, which exists only after its release.
//
//   bun run --cwd site build:test
import { cp, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fullBuild, releasedBuild } from "../playwright.config.ts";

const site = join(import.meta.dirname, "..");
const [documents, images] = [join(site, "tests/full/documents"), join(site, "tests/full/images")];
const released = join(site, ".svelte-kit/test-documents");
await rm(released, { recursive: true, force: true });
await cp(documents, released, { recursive: true });
const record = join(released, "release.json");
const release = JSON.parse(await readFile(record, "utf8")) as object;
await writeFile(record, JSON.stringify({ ...release, audience: "public" }));

for (const [from, to] of [
  [documents, fullBuild],
  [released, releasedBuild],
] as const) {
  const build = Bun.spawn(["bun", "scripts/build-full.ts", from, images, join(site, to)], {
    cwd: site,
    stdio: ["inherit", "inherit", "inherit"],
  });
  if ((await build.exited) !== 0) process.exit(1);
}
