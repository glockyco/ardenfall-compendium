// Compares a finished site with the documents that it was allowed to show. Every page, name, number, picture
// and spot has to come from one of them, and every part has to be there. It reads the files that a visitor
// gets, so it also finds what the code of the site got wrong.
//
// Each run also plants an invented item in a copy of every kind of file and fails when it isn't found there.
//
//   bun run --cwd site compare <documents> [build]
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { isDeepStrictEqual } from "node:util";
import type {
  AchievementsDocument,
  BasicsDocument,
  CharacterDocument,
  CreationDocument,
  CreatureDocument,
  FactionDocument,
  GuidePart,
  ItemDocument,
  PersonDocument,
  PlaceDocument,
  PlacesDocument,
  QuestDocument,
  SpellDocument,
  StandingsDocument,
} from "../../pipeline/src/publish/document.ts";
import { wholeOf } from "../../pipeline/src/publish/chances.ts";
import { sellingPrice } from "../../pipeline/src/rules/prices.ts";
import type { InteriorMap } from "../../pipeline/src/map/interiors.ts";
import type { WorldMap } from "../../pipeline/src/map/world.ts";
import { said as written } from "../src/lib/full/effects.ts";
import { kindOf, kindsWith, listUrl } from "../src/lib/full/kinds.ts";
import type { Inside, ItemSpots, MarkRow } from "../src/lib/full/marks.ts";
import { iconUrl, picturesOf } from "../src/lib/full/pictures.ts";
import { type Entry, type SearchIndex, wordsOf } from "../src/lib/full/search.ts";
import { withArrows } from "../src/lib/full/arrows.ts";
import { early, lists, questList } from "../src/lib/full/searchlists.ts";
import { grownTexts } from "../src/lib/full/character/steps.ts";
import {
  derivedAt,
  lockChance,
  mixedAt,
  pocketChance,
  type Scale,
  shareOf,
  textAt,
  written as asWritten,
} from "../../pipeline/src/rules/scaling.ts";
import { isUnconfirmed, odds } from "../src/lib/full/sources.ts";
import { demoUses } from "../src/lib/guide/items.ts";
import { aboutIslands, islands } from "../src/lib/guide/places.ts";
import { demoPages, demoRoute, origin, pages, rulesRoute } from "../src/lib/site.ts";
import { islandsPath } from "../src/lib/guide/islands.ts";
import { releaseOf } from "./release.ts";
import { disagreements, dropsOf, senseless } from "./sense.ts";

const site = join(import.meta.dirname, "..");
const read = async (path: string) => JSON.parse(await readFile(path, "utf8")) as unknown;
const hash = (data: Uint8Array) => createHash("sha256").update(data).digest("hex");

async function under(folder: string) {
  const files = await readdir(folder, { recursive: true, withFileTypes: true });
  return files
    .filter((file) => file.isFile())
    .map((file) => join(file.parentPath, file.name).slice(folder.length + 1));
}

const wordsIn = (text: string) =>
  (text.match(/\p{L}[\p{L}\p{M}'\u2019]*/gu) ?? []).map((word) => word.toLowerCase());
const numbersIn = (text: string) =>
  (text.match(/\d[\d,]*(?:\.\d+)?/g) ?? []).map((number) => number.replaceAll(",", ""));

/** The words, numbers and spots that a part of the site may show. */
class Known {
  readonly texts = new Set<string>();
  readonly words = new Set<string>();
  readonly numbers = new Set<string>();
  readonly spots = new Set<string>();

  text(text: string) {
    this.texts.add(text);
    // The site writes "1 orb" where the game says "1 orbs".
    for (const word of [...wordsIn(text), ...wordsIn(written(text))]) this.words.add(word);
    for (const number of numbersIn(text)) this.numbers.add(number);
  }
  /** Everything in a document, with the few numbers that the site works out from it. */
  document(value: unknown): this {
    if (typeof value === "string") this.text(value);
    else if (typeof value === "number") this.number(value);
    else if (Array.isArray(value)) {
      this.number(value.length);
      for (const each of value) this.document(each);
    } else if (value && typeof value === "object") {
      const { map, x, z, count, amount, from } = value as Record<string, unknown>;
      if (typeof map === "string") this.spots.add(`${x as number},${z as number}`);
      // Several of one kind stand on the site with an ending, such as "chests".
      if (typeof from === "string") this.text(`${from}s ${from}es`);
      if (typeof count === "number" && amount && typeof amount === "object")
        for (const each of Object.values(amount)) this.number(count * (each as number));
      // The parts of a formula are no numbers for a reader. `grown` knows what comes out of it.
      for (const [key, each] of Object.entries(value)) if (key !== "grows") this.document(each);
    }
    return this;
  }
  number(value: number) {
    this.numbers.add(`${Math.abs(value)}`);
    // The damage of a hit stands on the site without its fraction.
    this.numbers.add(`${Math.round(Math.abs(value))}`);
    // A share stands on the site as "44%" or "1 in 26".
    if (value > 0 && value < 1)
      for (const number of numbersIn(odds(value))) this.numbers.add(number);
  }
  /** What the numbers of an item or a spell become with the skill. */
  grown(...of: Parameters<typeof grownTexts>): this {
    for (const text of grownTexts(...of)) this.text(text);
    return this;
  }
  /** The shares of a fight, which stand on a page as whole percentages. */
  shares(value: unknown): void {
    if (Array.isArray(value)) for (const each of value) this.shares(each);
    else if (value && typeof value === "object")
      for (const [key, each] of Object.entries(value))
        if (key === "share") this.numbers.add(`${Math.round(Math.abs(each as number) * 100)}`);
        else this.shares(each);
  }
  /** What a text shows that isn't known here. */
  strange(text: string, more: readonly Known[] = []): string[] {
    const all = [this, ...more];
    return [
      ...wordsIn(text).filter((word) => !all.some(({ words }) => words.has(word))),
      ...numbersIn(text).filter((number) => !all.some(({ numbers }) => numbers.has(number))),
    ];
  }
}

/** What a visitor can read in a page, also in the attributes that a screen reader says. */
function shownIn(html: string): string {
  const entity: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'" };
  const said = [...html.matchAll(/\s(?:alt|title|aria-label|content|placeholder)="([^"]*)"/g)]
    .map(([, text]) => text!)
    .filter((text) => !/^(?:https?:|width=|#)|^\d+$/.test(text));
  const body = html
    .replace(/<(script|style)\b[\s\S]*?<\/\1>/g, " ")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<\/?(?:b|i|em|strong)\b[^>]*>/g, "")
    .replace(/<[^>]*>/g, " ");
  return [body, ...said].join(" ").replace(/&(amp|lt|gt|quot|#39);/g, (_, name) => entity[name]!);
}

/** SvelteKit writes data as a flat list, in which a number points to another entry. */
function* spotsIn(data: unknown): Generator<string> {
  for (const node of (data as { nodes: ({ data?: unknown[] } | null)[] }).nodes) {
    const flat = node?.data ?? [];
    for (const value of flat) {
      if (!value || typeof value !== "object" || Array.isArray(value)) continue;
      const { map, x, z } = value as Record<string, number>;
      if (map !== undefined && x !== undefined && z !== undefined && typeof flat[map] === "string")
        yield `${flat[x] as number},${flat[z] as number}`;
    }
  }
}

type Look = (path: string, data: Uint8Array) => string[];
interface Expected {
  /** What is wrong with one file, whoever wrote it. */
  look: Look;
  /** The files that have to be there. */
  parts: string[];
}

export async function expectedOf(
  documents: string,
  files: ReadonlySet<string>,
  ids: ReadonlyMap<string, ReadonlySet<string>>,
): Promise<Expected> {
  const own = new Known();
  const guide = new Known();
  for (const path of await under(join(site, "src"))) {
    if (!/\.(?:ts|svelte)$/.test(path)) continue;
    const text = await readFile(join(site, "src", path), "utf8");
    for (const word of wordsIn(text)) own.words.add(word);
    if (/^(?:lib\/guide|lib\/site\.ts|routes\/\(public\))/.test(path)) guide.text(text);
  }
  const assets = new Set<string>();
  for (const folder of ["src/lib/assets", "src/lib/fonts", "demo/photos/achievements"])
    for (const path of await under(join(site, folder)))
      assets.add(hash(await readFile(join(site, folder, path))));

  const items = new Map<string, ItemDocument>();
  const all = new Known();
  const each = new Map<string, Known>();
  const places = { index: { outdoors: [], interiors: [] } as PlacesDocument };
  const tiles = new Map<string, string>();
  const placeDocuments = new Map<string, PlaceDocument>();
  /** Everyone, by the address of the page, such as `people/ann-example`. */
  const cast = new Map<string, PersonDocument | CreatureDocument>();
  const spells = new Map<string, SpellDocument>();
  const factions = new Map<string, FactionDocument>();
  const quests = new Map<string, QuestDocument>();
  /** The pictures from the game: the first part of their address, without the width and the ending. */
  const photos = new Set<string>();
  /** The shapes of the interiors by their path, and the interiors by their address. */
  const shapes = new Map<string, string>();
  const interiors = new Map<string, InteriorMap>();
  /** What a page can say of a spell, with the numbers that grow. */
  const casts = new Map<string, Known>();
  const character = (await read(join(documents, "character.json"))) as CharacterDocument;
  const creation = (await read(join(documents, "creation.json"))) as CreationDocument;
  const created = new Known().document(creation);
  for (const { name } of character.stats) created.text(name);
  // The number of a bow without an arrow is known only as what the game's tooltip says.
  const raw = new Map<string, ItemDocument>();
  for (const file of await readdir(join(documents, "items"))) {
    const document = (await read(join(documents, "items", file))) as ItemDocument;
    raw.set(document.address, document);
  }
  const { items: shooting, arrow } = withArrows([...raw.values()]);
  for (const document of shooting) {
    items.set(document.address, document);
    const facts = document.versions.map((version) => version.facts);
    const known = new Known().document(raw.get(document.address)).grown(character, { facts });
    if (arrow) known.text(arrow.name);
    each.set(document.address, known);
    all.document(document);
  }
  for (const file of await readdir(join(documents, "places"))) {
    const document = (await read(join(documents, "places", file))) as PlaceDocument;
    placeDocuments.set(document.address, document);
    all.document(document);
  }
  for (const kind of ["people", "creatures"])
    for (const file of await readdir(join(documents, kind)))
      all.document(await read(join(documents, kind, file)));
  for (const folder of ["people", "creatures"])
    for (const file of await readdir(join(documents, folder))) {
      const document = (await read(join(documents, folder, file))) as PersonDocument;
      cast.set(`${folder}/${document.address}`, document);
      all.document(document);
    }
  for (const file of await readdir(join(documents, "spells"))) {
    const document = (await read(join(documents, "spells", file))) as SpellDocument;
    spells.set(document.address, document);
    casts.set(document.address, new Known().document(document).grown(character, document));
    all.document(document);
  }
  for (const file of await readdir(join(documents, "factions"))) {
    const document = (await read(join(documents, "factions", file))) as FactionDocument;
    factions.set(document.address, document);
    all.document(document);
  }
  for (const file of await readdir(join(documents, "quests"))) {
    const document = (await read(join(documents, "quests", file))) as QuestDocument;
    quests.set(document.address, document);
    all.document(document);
  }
  const awardsFile = join(documents, "achievements.json");
  const awards = existsSync(awardsFile)
    ? ((await read(awardsFile)) as AchievementsDocument)
    : undefined;
  const awarded = new Known();
  if (awards) {
    awarded.document(awards);
    all.document(awards);
    awarded.text("All achievements with one character");
    for (let step = 0; step <= awards.steps.length; step++) awarded.number(step);
  }
  const isDemo = releaseOf(documents).game === "demo";
  if (existsSync(join(documents, "photos")))
    for (const file of await under(join(documents, "photos")))
      if (!/(?:^|\/)\./.test(file)) photos.add(`photos/${file.replace(/\.\w+$/, "")}`);
  places.index = (await read(join(documents, "places.json"))) as PlacesDocument;
  all.document(places.index);
  const { tiles: drawn } = (await read(join(documents, "map.json"))) as WorldMap;
  for (const tile of drawn)
    tiles.set(`tiles/${tile}.webp`, hash(await readFile(join(documents, "map", `${tile}.webp`))));
  for (const map of (await read(join(documents, "interiors.json"))) as InteriorMap[]) {
    interiors.set(map.address, map);
    for (const [name, drawing] of Object.entries({ sure: map.sure, all: map.all }))
      if (drawing) {
        const file = `interiors/${map.address}/${name}.json`;
        shapes.set(`map/${file}`, hash(await readFile(join(documents, file))));
      }
  }
  // The page about the rules says the numbers of its own document, beside those of single things.
  const basics = new Known();
  /** What a new character has at each of the levels that the page about the rules draws. */
  const levels = new Known();
  if (isDemo) {
    const rules = (await read(join(documents, "basics.json"))) as BasicsDocument;
    basics.document(rules);
    const startOf = (id: string) => character.stats.find((one) => one.id === id)!.start;
    for (const level of [1, ...rules.levels.map((each) => each.level + 1)])
      for (const one of character.derived) levels.number(derivedAt(one, level, startOf));
  }
  // The ranges of the steps end one point before the next one begins.
  const steps = (await read(join(documents, "standings.json"))) as StandingsDocument;
  const standings = new Known().document(steps);
  for (const { from } of steps.steps) if (from !== null) standings.number(from - 1);
  const names = new Set(
    [...items.values()].flatMap(({ name, addition, alsoCalled, versions }) => [
      name,
      `${name} (${addition})`,
      ...alsoCalled,
      ...versions.map((version) => version.name),
    ]),
  );
  for (const { name } of [
    ...placeDocuments.values(),
    ...cast.values(),
    ...factions.values(),
    ...quests.values(),
  ])
    names.add(name);
  for (const { name, addition } of spells.values()) names.add(name).add(`${name} (${addition})`);
  // The map names what lies somewhere with its version.
  for (const { finds, plants } of placeDocuments.values())
    for (const { item, version } of [...finds, ...plants])
      if (version) names.add(`${item.name} (${version})`);
  for (const { name } of [
    ...character.stats,
    ...creation.traits,
    ...creation.races,
    ...(awards?.all ?? []),
    ...lists,
    early,
  ])
    names.add(name);
  /** The words of the names, of the quests and of the books and items, which a page can quote. */
  const said = new Known();
  for (const name of names) said.text(name);
  for (const document of [...cast.values(), ...placeDocuments.values()]) {
    said.text(document.opening ?? "");
    if (document.kind === "person") {
      for (const { quest } of document.quests) said.text(quest);
      // The page of a quest giver says what others in the quest give and want.
      for (const { item } of [...document.gives, ...document.takes]) said.text(item.name);
    }
    if (document.kind === "place") for (const { quest } of document.quests) said.text(quest);
  }
  /** The names of the quests and their steps with the numbers, which every page says that a quest leads to. */
  const errands = new Known();
  for (const { name, steps: own, guide } of quests.values()) {
    errands.text(name);
    const titles = guide?.steps.map(({ title }) => title!.text) ?? own.map(({ title }) => title);
    for (const [at, title] of titles.entries()) errands.text(`Step ${at + 1}: ${title}`);
    for (const { text, fight } of guide?.roles ?? [])
      for (const own of [text, fight]) if (own) errands.text(own.text);
  }
  for (const { versions } of items.values())
    for (const { facts } of versions)
      for (const text of [facts.description ?? "", ...(facts.book?.pages ?? [])])
        for (const word of wordsIn(text)) said.words.add(word);
  const pictures = new Set(
    [
      ...[...items.values()].flatMap((item) => [...picturesOf(item)].map(([url]) => url)),
      ...[...spells.values(), ...factions.values(), ...character.stats, ...creation.traits].flatMap(({ icon }) => (icon ? [iconUrl(icon)] : [])), // prettier-ignore
    ].map((url) => url.slice(1)),
  );
  const isItem = (address: string) => items.has(address);
  const hasMap = tiles.size > 0;
  const ground = [...tiles.keys()].map((path) => path.slice(6, -5)).toSorted();

  /** The parts of the site that hold no data and need no document. */
  const plain =
    /^(?:_headers|_app\/version\.json|_app\/immutable\/.*\.(?:js|css|map)|favicon\.ico|(?:apple-touch-icon|icon-\d+)\.png|manifest\.webmanifest|robots\.txt)$/;

  function pageAt(path: string): { known: Known[] } | undefined {
    const quest = /^quests\/([a-z0-9-]+)(?:\.html|\/__data\.json)$/.exec(path)?.[1];
    if (quest !== undefined)
      return quests.has(quest) ? { known: [questKnown(quest), said] } : undefined;
    if (/^quests(?:\.html|\/__data\.json)$/.test(path))
      return quests.size > 0 ? { known: [all] } : undefined;
    if (/^(?:404|index)(?:\.html|\/__data\.json)$|^__data\.json$/.test(path))
      return { known: /^(?:index|__data)\./.test(path) ? [guide, said, counts] : [guide] };
    if (new RegExp(`^${rulesRoute.slice(1)}(?:\\.html|/__data\\.json)$`).test(path))
      return isDemo
        ? {
            // What these three do for a new character is an example on the page.
            known: [
              guide,
              basics,
              all,
              levels,
              ...["potion-of-restore-health", "slate-of-summon-javak", "stave-of-frost-shot"].map(
                (address) => each.get(address)!,
              ),
            ],
          }
        : undefined;
    if (/^about(?:\.html|\/__data\.json)$/.test(path)) return { known: [guide] };
    if (new RegExp(`^${demoRoute.slice(1)}(?:\\.html|/__data\\.json)$`).test(path))
      return isDemo
        ? {
            // Its cards say the damage for a new character.
            known: [guide, basics, all, ...["rusted-katana", "old-shortbow", "rusted-dagger", "rusted-greataxe"].map((address) => each.get(address)!)], // prettier-ignore
          }
        : undefined;
    if (path === "items.html" || path === "items/__data.json")
      return items.size > 0 ? { known: [all, counts] } : undefined;
    if (/^map(?:\.html|\/__data\.json)$/.test(path))
      return hasMap ? { known: [all, counts, clock] } : undefined;
    if (/^places(?:\.html|\/__data\.json)$/.test(path))
      return placeDocuments.size > 0 ? { known: [all, counts] } : undefined;
    if (/^(?:people|creatures)(?:\.html|\/__data\.json)$/.test(path))
      return cast.size > 0 ? { known: [all, counts] } : undefined;
    if (/^spells(?:\.html|\/__data\.json)$/.test(path))
      return spells.size > 0 ? { known: [all, counts] } : undefined;
    if (/^factions(?:\.html|\/__data\.json)$/.test(path))
      return factions.size > 0 ? { known: [all, standings] } : undefined;
    const faction = /^factions\/([a-z0-9-]+)(?:\.html|\/__data\.json)$/.exec(path)?.[1];
    if (faction)
      return factions.has(faction) && factions.size > 1
        ? { known: [factionKnown(faction), standings, errands, said] }
        : undefined;
    if (/^character(?:\.html|\/__data\.json)$/.test(path))
      return { known: [...character.stats.map(({ address }) => statKnown(address)), created, all, counts, said] }; // prettier-ignore
    const award = /^achievements(?:\/([a-z0-9-]+))?(?:\.html|\/__data\.json)$/.exec(path);
    if (
      award &&
      (award[1] === undefined
        ? awards
        : awards?.all.some(({ address, guide: own }) => own !== null && address === award[1]))
    )
      // prettier-ignore
      return { known: [awarded, all] };
    const stat = /^character\/([a-z0-9-]+)(?:\.html|\/__data\.json)$/.exec(path)?.[1];
    if (stat)
      return character.stats.some(({ address }) => address === stat)
        ? { known: [statKnown(stat), created, said, all, counts] }
        : undefined;
    const spell = /^spells\/([a-z0-9-]+)(?:\.html|\/__data\.json)$/.exec(path)?.[1];
    if (spell)
      return spells.has(spell)
        ? {
            known: [
              casts.get(spell)!,
              spellKnown(spell),
              // The page has all ways to get each strength, which stand in the documents of the items.
              ...spells
                .get(spell)!
                .castings.flatMap(({ item: { address } }) =>
                  address === null ? [] : [each.get(address)!, tally(address)],
                ),
              counts,
              said,
            ],
          }
        : undefined;
    const someone = /^((?:people|creatures)\/[a-z0-9-]+)(?:\.html|\/__data\.json)$/.exec(path)?.[1];
    if (someone) return cast.has(someone) ? { known: castKnown(someone) } : undefined;
    const kind = /^items\/kinds\/([a-z]+)(?:\.html|\/__data\.json)$/.exec(path)?.[1];
    if (kind)
      return kindsWith([...items.values()].map(({ type }) => type)).some(({ id }) => id === kind)
        ? {
            // The numbers of a list are those of the reader's character.
            known: [
              all,
              counts,
              ...[...items.values()].flatMap(({ type, address }) =>
                kindOf(type).id === kind ? [each.get(address)!, tally(address)] : [],
              ),
            ],
          }
        : undefined;
    const place = /^places\/([a-z0-9-]+)(?:\.html|\/__data\.json)$/.exec(path)?.[1];
    // The islands lie above a village, whose document holds what is on them.
    if (isDemo && `/places/${place}` === islandsPath) return { known: [all, counts] };
    if (place)
      return placeDocuments.has(place) ? { known: [...placeKnown(place), all, counts] } : undefined;
    const address = /^items\/([a-z0-9-]+)(?:\.html|\/__data\.json)$/.exec(path)?.[1];
    return address && isItem(address)
      ? {
          known: [
            each.get(address)!,
            tally(address),
            errands,
            givers(address),
            ...rivalsOf(address),
            ...castersOf(address),
            behindDoorOf(address),
            // Its page lists every lock, which stand in the documents of the places.
            ...(address === "lockpick" ? [all] : []),
          ],
        }
      : undefined;
  }
  /** What else casts a spell of the item, with the numbers and the surest way of each. */
  function castersOf(address: string): Known[] {
    const alike = [...spells.values()].filter(({ castings }) => castings.some(({ item }) => item.address === address)); // prettier-ignore
    return alike.flatMap(({ address: spell, castings }) => [
      casts.get(spell)!,
      ...castings.flatMap(({ item }) => (item.address === null ? [] : [each.get(item.address)!, tally(item.address)])), // prettier-ignore
    ]);
  }
  /** The names of what always lies behind a door that the item opens. */
  function behindDoorOf(address: string): Known {
    const known = new Known();
    for (const { name, versions } of items.values()) {
      const isBehind = versions.some(({ sources }) =>
        sources.some(
          ({ chance, conditions }) =>
            chance.kind === "certain" &&
            conditions.some(
              ({ text, items: keys }) =>
                text.startsWith("Behind ") && keys.some((key) => key.address === address),
            ),
        ),
      );
      if (isBehind) known.text(name);
    }
    return known;
  }
  /** What stands beside a weapon or a piece of armor to compare: the same skill, or the same place on the body. */
  function rivalsOf(address: string): Known[] {
    const facts = items.get(address)!.versions[0]?.facts;
    if (!facts || (facts.damage === null && !facts.physicalArmor)) return [];
    const heading = new Known().document(`${items.get(address)!.type}s`);
    const rivals = [...items.values()]
      .filter(({ versions: [first] }) =>
        facts.damage === null
          ? first?.facts.slot === facts.slot && Boolean(first?.facts.physicalArmor)
          : first?.facts.damage != null && first.facts.skill?.name === facts.skill?.name,
      )
      .flatMap((other) => each.get(other.address) ?? []);
    return [heading, ...rivals];
  }
  const stats = new Map<string, Known>();
  const everyone = [...cast.values()].flatMap((one) => (one.kind === "person" ? one : []));
  /** What the wares are worth, whose prices follow the Speech. */
  const worth = new Set(everyone.flatMap(({ sells }) => sells.map(({ value }) => value)));
  /** What the keys in the pockets of people take, for the chance to steal them. */
  const keys = everyone.flatMap(({ carries, forms }) =>
    carries.flatMap(({ item: { name, address }, type, value }) => {
      const { weight } = items.get(address ?? "")?.versions.find((one) => one.name === name)?.facts ?? {}; // prettier-ignore
      return type === "Key" && weight !== undefined
        ? forms.map(({ level }) => ({ level, weight, value }))
        : [];
    }),
  );
  /**
   * What the page of an attribute or a skill can say: the numbers of everything that follows it for a new character
   * with any number of points in it. Which of them it shows is up to the page.
   */
  function statKnown(address: string): Known {
    const before = stats.get(address);
    if (before) return before;
    const known = new Known();
    stats.set(address, known);
    const stat = character.stats.find((one) => one.address === address)!;
    known.document(stat);
    const startOf = (id: string | null) => character.stats.find((one) => one.id === id)?.start ?? 0;
    const { locks, pockets, trade, movement, derived, curves } = character;
    for (let points = 1; points <= stat.most; points++) {
      known.number(points);
      const at = (id: string | null) => (id === stat.id ? points : startOf(id));
      const shareFor = (scale: Scale) =>
        shareOf(curves[scale.curve]!, scale, {
          attribute: at(scale.attribute),
          skill: at(scale.skill),
        });
      const isOf = ({ skill, attribute }: { skill: string | null; attribute: string | null }) =>
        skill === stat.id || attribute === stat.id;
      for (const { versions } of items.values())
        for (const { damage, physicalArmor, scale, effects } of versions.map(
          ({ facts }) => facts,
        )) {
          for (const number of [damage, physicalArmor])
            if (number !== null && scale && isOf(scale)) {
              const { times, plus } = shareFor(scale);
              known.text(asWritten(number * times + plus));
            }
          for (const effect of effects)
            if (effect.grows && isOf(effect.grows.scale)) known.text(textAt(effect, shareFor));
        }
      for (const one of derived)
        if (one.attributes.includes(stat.id)) known.number(derivedAt(one, 1, at));
      if (isOf(locks))
        for (const level of locks.levels)
          for (const chance of Object.values(
            lockChance(locks, level, at(locks.skill), at(locks.attribute)),
          ))
            // prettier-ignore
            known.number(Math.round(chance * 100));
      if (isOf(pockets))
        for (const key of keys)
          known.number(pocketChance(pockets, key, at(pockets.skill), at(pockets.attribute)));
      if (isOf(trade)) {
        const rate = mixedAt(trade, at(trade.skill), at(trade.attribute));
        for (const value of worth) {
          known.number(Math.round((value * trade.asks) / rate));
          known.number(Math.round(value * trade.pays * rate));
        }
      }
      for (const rule of movement)
        if (isOf(rule)) {
          const now = mixedAt(rule, at(rule.skill), at(rule.attribute));
          const start = mixedAt(rule, startOf(rule.skill), startOf(rule.attribute));
          known.number(Math.round((now / start - 1) * 100));
        }
    }
    return known;
  }
  /** How many items, versions and sources there are, which the site says in several places. */
  const counts = new Known();
  for (let count = 0; count <= items.size; count++) counts.numbers.add(`${count}`);
  /** The hours of a day, such as those of a shop. */
  const clock = new Known();
  for (let hour = 0; hour < 24; hour++) clock.numbers.add(`${hour}`);
  clock.numbers.add("00");
  /** Everyone who sleeps at home, because the map names a door after them. */
  const settled = new Set(
    [...cast.values()].flatMap((each) =>
      each.kind === "person" && each.day?.parts.some(({ doing }) => doing === "Sleeps at home")
        ? [each.name]
        : [],
    ),
  );
  const isHome = (name: string) => {
    const [, one, several] = /^(?:(.+)'s home|Home of (.+))$/.exec(name) ?? [];
    const names = one ? [one] : (several?.split(/, | and /) ?? []);
    return names.length > 0 && names.every((each) => settled.has(each));
  };
  const traders = [...cast.values()].flatMap((one) => (one.kind === "person" && one.buys !== null && one.unconfirmed === null ? [one] : [])); // prettier-ignore
  function tally(address: string): Known {
    const known = new Known();
    // The folds of the sources count up to their number.
    // A book folds its later pages, and an item its lesser numbers. Both say how many they are.
    const most = Math.max(
      ...items.get(address)!.versions.map(({ sources, facts }) =>
        // The attribute and the weight aren't among the details.
        Math.max(sources.length, facts.book?.pages.length ?? 0, facts.details.length + 2),
      ),
    );
    // The choice of maps says how many marks of the shown rows lie on each.
    const marks = Object.values(
      Object.groupBy(
        items
          .get(address)!
          .versions.flatMap(({ sources }) =>
            sources.flatMap(({ place, spots }) =>
              spots.map(({ map }) => (map === "world" ? map : (place?.address ?? map))),
            ),
          ),
        (map) => map,
      ),
    ).map((own) => own!.length);
    for (let count = 0; count <= Math.max(most, ...marks); count++) known.numbers.add(`${count}`);
    // Containers of one place that ask for the same are one row, with the chance that at least one has the item.
    for (const { sources } of items.get(address)!.versions) {
      const held = sources.filter(({ kind }) => kind === "container" || kind === "body");
      const alike = Map.groupBy(
        held,
        ({ place, chance, conditions }) =>
        JSON.stringify([place?.address ?? place?.name, chance.kind === "certain", conditions.map(({ text }) => text)]), // prettier-ignore
      );
      for (const own of alike.values()) {
        const none = own.reduce((left, { chance }) => left * (chance.kind === "certain" ? 0 : 1 - chance.any), 1); // prettier-ignore
        for (const number of numbersIn(odds(1 - none))) known.numbers.add(number);
        for (const end of ["from", "to"] as const)
          known.number(own.reduce((sum, { count, amount }) => sum + count * amount[end], 0));
      }
      // All containers of a place have one chance together, in its row, in lists and in the search.
      for (const source of held) {
        const { chance } = wholeOf(source, sources);
        if (chance.kind === "chance")
          for (const number of numbersIn(odds(chance.any))) known.numbers.add(number);
      }
    }
    // What a merchant pays a new character, for what they deal in and for the rest, and that for its weight.
    const [charisma, speech] = [character.trade.attribute, character.trade.skill].map((id) => character.stats.find((stat) => stat.id === id)!.start); // prettier-ignore
    for (const { facts } of items.get(address)!.versions)
      for (const isOwn of [true, false]) {
        const paid = sellingPrice(
          character.trade,
          { charisma: charisma!, speech: speech! },
          facts.value,
          isOwn,
        );
        known.number(paid);
        if (facts.weight > 0) known.numbers.add(`${Number((paid / facts.weight).toFixed(1))}`);
      }
    // Two of the merchants stand by name, and the others are counted.
    for (const { name } of traders) known.text(name);
    for (const { dealers } of items.get(address)!.versions)
      for (const some of [traders, traders.filter(({ buys }) => buys!.takesStolen)])
        for (const all of [
          some,
          some.filter((one) => dealers.some((dealer) => dealer.address === one.address)),
        ])
          // prettier-ignore
          known.number(all.length - 2);
    // In how many of its places a creature drops it.
    for (const { page } of items.get(address)!.versions.flatMap(({ sources }) => sources)) {
      const someone = page?.kind === "creature" ? cast.get(`creatures/${page.address}`) : undefined;
      if (someone) known.number(new Set(someone.places.filter((home) => !isUnconfirmed(home)).map(({ place }) => place.name)).size); // prettier-ignore
    }
    return known;
  }

  /** The creatures that drop what the only way to an item asks for, which its page names with it. */
  function givers(address: string): Known {
    const known = new Known();
    for (const { sources } of items.get(address)!.versions)
      for (const { conditions } of sources)
        for (const condition of conditions.filter(({ kind }) => kind === "way"))
          for (const { name, address: needed } of condition.items)
            for (const version of items.get(needed ?? "")?.versions ?? [])
              for (const { kind, from, amount } of version.name === name ? version.sources : [])
                if (kind === "creature") known.document([from, amount]);
    return known;
  }

  /** What the page of a faction says: who starts its quests and where, and how far they bring a player. */
  function factionKnown(address: string): Known {
    const faction = factions.get(address)!;
    const known = new Known().document(faction);
    const own = faction.raises.filter(({ quest }) => quest !== null);
    const sum = own.reduce((all, { amounts }) => all + amounts[0]!, 0);
    known.number(sum);
    for (const { edge } of steps.steps)
      for (const { object, amounts } of faction.raises)
        if (object !== null) known.number(Math.ceil((edge - sum) / amounts[0]!));
    for (const { quest } of [...own, ...faction.lowers])
      for (const { name, starts, closes } of quests.values())
        if (name === quest) known.document([starts, closes]);
    // Where a player finds someone who has no page.
    for (const { page } of [...faction.raises, ...faction.lowers])
      if (page !== null) known.document(cast.get(`people/${page.address}`)?.places);
    return known;
  }

  /** What a spell does, and what the others of the same magic do, which its page lists. */
  function spellKnown(address: string): Known {
    const spell = spells.get(address)!;
    const known = new Known().document(spell);
    for (const other of spells.values())
      if (other.skill === spell.skill)
        known.document(
          other.castings.map(({ effects, summons }) => [effects, summons?.page?.name]),
        );
    return known;
  }

  /** What a quest says, with the numbers of its steps. */
  function questKnown(address: string): Known {
    const quest = quests.get(address)!;
    const known = new Known().document(quest);
    const steps = quest.guide?.steps ?? quest.steps;
    for (let count = 0; count <= steps.length; count++) known.numbers.add(`${count}`);
    return known;
  }

  /**
   * What the page of someone says: their own document, and what others say about the same things, such as the
   * words of an item, who else is in a quest and how many recipes take a drop.
   */
  function castKnown(address: string): Known[] {
    const known = new Known().document(cast.get(address));
    const document = cast.get(address)!;
    const rows = document.kind === "person" ? [...document.sells, ...document.gives, ...document.carries] : document.drops; // prettier-ignore
    const own = [...new Set(rows.map(({ item }) => item.address))].flatMap((item) => each.get(item ?? "") ?? []); // prettier-ignore
    // The hours after midnight, whole numbers of a day and rounded ones of a fight.
    for (let hour = 0; hour < 24; hour++) known.numbers.add(`${hour}`);
    known.numbers.add("00");
    for (const number of [...known.numbers]) known.numbers.add(`${Math.round(Number(number))}`);
    for (let count = 0; count <= rows.length; count++) known.numbers.add(`${count}`);
    known.shares(document);
    if (document.kind === "creature")
      for (const { count, drops } of document.dropsAt)
        for (const { carriers } of drops) known.number(carriers / count);
    if (document.kind === "person") {
      pocketsOf(document, known);
    }
    // Quotes come from any item, and a quest names anyone who has a part in it.
    return [known, ...own, said, errands];
  }

  /** The chances of a new character to take what someone carries. */
  function pocketsOf({ carries, forms }: PersonDocument, known: Known): void {
    const { pockets } = character;
    const startOf = (id: string) => character.stats.find((one) => one.id === id)!.start;
    for (const { item, value } of carries)
      for (const { name, facts } of items.get(item.address?.split("#")[0] ?? "")?.versions ?? [])
        for (const { level } of name === item.name ? forms : [])
          known.number(pocketChance(pockets, { level, weight: facts.weight, value }, startOf(pockets.skill), startOf(pockets.attribute))); // prettier-ignore
  }

  /** What a place holds, and what sets the places that it links to apart from their namesakes. */
  function placeKnown(address: string): Known[] {
    const place = placeDocuments.get(address)!;
    const known = new Known().document(place);
    const linked = [
      ...place.places,
      ...place.ways.map(({ to }) => to),
      ...place.rides.flatMap(({ from, to }) => [from, to]),
    ];
    for (const other of linked) {
      const { type, addition, unconfirmed } = placeDocuments.get(other.address)!;
      known.document([type, addition, unconfirmed]);
    }
    // Rows that say the same stand on the page as one with their sum.
    const { people, creatures, plants, containers } = place;
    // Several of one kind lie together, such as "3 lamps".
    for (const { versions } of items.values()) for (const { name } of versions) known.text(`${name}s`); // prettier-ignore
    let most = Math.max(place.places.length, place.finds.length);
    most = Math.max(
      most,
      creatures.reduce((sum, row) => sum + row.most, 0),
    );
    for (const rows of [people, plants, containers])
      most = Math.max(
        most,
        rows.reduce((sum, { count }) => sum + count, 0),
      );
    for (let count = 0; count <= most; count++) known.numbers.add(`${count}`);
    for (const person of everyone)
      if (person.places.some((one) => one.place.address === address)) pocketsOf(person, known);
    return [known];
  }

  const explained = new Map<string, boolean>();
  /**
   * Whether an address leads to a page that was built and that the documents explain. Thousands of links ask for the
   * same pages, and `pageAt` works out everything that a page can say.
   */
  function isPage(address: string): boolean {
    let is = explained.get(address);
    if (is === undefined) {
      const file = address === "/" ? "index.html" : `${address.slice(1)}.html`;
      is = files.has(file) && pageAt(file) !== undefined;
      explained.set(address, is);
    }
    return is;
  }

  /** Whether an address such as `/items/shell-ring#plain` leads to a part that its page has. A lost page is another fault. */
  function hasPart(address: string): boolean {
    const [, page = "", part] = /^([^?#]*)[^#]*(?:#(.*))?$/.exec(address)!;
    const own = ids.get(page === "/" ? "index.html" : `${page.slice(1)}.html`);
    return !part || !own || own.has(decodeURIComponent(part));
  }
  /** The links of a file to parts that no page has. */
  function lost(path: string, text: string): string[] {
    const own = `/${path.replace(/^index\.html$/, "").replace(/\.html$/, "")}`;
    const found = path.endsWith(".html")
      ? [...text.matchAll(/<a\b[^>]*? href="((?:\/[^"#]*)?#[^"]+)"/g)].map(([, to]) => to!.startsWith("#") ? own + to! : to!) // prettier-ignore
      : [...text.matchAll(/"(\/[^"#\s]*#[^"\s]+)"/g)].map(([, to]) => to!);
    return found.filter((address) => !hasPart(address)).map((address) => `leads to ${address}`);
  }

  function links(text: string): string[] {
    const found: string[] = [];
    for (const [, address] of text.matchAll(
      /(?<!\/photos(?:\/menu)?)(\/(?:items\/kinds|items|places|people|creatures|spells|quests)\/[a-z0-9-]+)(?![\w/-])/g,
    ))
      if (!isPage(address!)) found.push(`leads to ${address}`);
    // A link in a page can also lead to a list or a file.
    for (const [, address] of text.matchAll(/<a\b[^>]*? href="(\/[^"#?]*)/g))
      if (!isPage(address!) && !files.has(address!.slice(1))) found.push(`leads to ${address}`);
    for (const [, address] of text.matchAll(/\/map\?item=([a-z0-9-]+)/g))
      if (!isItem(address!)) found.push(`leads to the map of ${address}`);
    for (const [, address] of text.matchAll(
      /\/map\?[^"\s]*?mark=(?:places|interiors)\/([a-z0-9-]+)/g,
    ))
      if (!placeDocuments.has(address!)) found.push(`leads to the place ${address}`);
    for (const [, address] of text.matchAll(/\/map\?inside=([a-z0-9-]+)/g))
      if (!interiors.has(address!)) found.push(`leads into ${address}`);
    for (const [, picture] of text.matchAll(/\/(pictures\/[\w-]+\.webp)/g))
      if (!pictures.has(picture!)) found.push(`shows /${picture}`);
    for (const [, photo] of text.matchAll(/\/(photos\/[\w/-]+)-\d+\.avif/g))
      if (!photos.has(photo!)) found.push(`shows /${photo}`);
    for (const [, tile] of text.matchAll(/\/(tiles\/[-\d/]+\.webp)/g))
      if (!tiles.has(tile!)) found.push(`shows /${tile}`);
    return found;
  }

  const look: Look = (path, data) => {
    if (path.startsWith("pictures/"))
      return pictures.has(path) ? [] : ["is a picture of nothing here"];
    if (path.startsWith("photos/"))
      return photos.has(path.replace(/(?:-\d+\.avif|\.(?:webm|mp4))$/, ""))
        ? []
        : ["is a photo of nothing here"];
    if (path.startsWith("tiles/"))
      return tiles.get(path) === hash(data) ? [] : ["isn't the tile of the documents"];
    if (path.startsWith("map/interiors/"))
      return shapes.get(path) === hash(data) ? [] : ["isn't the ground of the documents"];
    if (/^_app\/immutable\/assets\/.*\.(?:webp|avif|jpg|png|svg|woff2)$/.test(path))
      return assets.has(hash(data)) ? [] : ["is a file that src/lib doesn't hold"];
    const text = new TextDecoder().decode(data);
    if (plain.test(path)) return links(text);
    if (path === "sitemap.xml")
      return [...text.matchAll(/<loc>([^<]*)<\/loc>/g)].flatMap(([, url]) =>
        url!.startsWith(`${origin}/`) && isPage(url!.slice(origin.length)) ? [] : [`lists ${url}`],
      );

    const strange = (known: Known[], ...shown: string[]) =>
      own.strange(shown.join(" | "), known).map((word) => `says ${word}`);
    if (path === "search.json" && items.size > 0) {
      const { kinds: types, icons, entries } = JSON.parse(text) as SearchIndex;
      const listed = [
        ...kindsWith([...items.values()].map(({ type }) => type)).map((kind) => ({ name: kind.title, href: listUrl(kind) })), // prettier-ignore
        ...(quests.size > 0 ? [questList] : []),
      ];
      // Without pages of the quests, whoever starts one names it.
      const started = [...cast.values()].flatMap((each) => each.kind === "person" ? each.quests.map(({ quest }) => quest) : []); // prettier-ignore
      const partsOf = (part: GuidePart): string[] => [
        part.title?.text ?? "",
        ...[...part.parts, ...part.folds].flatMap(partsOf),
      ];
      const told = [...quests.values()].flatMap(({ guide: own, steps: all }) => [
        ...all.map(({ title }) => title),
        ...(own?.endings.map(({ name }) => name) ?? []),
        ...[...(own?.steps ?? []), ...(own?.problems ?? [])].flatMap(partsOf),
      ]);
      const titles = new Set([...listed.map(({ name }) => name), ...started, ...told, ...(isDemo ? [aboutIslands.name] : [])]); // prettier-ignore
      /** The names from the guide to the Demo and from the page about the rules, whose texts lie in `src`. */
      const isGuide = (url: string | null) => demoPages.some((page) => url?.startsWith(page));
      // The search holds words without capital letters, accents and apostrophes.
      const spelled = new Set([own, guide, basics, created, all].flatMap(({ words }) => [...words]).flatMap(wordsOf)); // prettier-ignore
      const texts = entries.flatMap(([, , , , , others, words, text]) => [words, text, ...others.flatMap((other) => [other[3], other[4]])]); // prettier-ignore
      return [
        ...listed
          .filter(({ href }) => !entries.some(([url]) => url === href))
          .map(({ name }) => `doesn't find the list ${name}`),
        ...links([...icons, ...entries.map(([url]) => url ?? "")].join(" ")),
        ...entries
          .flatMap(
            ([url, , , , , others]) =>
            url === null ? [] : [url, ...others.map(([, part]) => part ? `${url.replace(/#.*$/, "")}#${part}` : url)], // prettier-ignore
          )
          .filter((address) => !hasPart(address))
          .map((address) => `leads to ${address}`),
        ...strange([all, guide], ...types, ...entries.flatMap(([, , , , place, others]) => [place, ...others.map((other) => other[2])])), // prettier-ignore
        ...entries.flatMap(([url, name, , , , others]) => {
          const own = [name, ...others.map(([other]) => other)];
          return isGuide(url)
            ? own.filter((each) => !names.has(each)).flatMap((each) => strange([guide], each))
            : own.filter((each) => !names.has(each) && !titles.has(each)).map((each) => `finds ${each}`); // prettier-ignore
        }),
        ...new Set(
          wordsOf(texts.join(" "))
            .filter((word) => !spelled.has(word))
            .map((word) => `finds something by the word ${word}`),
        ),
        ...[...items.keys()]
          .filter((address) => !entries.some(([url]) => url === `/items/${address}`))
          .map((address) => `doesn't find ${address}`),
        ...[...placeDocuments.keys()]
          .filter((address) => !entries.some(([url]) => url === `/places/${address}`))
          .map((address) => `doesn't find the place ${address}`),
        ...[...quests.keys()]
          .filter((address) => !entries.some(([url]) => url === `/quests/${address}`))
          .map((address) => `doesn't find the quest ${address}`),
        ...[...cast.values()]
          .filter(({ name }) => !entries.some(([, other]) => other === name))
          .map(({ name }) => `doesn't find ${name}`),
      ];
    }
    if (path === "map/map.json" && hasMap)
      return isDeepStrictEqual((JSON.parse(text) as WorldMap).tiles.toSorted(), ground)
        ? []
        : ["differs from the document"];
    if (path === "map/names.json" && hasMap)
      return (JSON.parse(text) as string[])
        .filter((name) => !names.has(name))
        .map((name) => `names ${name}`);
    /** What is wrong with the marks that something may show. */
    const wrongMarks = (
      rows: MarkRow[],
      known: Known[],
      from: Known,
      has: (name: string) => boolean,
    ) =>
      rows.flatMap((row) => [
        ...links(row.href ?? ""),
        ...strange(known, row.where, ...row.lines, row.crime ?? "", row.unconfirmed ?? ""),
        ...(has(row.name) ? [] : [`marks ${row.name}`]),
        ...(row.leads?.to === "inside" && !interiors.has(row.leads.address)
          ? [`leads into ${row.leads.address}`]
          : []),
        ...[...row.spots, ...(row.leads && "spot" in row.leads ? [row.leads.spot] : [])]
          .filter((spot) => !from.spots.has(spot.join(",")))
          .map((spot) => `marks the spot ${spot.join(", ")}`),
      ]);
    const way = /^map\/items\/([a-z0-9-]+)\.json$/.exec(path)?.[1];
    if (way && isItem(way)) {
      const { name, rows, inside } = JSON.parse(text) as ItemSpots;
      const known = [each.get(way)!, tally(way)];
      return [
        ...strange(known, name),
        ...Object.keys(inside)
          .filter((address) => !interiors.has(address))
          .map((address) => `leads into ${address}`),
        ...wrongMarks(
          [...rows, ...Object.values(inside).flat()],
          known,
          each.get(way)!,
          (shown) => strange(known, shown).length === 0,
        ),
      ];
    }
    const isNamed = (name: string) =>
      (isDemo && islands.some((island) => island.name === name)) ||
      isHome(name) ||
      all.texts.has(name) ||
      all.texts.has(name.replace(/ \([^)]*\)$/, ""));
    if (path === "map/marks.json" && hasMap)
      return wrongMarks(JSON.parse(text) as MarkRow[], [all, counts, clock], all, isNamed);
    if (path === "map/interiors.json" && hasMap) {
      const insides = JSON.parse(text) as Inside[];
      return [
        ...[...interiors.keys()]
          .filter((address) => !insides.some((inside) => inside.address === address))
          .map((address) => `lacks ${address}`),
        ...insides.flatMap(({ address, name, where, unconfirmed, drawings, rows }) => {
          const map = interiors.get(address);
          const isDrawn = (["sure", "all"] as const).every((name) => {
            const drawing = map?.[name] ?? null;
            const shown = drawings[name];
            return isDeepStrictEqual(shown && { ...shown, spots: drawing?.spots }, drawing);
          });
          const known = placeDocuments.get(address);
          const inside = new Known().document(known);
          // A passage has no name when nothing stands on its door.
          const has = (shown: string) => isNamed(shown) || shown === "Passage";
          return [
            ...(known?.name === name && map !== undefined && isDrawn ? [] : [`shows ${name}`]),
            ...strange([all], where, unconfirmed ?? ""),
            ...wrongMarks(rows, [all, counts, clock], inside, has),
          ];
        }),
      ];
    }
    const page = pageAt(path);
    if (!page) return ["is no part of the site"];
    if (path.endsWith(".json"))
      return [
        ...links(text),
        ...lost(path, text),
        ...[...spotsIn(JSON.parse(text))]
          .filter((spot) => !all.spots.has(spot))
          .map((spot) => `holds the spot ${spot}`),
      ];
    const preview = /property="og:image" content="([^"]*)"/.exec(text)?.[1];
    return [
      ...links(text),
      ...lost(path, text),
      ...strange(page.known, shownIn(text)),
      ...senseless(path, text),
      ...(preview &&
      !/^https:\/\/[^/]+\/_app\/immutable\/assets\/preview\.[\w-]+\.jpg$/.test(preview)
        ? [`has the preview picture ${preview}`]
        : []),
    ];
  };

  const parts = ["index.html", "404.html", "sitemap.xml", "robots.txt", "_headers"];
  // The guide to the Demo and the page about the rules tell of the Demo.
  const plainPages = pages.filter((page) => page !== "/" && (isDemo || !demoPages.includes(page)));
  parts.push(...plainPages.map((page) => `${page.slice(1)}.html`));
  if (quests.size > 0) parts.push("quests.html");
  for (const address of quests.keys()) parts.push(`quests/${address}.html`);
  if (items.size > 0) {
    parts.push("items.html", "search.json", ...pictures);
    for (const address of items.keys()) parts.push(`items/${address}.html`);
    for (const address of placeDocuments.keys()) parts.push(`places/${address}.html`);
    for (const kind of kindsWith([...items.values()].map(({ type }) => type)))
      parts.push(`${listUrl(kind).slice(1)}.html`);
    parts.push("people.html", "creatures.html", "spells.html", "factions.html");
    if (isDemo) parts.push(`${islandsPath.slice(1)}.html`);
    if (awards) parts.push("achievements.html");
    for (const { address, guide: own } of awards?.all ?? []) if (own) parts.push(`achievements/${address}.html`); // prettier-ignore
    if (factions.size > 1)
      for (const address of factions.keys()) parts.push(`factions/${address}.html`);
    for (const address of spells.keys()) parts.push(`spells/${address}.html`);
    for (const [address, { kind }] of cast) if (kind === "creature") parts.push(`${address}.html`);
    // Who does something for a player has a page, and more may have one.
    for (const [address, someone] of cast)
      if (
        someone.kind === "person" &&
        [someone.sells, someone.quests, someone.rides, someone.teaches, someone.services].some(
          ({ length }) => length > 0,
        )
      )
        // prettier-ignore
        parts.push(`${address}.html`);
  }
  if (hasMap) {
    parts.push(
      "map.html",
      "map/marks.json",
      "map/names.json",
      "map/map.json",
      "map/interiors.json",
      ...tiles.keys(),
      ...shapes.keys(),
    );
    for (const address of items.keys()) parts.push(`map/items/${address}.json`);
  }
  return { look, parts };
}

const planted = {
  name: "Vorpelglim Quastersnood",
  address: "vorpelglim-quastersnood",
  picture: "pictures/feedfacefeedfacefeed-ffffffff.webp",
  spot: [31415.5, -27182.5] as [number, number],
  number: "987654",
};

/** Files with an invented item, one for each way in which it could get into the site. */
async function plants(files: ReadonlySet<string>, load: (path: string) => Promise<Uint8Array>) {
  const made: [surface: string, path: string, data: Uint8Array][] = [];
  const add = (surface: string, path: string, text: string) =>
    made.push([surface, path, new TextEncoder().encode(text)]);
  const page = async (surface: string, path: string, html: string) => {
    const text = new TextDecoder().decode(await load(path));
    if (!text.includes("</main>")) throw new Error(`${path} has no end to plant something before`);
    add(surface, path, text.replace("</main>", `${html}</main>`));
  };
  const first = (pattern: RegExp) => [...files].filter((path) => pattern.test(path)).sort()[0];

  add("a page", `items/${planted.address}.html`, "<main></main>");
  add("a place", `places/${planted.address}.html`, "<main></main>");
  add("a person", `people/${planted.address}.html`, "<main></main>");
  add("a creature", `creatures/${planted.address}.html`, "<main></main>");
  add("a spell", `spells/${planted.address}.html`, "<main></main>");
  add("a faction", `factions/${planted.address}.html`, "<main></main>");
  add("a quest", `quests/${planted.address}.html`, "<main></main>");
  add("a photo", `photos/people/${planted.address}/cutout-480.avif`, "");
  add("a clip", `photos/spells/${planted.address}/cast.webm`, "");
  add("a picture", planted.picture, "");
  add("a tile", "tiles/9/9/9.webp", "");
  add("the ground of an interior", `map/interiors/${planted.address}/sure.json`, "{}");
  add("a preview picture", "_app/immutable/assets/preview.feedface.jpg", planted.name);
  add(
    "the sitemap",
    "sitemap.xml",
    `<urlset><url><loc>${origin}/items/${planted.address}</loc></url></urlset>`,
  );
  await page("a name", "index.html", `<p>${planted.name}</p>`);
  await page("a link", "index.html", `<a href="/items/${planted.address}">more</a>`);
  await page("a part of a page", "index.html", `<a href="/about#${planted.address}">more</a>`);
  await page("a number", "index.html", `<p>${planted.number}</p>`);
  const item = first(/^items\/(?!kinds)[^/]+\.html$/);
  if (!item) return made;

  await page("a name on an item page", item, `<p>${planted.name}</p>`);
  await page("a number on an item page", item, `<p>${planted.number}</p>`);
  const place = first(/^places\/[^/]+\.html$/)!;
  await page("a name on a place page", place, `<p>${planted.name}</p>`);
  await page("a number on a place page", place, `<p>${planted.number}</p>`);
  await page("a link on a place page", place, `<a href="/places/${planted.address}">more</a>`);
  for (const folder of ["people", "creatures"]) {
    const someone = first(new RegExp(`^${folder}/[^/]+\\.html$`))!;
    await page(`a name on a page of ${folder}`, someone, `<p>${planted.name}</p>`);
    await page(`a number on a page of ${folder}`, someone, `<p>${planted.number}</p>`);
    await page(`a link on a page of ${folder}`, someone, `<a href="/${folder}/${planted.address}">more</a>`); // prettier-ignore
    await page(`a name in the list of ${folder}`, `${folder}.html`, `<p>${planted.name}</p>`);
  }
  // The only faction of a game has its page on the list.
  const faction = first(/^factions\/[^/]+\.html$/) ?? "factions.html";
  await page("a name on the page of a faction", faction, `<p>${planted.name}</p>`);
  await page("a number on the page of a faction", faction, `<p>${planted.number}</p>`);
  await page("a link on the page of a faction", faction, `<a href="/factions/${planted.address}">more</a>`); // prettier-ignore
  const quest = [...files].find((path) => /^quests\/[^/]+\.html$/.test(path));
  if (quest !== undefined && files.has("quests.html")) {
    await page("a name on the page of a quest", quest, `<p>${planted.name}</p>`);
    await page("a number on the page of a quest", quest, `<p>${planted.number}</p>`);
    await page("a link on the page of a quest", quest, `<a href="/quests/${planted.address}">more</a>`); // prettier-ignore
    await page("a name in the list of quests", "quests.html", `<p>${planted.name}</p>`);
  }
  await page("a list", first(/^items\/kinds\/.*\.html$/)!, `<td>${planted.name}</td>`);
  const parse = async (path: string) =>
    JSON.parse(new TextDecoder().decode(await load(path))) as unknown;
  const index = (await parse("search.json")) as SearchIndex;
  const entry: Entry = [null, planted.name, 0, -1, "", []];
  add(
    "the search",
    "search.json",
    JSON.stringify({ ...index, entries: [...index.entries, entry] }),
  );
  const [known, ...rest] = index.entries as [Entry, ...Entry[]];
  const told: Entry = [
    known[0],
    known[1],
    known[2],
    known[3],
    known[4],
    known[5],
    "",
    planted.name,
  ];
  add("a word of the search", "search.json", JSON.stringify({ ...index, entries: [told, ...rest] })); // prettier-ignore
  const rows = (await parse("map/marks.json")) as MarkRow[];
  const mark = { ...rows[0]!, name: planted.name };
  add("a mark", "map/marks.json", JSON.stringify([...rows, mark]));
  const moved = { ...rows[0]!, spots: [planted.spot] };
  add("a spot", "map/marks.json", JSON.stringify([...rows, moved]));
  const way = first(/^map\/items\/.*\.json$/)!;
  const ways = (await parse(way)) as ItemSpots;
  const row = { kind: "finds", name: planted.name, where: "", lines: [], spots: [] };
  add("the ways to an item", way, JSON.stringify({ ...ways, rows: [...ways.rows, row] }));
  const insides = (await parse("map/interiors.json")) as Inside[];
  const [cave, ...others] = insides;
  if (cave) {
    const plant = (surface: string, more: Partial<Inside>) =>
      add(surface, "map/interiors.json", JSON.stringify([{ ...cave, ...more }, ...others]));
    plant("the name of an interior", { name: planted.name });
    plant("the marks of an interior", { rows: [...cave.rows, row] });
    plant("a spot in an interior", { rows: [...cave.rows, moved] });
  }
  const nodes = [{ type: "data", data: [{ map: 1, x: 2, z: 3 }, "world", ...planted.spot] }];
  add(
    "the data of a page",
    item.replace(".html", "/__data.json"),
    JSON.stringify({ type: "data", nodes }),
  );
  return made;
}

/** Every page that a quest leads to and that doesn't name the quest. */
async function oneWay(
  files: ReadonlySet<string>,
  load: (path: string) => Promise<Uint8Array>,
  documents: string,
): Promise<string[]> {
  const found: string[] = [];
  const read = async (path: string) => new TextDecoder().decode(await load(path));
  for (const path of [...files].filter((each) => /^quests\/[^/]+\.html$/.test(each))) {
    const own = `/${path.slice(0, -5)}`;
    const main = (await read(path)).split("<main")[1]?.split("</main>")[0] ?? "";
    const pages = new Set(
      [...main.matchAll(/href="\/((?:places|people|creatures|items|quests)\/[a-z0-9-]+)[#"]/g)].map(
        ([, page]) => page!,
      ),
    );
    // A written text names other quests in passing, such as one that a player can do first.
    const { guide } = JSON.parse(await readFile(join(documents, `${path.slice(0, -5)}.json`), "utf8")) as QuestDocument; // prettier-ignore
    const roles = new Set(guide?.roles.map((role) => role.page));
    for (const page of pages) {
      if (guide !== null && page.startsWith("quests/")) continue;
      // Where the text tells the roles, everything else in it only stands along the way.
      if (roles.size > 0 && !roles.has(page)) continue;
      if (`/${page}` === own || !files.has(`${page}.html`)) continue;
      // Nearly every quest pays money, which would list them all.
      const item = page.startsWith("items/") ? (JSON.parse(await readFile(join(documents, `${page}.json`), "utf8")) as ItemDocument) : null; // prettier-ignore
      if (item?.type === "Money" || (await read(`${page}.html`)).includes(`href="${own}"`))
        continue;
      found.push(`${page}.html doesn't name the quest ${own}, which leads there`);
    }
  }
  return found;
}

/** Everything in a build that no document explains, and everything that is missing. */
export async function compare(build: string, documents: string): Promise<string[]> {
  if (!existsSync(join(documents, "items")))
    throw new Error(`${documents} holds no folder "items"`);
  const files = new Set(await under(build));
  const load = (path: string) => readFile(join(build, path));
  /** The parts of each page that a link can lead to. */
  const ids = new Map<string, Set<string>>();
  for (const path of files)
    if (path.endsWith(".html"))
      ids.set(path, new Set([...(await load(path)).toString().matchAll(/\sid="([^"]+)"/g)].map(([, id]) => id!))); // prettier-ignore
  const { look, parts } = await expectedOf(documents, files, ids);
  const found = parts.filter((path) => !files.has(path)).map((path) => `${path} wasn't built`);
  for (const path of files)
    for (const fault of new Set(look(path, await load(path)))) found.push(`${path} ${fault}`);
  // A page that shows a picture which wasn't built.
  for (const path of [...files].filter((each) => /\.(?:html|json)$/.test(each)))
    for (const [, picture] of (await load(path))
      .toString()
      .matchAll(/\/((?:photos|pictures)\/[\w/-]+\.\w+)/g))
      if (!files.has(picture!)) found.push(`${path} shows /${picture}, which wasn't built`);
  found.push(...(await oneWay(files, load, documents)));
  if (releaseOf(documents).game === "demo")
    for (const address of Object.keys(demoUses))
      if (!files.has(`items/${address}.html`)) found.push(`guide/items.ts names ${address}, which has no page`); // prettier-ignore
  const told = [...files].filter((path) => /^(?:items|creatures)\/[^/]+\.html$/.test(path));
  const drops = await Promise.all(told.map(async (path) => dropsOf(path, (await load(path)).toString()))); // prettier-ignore
  found.push(...disagreements(drops.flat()));
  if (found.length > 0) return [...new Set(found)];
  // A check that finds nothing has to show that it would have found something.
  for (const [surface, path, data] of await plants(files, load))
    if (look(path, data).length === 0) found.push(`An invented item in ${surface} wasn't noticed`);
  return found;
}

if (import.meta.main) {
  const [documents, build = join(site, "build")] = process.argv.slice(2);
  if (!documents) throw new Error("usage: compare <documents> [build]");
  const found = await compare(build, documents);
  if (found.length > 0) {
    console.error(found.slice(0, 60).join("\n"));
    console.error(`${found.length} differences from the documents`);
    process.exit(1);
  }
  console.warn("Everything on the site comes from the documents, and every part is there.");
}
