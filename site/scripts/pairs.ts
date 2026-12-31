// Finds two pages of a finished site that say different things about one fact. Each page is right by itself, so a reader
// only notices when they come from one to the other.
import type {
  CreatureDocument,
  ItemDocument,
  PlaceLink,
} from "../../pipeline/src/publish/document.ts";
import type { CastData } from "../src/lib/full/castlist.ts";

type Pages = ReadonlyMap<string, string>;

const pathOf = (href: string) => `${href.slice(1)}.html`;
/** The part of a page with this id, up to the next one of its level. */
const partOf = (html: string, id: string): string =>
  new RegExp(`<section class="h2[^>]*(?:id|aria-labelledby)="${id}"[^>]*>([\\s\\S]*?)(?=<section class="h2|</main>)`).exec(html)?.[1] ?? ""; // prettier-ignore
const linksIn = (html: string, folder: string): Set<string> =>
  new Set([...html.matchAll(new RegExp(`href="(/${folder}/[a-z0-9-]+)["#]`, "g"))].map(([, href]) => href!)); // prettier-ignore

/** The version of a weapon or a piece of armor in the list of all and in the tables on the pages of others. */
function versions(pages: Pages): string[] {
  const listed = new Map<string, string>();
  for (const kind of ["weapons", "armor"])
    for (const [, href, address] of (pages.get(`items/kinds/${kind}.html`) ?? "").matchAll(
      /<th scope="row"(?:(?!<\/th>)[\s\S])*?<a href="(\/items\/([a-z0-9-]+)[^"]*)"/g,
    ))
      // prettier-ignore
      listed.set(address!, href!);
  const found = new Set<string>();
  for (const html of pages.values())
    for (const [, address, href] of html.matchAll(/<tbody id="compare-([a-z0-9-]+)"(?:(?!<\/th>)[\s\S])*?<a href="([^"]+)"/g)) // prettier-ignore
      if (listed.get(address!) !== href) found.add(`the list has ${listed.get(address!) ?? `no ${address}`}, and the tables have ${href}`); // prettier-ignore
  return [...found];
}

/** Whoever a faction lists as a member, against the factions on their own page. */
function members(pages: Pages): string[] {
  return [...pages].flatMap(([path, html]) => {
    if (!path.startsWith("factions/")) return [];
    const faction = `/${path.slice(0, -5)}`;
    return [...linksIn(partOf(html, "members"), "people")].flatMap((person) =>
      pages.get(pathOf(person))?.includes(`href="${faction}"`)
        ? []
        : [`${faction} lists ${person}, whose page doesn't name it`],
    );
  });
}

/** Who and what a region holds, against the pages of its places and the list of all creatures. */
function regions(pages: Pages, creatures: CastData): string[] {
  return creatures.regions.flatMap(({ address: region }) => {
    const html = pages.get(`places/${region}.html`) ?? "";
    // A place without a region stands in the filter as its own.
    if (!html.includes('id="places"')) return [];
    const helpers = linksIn(partOf(html, "merchants"), "people");
    const beasts = linksIn(partOf(html, "creatures"), "creatures");
    const places = [...linksIn(partOf(html, "places"), "places"), ...linksIn(partOf(html, "dungeons"), "places")]; // prettier-ignore
    const missing = places.flatMap((place) =>
      [...linksIn(partOf(pages.get(pathOf(place)) ?? "", "merchants"), "people")]
        .filter((person) => !helpers.has(person))
        .map((person) => `${place} has the merchant ${person}, and /places/${region} hasn't`),
    );
    const listed = new Set(creatures.shelves.flatMap(({ cards }) => cards.filter(({ places: at }) => at.includes(region)).map(({ href }) => href))); // prettier-ignore
    return [
      ...missing,
      ...[...listed.symmetricDifference(beasts)].map(
        (creature) => `only one of /creatures and /places/${region} has ${creature} there`,
      ),
    ];
  });
}

/** So much can two chances differ by rounding alone. */
const ROUNDED = 0.001;
/**
 * What a creature drops in its own document against the sources in those of the items, which the pipeline counts apart.
 * A creature that isn't always there makes the chance of its source smaller, and nothing makes it larger.
 */
export function drops(
  items: readonly Pick<ItemDocument, "versions">[],
  creatures: readonly Pick<CreatureDocument, "address" | "name" | "drops" | "dropsAt">[],
): string[] {
  const placeKey = (place: Pick<PlaceLink, "name" | "address"> | null) => `${place?.name} ${place?.address}`; // prettier-ignore
  const known = new Map(creatures.map((creature) => [creature.address, creature]));
  const found: string[] = [];
  const sourced = new Set<string>();
  for (const { name, sources } of items.flatMap(({ versions: all }) => all))
    for (const { kind, page, place, chance } of sources) {
      const creature = kind === "creature" && page ? known.get(page.address) : undefined;
      if (!creature) continue;
      const at = creature.dropsAt.find((one) => placeKey(one.place) === placeKey(place));
      const drop = (at?.drops ?? creature.drops).find(({ item }) => item.name === name);
      sourced.add(`${creature.address} ${name}`).add(`${creature.address} ${name} ${placeKey(place)}`); // prettier-ignore
      const most = (one: typeof chance) => (one.kind === "certain" ? 1 : one.each.to);
      if (!drop || most(chance) > most(drop.chance) + ROUNDED)
        found.push(`${name} comes from ${creature.name} in ${place?.name} more often than ${creature.name} drops it`); // prettier-ignore
    }
  for (const { address, name, drops: all, dropsAt } of creatures) {
    for (const { item } of all)
      if (!sourced.has(`${address} ${item.name}`)) found.push(`${name} drops ${item.name}, which doesn't name it as a source`); // prettier-ignore
    for (const { place, drops: here } of dropsAt)
      for (const { item } of here)
        if (!sourced.has(`${address} ${item.name} ${placeKey(place)}`)) found.push(`${name} drops ${item.name} in ${place.name}, which ${item.name} doesn't say`); // prettier-ignore
  }
  return found;
}

/** Every fact about which two pages of a site disagree. `creatures` is the data of the list of all creatures. */
export const pairs = (pages: Pages, creatures: CastData): string[] => [
  ...versions(pages),
  ...members(pages),
  ...regions(pages, creatures),
];
