import { mkdir, readdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { internalText } from "./publish/internal.ts";
import { publishItems } from "./publish/items.ts";
import { publishPlaces } from "./publish/places.ts";
import { loadSnapshot, SnapshotError } from "./snapshot/load.ts";

const USAGE = "usage: bun run pipeline/src/publish.ts <snapshot folder> <output folder>";

async function main(): Promise<number> {
  const [folder, output, ...rest] = process.argv.slice(2);
  if (folder === undefined || output === undefined || rest.length > 0) {
    console.error(USAGE);
    return 2;
  }
  const loaded = await loadSnapshot(folder);
  const { context, documents, leftOut } = publishItems(loaded);
  const places = publishPlaces(context, documents);
  const problems = internalText(loaded, documents, places.documents);
  if (problems.length > 0) {
    console.error(problems.join("\n"));
    console.error(`${problems.length} texts must not reach a player. Nothing was written.`);
    return 1;
  }

  await writePages(join(output, "items"), documents);
  await writePages(join(output, "places"), places.documents);
  await writeFile(join(output, "places.json"), `${JSON.stringify(places.index, null, 2)}\n`);

  const versions = documents.flatMap((document) => document.versions);
  const lines = [
    `${documents.length} item pages with ${versions.length} versions`,
    `${versions.filter(({ sources }) => sources.length === 0).length} versions without a source`,
    ...[...leftOut].map(([reason, assets]) => `${assets.length} item rows left out: ${reason}`),
    `${places.documents.length} place pages`,
    ...[...places.coverage].flatMap(([kind, { total, shown, leftOut: left }]) => [
      `${shown} of ${total} ${kind} on them`,
      ...[...left].map(([reason, ids]) => `  ${ids.length} left out: ${reason}`),
    ]),
  ];
  process.stdout.write(`${lines.join("\n")}\n`);
  return 0;
}

async function writePages(
  folder: string,
  documents: readonly { readonly address: string }[],
): Promise<void> {
  await mkdir(folder, { recursive: true });
  // A page that no longer exists must not stay behind.
  for (const file of await readdir(folder))
    if (file.endsWith(".json")) await rm(join(folder, file));
  for (const document of documents) {
    const text = `${JSON.stringify(document, null, 2)}\n`;
    await writeFile(join(folder, `${document.address}.json`), text);
  }
}

try {
  process.exitCode = await main();
} catch (error) {
  console.error(error instanceof SnapshotError ? error.message : error);
  process.exitCode = 1;
}
