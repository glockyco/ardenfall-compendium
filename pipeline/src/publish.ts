import { mkdir, readdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { internalText } from "./publish/internal.ts";
import { publishItems } from "./publish/items.ts";
import { loadSnapshot, SnapshotError } from "./snapshot/load.ts";

const USAGE = "usage: bun run pipeline/src/publish.ts <snapshot folder> <output folder>";

async function main(): Promise<number> {
  const [folder, output, ...rest] = process.argv.slice(2);
  if (folder === undefined || output === undefined || rest.length > 0) {
    console.error(USAGE);
    return 2;
  }
  const loaded = await loadSnapshot(folder);
  const { documents, places, leftOut } = publishItems(loaded);
  const problems = internalText(loaded, documents, places);
  if (problems.length > 0) {
    console.error(problems.join("\n"));
    console.error(`${problems.length} texts must not reach a player. Nothing was written.`);
    return 1;
  }

  const items = join(output, "items");
  await mkdir(items, { recursive: true });
  // A page that no longer exists must not stay behind.
  for (const file of await readdir(items)) if (file.endsWith(".json")) await rm(join(items, file));
  for (const document of documents) {
    await writeFile(
      join(items, `${document.address}.json`),
      `${JSON.stringify(document, null, 2)}\n`,
    );
  }

  await writeFile(join(output, "places.json"), `${JSON.stringify(places, null, 2)}\n`);

  const versions = documents.flatMap((document) => document.versions);
  const lines = [
    `${documents.length} item pages with ${versions.length} versions`,
    `${versions.filter(({ sources }) => sources.length === 0).length} versions without a source`,
    `${places.outdoors.length} places outdoors and ${places.interiors.length} interiors`,
    ...[...leftOut].map(([reason, assets]) => `${assets.length} rows left out: ${reason}`),
  ];
  process.stdout.write(`${lines.join("\n")}\n`);
  return 0;
}

try {
  process.exitCode = await main();
} catch (error) {
  console.error(error instanceof SnapshotError ? error.message : error);
  process.exitCode = 1;
}
