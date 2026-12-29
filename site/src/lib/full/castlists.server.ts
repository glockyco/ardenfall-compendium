import { goodsOf } from "../../../../pipeline/src/publish/goods.ts";
import { isHouseKey } from "../../../../pipeline/src/publish/keys.ts";
import type { CreatureDocument, Habitat, PersonDocument, PlaceDocument } from "../../../../pipeline/src/publish/document.ts"; // prettier-ignore
import { byName, type Card, type Shelf } from "./castlist.ts";
import { countOf, faceOf, isCutout, isGuard, isSure } from "./cast.server.ts";
import { levelText, levelsOf } from "./creatures.server.ts"; // prettier-ignore
import { creatures, items, people, placeDocuments } from "./documents.server.ts";
import type { Named } from "./links.ts";
import { placeNamed, questNamed } from "./named.server.ts";
import { and } from "./words.ts";
import { questPartsAt } from "./questlinks.server.ts";
import { many, personAt, purposes, purposesOf, type Purpose } from "./people.server.ts";

/** The name of a place with what sets it apart from its namesakes. */
export const titleOf = ({ name, addition }: PlaceDocument) =>
  addition ? `${name} ${addition}` : name;

/** Where they are for certain, or where they may be when nobody knows. */
function placesOf(habitats: readonly Habitat[]): string[] {
  const sure = habitats.filter(isSure);
  const shown = sure.length > 0 ? sure : habitats;
  return [...new Set(shown.map(({ place }) => titleOf(placeDocuments.get(place.address)!)))];
}

/** What players look for. Who is there for another reason stands only in the whole list. */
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
      return isHouseKey(gift?.name ?? "") && opens.length > 0 ? "Gives you a house" : `Gives you ${gift?.name}`; // prettier-ignore
    }
    case "treasure":
      return `Has ${[...page.pockets, ...page.worn].find(({ isOnly }) => isOnly)?.name}`;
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
    return `Takes you to ${and([...new Set(rides.map(({ to }) => to.name))])}.`;
  return `${line}.`;
}

function personCard(person: PersonDocument, purpose: Purpose): Card {
  const picture = faceOf("person", person.address);
  return {
    href: `/people/${person.address}`,
    name: person.name,
    ...(picture ? { picture, isCutout: isCutout("person", person.address) } : {}),
    words: lineOf(person, purpose),
    places: placesOf(person.places),
    ...(countOf(person) > 1 ? { isShared: true } : {}),
  };
}

/** Someone who can do several things stands on each shelf that fits. */
export const peopleShelves = (): Shelf[] =>
  purposes
    .map((purpose) => ({
      id: purpose,
      title: titles[purpose] ?? null,
      cards: [...people.values()]
        .filter((person) => purposesOf(person).includes(purpose))
        .map((person) => personCard(person, purpose))
        .toSorted(byName),
    }))
    .filter(({ cards }) => cards.length > 0);

/** The shelves go by the lowest level of a creature, which is the first number on its card. */
const bands = [
  { id: "early", title: "Starting at level 1 or 2", to: 2 },
  { id: "middle", title: "Starting at level 3 to 6", to: 6 },
  { id: "late", title: "Starting at level 7 or higher", to: Infinity },
];

function creatureCard(creature: CreatureDocument): Card {
  const picture = faceOf("creature", creature.address);
  return {
    href: `/creatures/${creature.address}`,
    name: creature.name,
    ...(picture ? { picture, isCutout: isCutout("creature", creature.address) } : {}),
    line: `Level ${levelText(creature)}`,
    places: placesOf(creature.places),
  };
}
export function creatureShelves(): Shelf[] {
  const all = [...creatures.values()].toSorted((a, b) => a.name.localeCompare(b.name, "en"));
  let from = 0;
  return bands
    .map(({ id, title, to }) => {
      const own = all.filter(
        (creature) => levelsOf(creature).from > from && levelsOf(creature).from <= to,
      );
      from = to;
      return {
        id,
        title,
        cards: own.map(creatureCard),
      };
    })
    .filter(({ cards }) => cards.length > 0);
}
