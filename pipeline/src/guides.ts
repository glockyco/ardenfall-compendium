import { checkGuides } from "./guides/check.ts";
import { openExport } from "./open.ts";
import { publishSite } from "./publish/site.ts";
import { fitPlays, playsOf } from "./reach/plays.ts";
import { gameOf } from "./snapshot/identity.ts";
import { SnapshotError } from "./snapshot/load.ts";

const USAGE =
  "usage: bun run pipeline/src/guides.ts <snapshot folder> <plays folder> <guides folder>";

/** Checks the written texts without publishing, and lists what a person has to look up again after an update. */
async function main(): Promise<number> {
  const [folder, playsFolder, guidesFolder, ...rest] = process.argv.slice(2);
  if (
    folder === undefined ||
    playsFolder === undefined ||
    guidesFolder === undefined ||
    rest.length > 0
  ) {
    console.error(USAGE);
    return 2;
  }
  const { loaded } = await openExport(folder);
  const plays = fitPlays(loaded, await playsOf(loaded.snapshot.build.productName, playsFolder));
  // The Demo has no values beyond what its own pages show.
  const audience = gameOf(loaded.snapshot.build) === "demo" ? "public" : "protected";
  const { guides, problems, byHand } = await checkGuides(
    guidesFolder,
    publishSite(loaded, audience, plays),
  );
  process.stdout.write(
    `${[...byHand, `${guides.size} texts, ${byHand.length} sources to look up by hand`].join("\n")}\n`,
  );
  if (problems.length > 0) console.error(problems.join("\n"));
  return problems.length > 0 ? 1 : 0;
}

try {
  process.exitCode = await main();
} catch (error) {
  console.error(error instanceof SnapshotError ? error.message : error);
  process.exitCode = 1;
}
