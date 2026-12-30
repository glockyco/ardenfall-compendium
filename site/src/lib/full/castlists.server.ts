import { oneItem, theOwn } from "../../../../pipeline/src/publish/roles.ts";
import { goodsOf } from "../../../../pipeline/src/publish/goods.ts";
import { isHouseKey } from "../../../../pipeline/src/publish/keys.ts";
import type { Habitat, PersonDocument, PlaceDocument } from "../../../../pipeline/src/publish/document.ts"; // prettier-ignore
import { byName, type Card, type CastData, type PlaceGroup, type Shelf } from "./castlist.ts";
import { countOf, faceOf, habitatsShown, isCutout, isGuard, isSure } from "./cast.server.ts";
import { levelText, levelsOf } from "./creatures.server.ts"; // prettier-ignore
import { creatures, items, people, placeDocuments, placeTitle, titleOf } from "./documents.server.ts"; // prettier-ignore
import type { Named, Piece } from "./links.ts";
import { placeNamed, questNamed } from "./named.server.ts";
import { photosOf } from "./photos.server.ts";
import { placePath } from "./placelinks.ts";
import { placesIn, regionsInOrder } from "./regionorder.server.ts";
import { and, isPlaceName, placeInText } from "./words.ts";
import { questPartsAt } from "./questlinks.server.ts";
import { many, personAt, purposes, purposesOf, type Purpose } from "./people.server.ts";

/** What players look for in the list of people. Who is there for another reason stands only among all of them. */
const titles: Partial<Record<Purpose, string>> = {
  quests: "Quest givers",
  trade: "Merchants",
  service: "Services",
};

const SERVICES: Record<PersonDocument["services"][number]["kind"], string> = {
  heal: "Heals you",
  bed: "Rents you a bed",
  repair: "Repairs your things",
};

const shopOf = (address: string) =>
  [...placeDocuments.values()]
    .flatMap(({ shops }) => shops)
    .find(({ page }) => page?.kind === "person" && page.address === address)?.sells ?? [];

const NUMBERS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
/** `Westford and two more`. The page of someone has the others. */
const firstOf = ([first = "", ...others]: readonly string[]) =>
  others.length > 0 ? `${first} and ${NUMBERS[others.length] ?? others.length} more` : first;

/** The one thing that a player gets from someone. Their page says when, where and for how much. */
export function lineOf(person: PersonDocument, purpose: Purpose): string {
  const { quests, teaches, services, address } = person;
  const rides = person.rides.filter(({ unconfirmed }) => !unconfirmed);
  const page = personAt(address);
  switch (purpose) {
    case "quests":
      return quests[0]?.quest ?? "";
    case "trade":
      return `Sells ${goodsOf(shopOf(address)) || many(person.sells[0]!.type)}`;
    case "service":
      if (rides.length > 0) return `Travel to ${firstOf([...new Set(rides.map(({ to }) => to.name))])}`; // prettier-ignore
      if (teaches.length > 0) return `Trains ${firstOf(teaches.map(({ skill }) => skill))}`;
      return isGuard(person) ? "Lets you pay off a bounty" : SERVICES[services[0]!.kind];
    case "part": {
      // The page leaves out a quest that its first sentence names already.
      const quest = page.quests[0] ?? questPartsAt(`/people/${address}`, new Set())[0];
      if (!quest) throw new Error(`${person.name} has a part in a quest that nobody can name`);
      return quest.name;
    }
    case "gift": {
      const [gift] = page.gifts.flatMap(({ wares }) => wares);
      const key = person.gives.find(({ item }) => item.name === gift?.name)?.item.address;
      const opens = (key && items.get(key)?.uses.opens) || [];
      // The pages of the factions call it so too.
      return isHouseKey(gift?.name ?? "") && opens.length > 0 ? "Gives you a house" : `Gives you ${oneItem(gift?.name ?? "")}`; // prettier-ignore
    }
    case "treasure":
      return `Has ${theOwn([...page.pockets, ...page.worn].find(({ isOnly }) => isOnly)?.name ?? "")}`;
    case "other":
      return "";
  }
}

/**
 * The first thing that a player gets from someone, by the address of their page. On the page of a place, someone who
 * shares a name with others starts only the quests that start there.
 */
export function lineFor(href: string, place?: PlaceDocument): string | undefined {
  const { purpose, line } = firstFor(href, place) ?? {};
  // In a list of quest givers the name of the quest is enough.
  if (purpose === "quests") return `Starts "${line}"`;
  return purpose === "part" ? `Appears in "${line}"` : line;
}
function firstFor(href: string, place?: PlaceDocument) {
  const person = people.get(href.replace("/people/", ""));
  const [purpose] = person ? purposesOf(person) : [];
  if (!person || !purpose || purpose === "other") return undefined;
  const line = lineOf(person, purpose);
  const isHere = place === undefined || countOf(person) === 1 || place.quests.some(({ quest }) => quest === line); // prettier-ignore
  return purpose === "quests" && !isHere ? undefined : { person, purpose, line };
}

/** Whether the first thing that a player gets from someone is their goods. */
export const isTrader = (href: string) => firstFor(href)?.purpose === "trade";

/** Whether a player gets anything from them. Most people of a large town only live there. */
export const isHelpful = (href: string) => {
  const person = people.get(href.replace("/people/", ""));
  return person !== undefined && purposesOf(person)[0] !== "other";
};

/** The pages of what `lineFor` names: the quests of someone, where they take a player and what only they have. */
export function namesFor(href: string): Named[] {
  const person = people.get(href.replace("/people/", ""));
  if (!person) return [];
  const { quests, gifts, pockets, worn } = personAt(person.address);
  const things = [...gifts.flatMap(({ wares }) => wares), ...pockets, ...worn];
  return [
    ...[...person.quests.flatMap(({ quest }) => quest), ...quests.map(({ name }) => name)].flatMap(questNamed), // prettier-ignore
    ...person.rides.flatMap(({ to }) => placeNamed(to)),
    ...things.flatMap(({ name, href: to }) => (to ? [{ name, href: to }] : [])),
  ];
}

/** The same as a sentence, for a map that says nothing else about them. */
export function sentenceFor(href: string, place: PlaceDocument): string | undefined {
  const first = firstFor(href, place);
  if (first === undefined) return undefined;
  const { person, purpose, line } = first;
  if (purpose === "quests") return `Starts the quest "${line}".`;
  if (purpose === "part") return `Appears in the quest "${line}".`;
  const rides = person.rides.filter(({ unconfirmed }) => !unconfirmed);
  if (purpose === "service" && rides.length > 0)
    return `Takes you to ${and([...new Set(rides.map(({ to }) => placeInText(to.name)))])}.`;
  return `${line}.`;
}

const homesIn = (habitats: readonly Habitat[]): PlaceDocument[] => [
  ...new Set(habitatsShown(habitats).map(({ place }) => placeDocuments.get(place.address)!)),
];
/** The addresses that a filter by place or by region finds them with. */
const addressesOf = (homes: readonly PlaceDocument[]) =>
  [...new Set(homes.flatMap(({ address, region }) => [address, region?.address ?? address]))]; // prettier-ignore
/** The regions of the filter, each with the places at which one of the cards is. */
function regionsOf(cards: readonly Card[]): PlaceGroup[] {
  const used = new Set(cards.flatMap(({ places }) => places));
  return regionsInOrder()
    .filter(({ address }) => used.has(address))
    .map(({ address, name }) => ({
      address,
      name,
      places: placesIn(address)
        .filter((place) => used.has(place.address))
        .map((place) => ({ address: place.address, name: titleOf(place) }))
        .toSorted((a, b) => a.name.localeCompare(b.name, "en")),
    }));
}

/** Such as `Ishgana`, or `17 places` for a crowd. */
function whereOf(person: PersonDocument): Piece[] {
  const sure = person.places.filter(isSure);
  const spots = [...new Map((sure.length > 0 ? sure : person.places).map(({ place }) => [placeTitle(place), place]))]; // prettier-ignore
  if (spots.length > 2) return [{ text: `${spots.length} places` }];
  return spots.flatMap(([name, place], at) => [...(at > 0 ? [{ text: " and " }] : []), { text: name, href: placePath(place) }]); // prettier-ignore
}
/** What someone does, as the pages of places say it. Whoever starts several quests says so. */
function toldFor(person: PersonDocument, purpose: Purpose): string | null {
  if (purpose === "other") return null;
  const line = lineOf(person, purpose);
  const quests = new Set(person.quests.map(({ quest }) => quest)).size;
  if (purpose === "quests") return `Starts "${line}"${quests > 1 ? ` and ${NUMBERS[quests - 1]} more` : ""}`; // prettier-ignore
  return purpose === "part" ? `Appears in "${line}"` : line;
}
function personCard(person: PersonDocument): Card {
  const picture = faceOf("person", person.address);
  const purposes = purposesOf(person);
  const line = toldFor(person, purposes[0]!);
  return {
    href: `/people/${person.address}`,
    name: person.name,
    ...(picture ? { picture, isCutout: isCutout("person", person.address) } : {}),
    ...(line ? { line } : {}),
    where: whereOf(person),
    ...(person.unconfirmed ? { unconfirmed: person.unconfirmed } : {}),
    kinds: Object.fromEntries(purposes.filter((each) => each in titles).map((each) => [each, toldFor(person, each)])), // prettier-ignore
    places: addressesOf(homesIn(person.places)),
    ...(countOf(person) > 1 ? { isShared: true } : {}),
  };
}

/** So many people make a place worth a heading of its own. */
const SEVERAL = 3;
/**
 * Everyone once, by the region where they are. First come those who do something for a player. A name that people in
 * several regions share belongs to none of them.
 */
export function peopleList(): CastData {
  const all = [...people.values()].map((person) => ({
    card: personCard(person),
    regions: new Set(homesIn(person.places).map(({ region, address }) => region?.address ?? address)), // prettier-ignore
    rank: purposes.indexOf(purposesOf(person)[0]!),
  }));
  const sorted = all.toSorted((a, b) => Number(a.card.isShared ?? false) - Number(b.card.isShared ?? false) || a.rank - b.rank || byName(a.card, b.card)); // prettier-ignore
  const regions = regionsInOrder();
  // A place with a few people stands above them instead of on each of their rows.
  const homes = Map.groupBy(sorted, ({ card }) => card.where?.length === 1 ? card.where[0]!.text : ""); // prettier-ignore
  for (const [name, own] of homes) {
    const href = own[0]!.card.where?.[0]?.href;
    if (href && isPlaceName(name) && own.length >= SEVERAL) for (const { card, regions: around } of own) if (around.size === 1) card.home = { name, href }; // prettier-ignore
  }
  const placed = new Set<Card>();
  const shelves = regions.map((region): Shelf => {
    const { scene } = photosOf("place", region.address);
    const own = sorted.filter((one) => one.regions.has(region.address) && one.regions.size === 1);
    for (const { card } of own) placed.add(card);
    return {
      id: region.address,
      title: region.name,
      href: placePath(region),
      ...(scene ? { picture: scene } : {}),
      cards: own.map(({ card }) => card),
    };
  });
  const rest = sorted.filter(({ card }) => !placed.has(card));
  const cards = sorted.map(({ card }) => card);
  return {
    shelves: [
      ...shelves,
      { id: "several", title: "In several regions", cards: rest.filter((one) => one.regions.size > 1).map(({ card }) => card) }, // prettier-ignore
      { id: "elsewhere", title: "Elsewhere", cards: rest.filter((one) => one.regions.size < 2).map(({ card }) => card) }, // prettier-ignore
    ].filter((shelf) => shelf.cards.length > 0),
    kinds: Object.entries(titles).flatMap(([id, title]) => (cards.some(({ kinds = {} }) => id in kinds) ? [{ id, title }] : [])), // prettier-ignore
    regions: regionsOf(cards),
  };
}

/**
 * The shelves go by the lowest level of a creature, which is the first number on its card. One that a player may never
 * meet can have a level and a health that nobody would expect, so it stands apart.
 */
const bands = [
  { id: "early", title: "Starting at level 1 or 2", to: 2 },
  { id: "middle", title: "Starting at level 3 to 6", to: 6 },
  { id: "late", title: "Starting at level 7 or higher", to: Infinity },
];
const DOUBTED = { id: "unconfirmed", title: "Unconfirmed" };

export function creatureList(): CastData {
  const shelves = [...bands, DOUBTED].map(({ id, title }): Shelf => ({ id, title, cards: [] }));
  for (const creature of creatures.values()) {
    const picture = faceOf("creature", creature.address);
    const { unconfirmed } = creature;
    const band = unconfirmed ? DOUBTED : bands.find(({ to }) => levelsOf(creature).from <= to)!;
    shelves
      .find(({ id }) => id === band.id)!
      .cards.push({
        href: `/creatures/${creature.address}`,
        name: creature.name,
        ...(picture ? { picture, isCutout: isCutout("creature", creature.address) } : {}),
        line: `Level ${levelText(creature)}`,
        ...(unconfirmed ? { unconfirmed } : {}),
        kinds: { [band.id]: null },
        places: addressesOf(homesIn(creature.places)),
      });
  }
  const shown = shelves.filter(({ cards }) => cards.length > 0);
  for (const { cards } of shown) cards.sort(byName);
  return {
    shelves: shown,
    kinds: shown.map(({ id, title }) => ({ id, title })),
    regions: regionsOf(shown.flatMap(({ cards }) => cards)),
  };
}
