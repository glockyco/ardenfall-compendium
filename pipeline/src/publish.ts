import { basicsOf } from "./demo/basics.ts";
import { uncheckedRefusal } from "./check.ts";
import { openExport } from "./open.ts";
import { mkdir, readdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";

import { checkGuides, withGuides } from "./guides/check.ts";
import { fitPlays, playsOf } from "./reach/plays.ts";
import { publishInteriors } from "./map/interiors.ts";
import { publishMap } from "./map/publish.ts";
import { publishCharacter } from "./publish/character.ts";
import { publishCreation } from "./publish/creation.ts";
import { refusals } from "./publish/refusals.ts";
import { staleMeetings } from "./publish/days.ts";
import { publishSite } from "./publish/site.ts";
import { rulesRefusal } from "./rules/strength.ts";
import { fingerprint, gameOf, publicRefusal } from "./snapshot/identity.ts";
import { SnapshotError } from "./snapshot/load.ts";

const USAGE =
  "usage: bun run pipeline/src/publish.ts <public | protected> <snapshot folder> <plays folder> <guides folder | none> <capture of the map> <output folder>";

async function main(): Promise<number> {
  const [audience, folder, playsFolder, guidesFolder, capture, output, ...rest] =
    process.argv.slice(2);
  if (
    (audience !== "public" && audience !== "protected") ||
    folder === undefined ||
    playsFolder === undefined ||
    guidesFolder === undefined ||
    capture === undefined ||
    output === undefined ||
    rest.length > 0
  ) {
    console.error(USAGE);
    return 2;
  }
  const opened = await openExport(folder);
  const { loaded } = opened;
  const { build } = loaded.snapshot;
  const refusal =
    (audience === "public" ? publicRefusal(build) : null) ??
    rulesRefusal(build) ??
    uncheckedRefusal(opened);
  if (refusal !== null) {
    console.error(`${refusal} Nothing was written.`);
    return 1;
  }
  const plays = fitPlays(loaded, await playsOf(build.productName, playsFolder));
  const plain = publishSite(loaded, audience, plays);
  const guides = guidesFolder === "none" ? null : await checkGuides(guidesFolder, plain);
  const site = guides === null ? plain : withGuides(plain, guides);
  const { items, places, cast, spells, factions, quests } = site;
  const { documents, leftOut, missing } = items;
  const problems = [
    ...refusals(site, audience, guides?.spoken),
    ...(guides?.problems ?? []),
    ...staleMeetings(loaded.snapshot.people),
  ];
  if (problems.length > 0) {
    console.error(problems.join("\n"));
    console.error(`${problems.length} reasons against these documents. Nothing was written.`);
    return 1;
  }

  // The site reads this record to know whom the folder is for and which game it shows. It is missing while the folder is incomplete.
  const release = join(output, "release.json");
  await rm(release, { force: true });
  await writePages(join(output, "items"), documents);
  await writePages(join(output, "places"), places.documents);
  await writePages(join(output, "people"), cast.people);
  await writePages(join(output, "creatures"), cast.creatures);
  await writePages(join(output, "spells"), spells);
  await writePages(join(output, "factions"), factions.factions);
  await writePages(join(output, "quests"), quests.documents);
  await writeFile(
    join(output, "standings.json"),
    `${JSON.stringify(factions.standings, null, 2)}\n`,
  );
  await writeFile(
    join(output, "character.json"),
    `${JSON.stringify(publishCharacter(loaded), null, 2)}\n`,
  );
  await writeFile(
    join(output, "creation.json"),
    `${JSON.stringify(publishCreation(site), null, 2)}\n`,
  );
  if (site.achievements === null) await rm(join(output, "achievements.json"), { force: true });
  else
    await writeFile(
      join(output, "achievements.json"),
      `${JSON.stringify(site.achievements, null, 2)}\n`,
    );
  // The page about the rules tells those of the Demo, like the written guide.
  if (gameOf(build) === "demo")
    await writeFile(join(output, "basics.json"), `${JSON.stringify(basicsOf(loaded), null, 2)}\n`);
  await writeFile(join(output, "places.json"), `${JSON.stringify(places.index, null, 2)}\n`);
  const map = await publishMap(loaded, items.evidence, capture, output);
  const interiors = await publishInteriors(
    loaded,
    items.evidence,
    { places: places.documents, items: documents },
    audience === "public",
    join(output, "interiors"),
  );

  const record = { audience, game: gameOf(build), build: fingerprint(build) };
  await writeFile(release, `${JSON.stringify(record, null, 2)}\n`);

  const versions = documents.flatMap((document) => document.versions);
  const lines = [
    `${plays.fitting.length} play records count, ${plays.expired.length} no longer do`,
    `${documents.length} item pages with ${versions.length} versions`,
    `${versions.filter(({ sources }) => sources.length === 0).length} versions without a source`,
    `${documents.filter(({ unconfirmed }) => unconfirmed !== null).length} item pages unconfirmed`,
    ...[...leftOut].map(([reason, assets]) => `${assets.length} item rows left out: ${reason}`),
    ...missing.map(
      ({ name, where, reason }) => `Warning: no page for ${name} in ${where}. ${reason}`,
    ),
    `${cast.people.length} person pages, ${cast.creatures.length} creature pages, ${spells.length} spell pages, ${factions.factions.length} factions`,
    `${quests.documents.length} quest pages`,
    guides === null
      ? "The written texts about quests were not checked"
      : `${guides.guides.size} written texts fit the export, ${guides.byHand.length} of their sources need a person`,
    ...[...quests.leftOut].map(([reason, names]) => `  ${names.length} left out: ${reason}`),
    `${places.documents.length} place pages`,
    `${places.documents.filter(({ unconfirmed }) => unconfirmed !== null).length} of them unconfirmed`,
    ...[...places.coverage].flatMap(([kind, { total, shown, leftOut: left }]) => [
      `${shown} of ${total} ${kind} on them`,
      ...[...left].map(([reason, ids]) => `  ${ids.length} left out: ${reason}`),
    ]),
  ];
  lines.push(
    `${map.tiles.length} tiles of the map, from ${map.west}, ${map.south} to ${map.east}, ${map.north}`,
    `${interiors.length} maps of interiors`,
  );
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
