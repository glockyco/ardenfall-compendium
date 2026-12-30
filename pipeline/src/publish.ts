import { basicsOf } from "./demo/basics.ts";
import { uncheckedRefusal } from "./check.ts";
import { wordingOf } from "./guides/moments.ts";
import { openExport } from "./open.ts";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

import { checkGuides, withGuides } from "./guides/check.ts";
import { fitPlays, playsOf } from "./reach/plays.ts";
import { publishInteriors } from "./map/interiors.ts";
import { publishMap } from "./map/publish.ts";
import { publishRules } from "./publish/basics.ts";
import { publishClosedPlaces } from "./publish/closed-places.ts";
import { publishCharacter } from "./publish/character.ts";
import { publishCreation } from "./publish/creation.ts";
import { mapRefusals, refusals, type RuleDocuments, rulesRefusals } from "./publish/refusals.ts";
import { replaceDocuments } from "./publish/replace.ts";
import { staleMeetings } from "./publish/days.ts";
import type { Spot } from "./publish/document.ts";
import type { PublishedPlaces } from "./publish/places.ts";
import { publishStates } from "./publish/states.ts";
import { publishSite } from "./publish/site.ts";
import { type Thing, thingsOf } from "./publish/things.ts";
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
  const plain = publishSite(loaded, plays, await wordingOf(guidesFolder));
  const guides = guidesFolder === "none" ? null : await checkGuides(guidesFolder, plain);
  const site = guides === null ? plain : withGuides(plain, guides);
  const { items, places, cast, spells, factions, quests } = site;
  const { documents, leftOut, missing } = items;
  const rules: RuleDocuments = {
    creation: publishCreation(site),
    character: publishCharacter(loaded),
    effects: publishStates(loaded),
    basics: gameOf(build) === "demo" ? basicsOf(loaded) : publishRules(site),
    words: gameOf(build) === "demo" ? null : site.words,
    enchantments: gameOf(build) === "demo" ? null : site.enchantments,
    lore: site.lore,
    closed: gameOf(build) === "demo" ? null : publishClosedPlaces(site),
  };
  const problems = [
    ...refusals(site, guides?.spoken),
    ...rulesRefusals(site, rules, guides?.spoken ?? new Set()),
    ...(guides?.problems ?? []),
    ...staleMeetings(loaded.snapshot.people),
  ];
  if (problems.length > 0) return refuse(problems);

  // The full game gets the list with its next export, because some of its zones need a decision first.
  const things = gameOf(build) === "demo" ? thingsOf(items, places) : null;
  const drawn: string[] = [];
  const record = {
    audience,
    game: gameOf(build),
    build: fingerprint(build),
    version: build.gameVersion,
    // The day on which the mod read the game.
    exported: build.exportedAt.slice(0, 10),
  };
  const refused = await replaceDocuments(output, record, async (into) => {
    await writePages(join(into, "items"), documents);
    await writePages(join(into, "places"), places.documents);
    await writePages(join(into, "people"), cast.people);
    await writePages(join(into, "creatures"), cast.creatures);
    await writePages(join(into, "spells"), spells);
    await writePages(join(into, "factions"), factions.factions);
    await writePages(join(into, "quests"), quests.documents);
    const single = {
      standings: factions.standings,
      achievements: site.achievements,
      places: places.index,
      ...rules,
    };
    for (const [name, document] of Object.entries(single))
      if (document !== null) await writeJson(join(into, `${name}.json`), document);
    if (things !== null) await writeFile(join(into, "things.json"), linesOf(things));
    const map = await publishMap(loaded, items.evidence, spotsOf(places), capture, into);
    const interiors = await publishInteriors(
      loaded,
      items.evidence,
      { places: places.documents, items: documents },
      join(into, "interiors"),
    );
    drawn.push(
      `${map.tiles.length} tiles of the map, from ${map.west}, ${map.south} to ${map.east}, ${map.north}`,
      `${interiors.length} maps of interiors`,
    );
    return mapRefusals(site, { map, interiors });
  });
  if (refused.length > 0) return refuse(refused);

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
    ...(things === null ? [] : countsOf(things)),
    ...drawn,
  ];
  process.stdout.write(`${lines.join("\n")}\n`);
  return 0;
}

/** Where the pages show something. */
const spotsOf = ({ documents }: PublishedPlaces): Spot[] =>
  documents.flatMap(
    ({ people, creatures, quests, shops, finds, plants, containers }) =>
    [people, creatures, quests, shops, finds, plants, containers].flat().flatMap(({ spots }) => spots), // prettier-ignore
  );

/** One line for each, so that a comparison of two versions names the things. */
const linesOf = (things: readonly Thing[]): string =>
  `[\n${things.map((thing) => `  ${JSON.stringify(thing)}`).join(",\n")}\n]\n`;

function countsOf(things: readonly Thing[]): string[] {
  const kinds = Map.groupBy(things, ({ kind, is, why }) => `${kind} ${is}${why ? `: ${why}` : ""}`);
  return [
    `${things.length} things in the world`,
    ...[...kinds].map(([kind, same]) => `  ${same.length} ${kind}`),
  ];
}

function refuse(problems: readonly string[]): number {
  console.error(problems.join("\n"));
  console.error(`${problems.length} reasons against these documents. The old ones stay.`);
  return 1;
}

async function writePages(
  folder: string,
  documents: readonly { readonly address: string }[],
): Promise<void> {
  await mkdir(folder);
  for (const document of documents)
    await writeJson(join(folder, `${document.address}.json`), document);
}

const writeJson = (path: string, value: unknown) =>
  writeFile(path, `${JSON.stringify(value, null, 2)}\n`);

try {
  process.exitCode = await main();
} catch (error) {
  console.error(error instanceof SnapshotError ? error.message : error);
  process.exitCode = 1;
}
