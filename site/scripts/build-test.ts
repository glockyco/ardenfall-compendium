// Builds the invented documents in tests/full twice for the tests: as the preview behind a password and as everyone's site.
//
//   bun run --cwd site build:test
import { join } from "node:path";
import { fullBuild, releasedBuild } from "../playwright.config.ts";
import { buildSite } from "./build.ts";

const site = join(import.meta.dirname, "..");
const [documents, images] = [join(site, "tests/full/documents"), join(site, "tests/full/images")];
for (const [to, isPublic] of [
  [fullBuild, false],
  [releasedBuild, true],
] as const)
  await buildSite({ documents, images, output: join(site, to), isPublic });
