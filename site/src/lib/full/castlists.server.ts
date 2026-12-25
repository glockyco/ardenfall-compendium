import type { CreatureDocument, Habitat, PersonDocument, PlaceDocument } from "../../../../pipeline/src/publish/document.ts"; // prettier-ignore
import type { Card, Shelf } from "./castlist.ts";
import { countOf, faceOf, isCutout, isSure, notable } from "./cast.server.ts";
import { hardestHit, levelText } from "./creatures.server.ts"; // prettier-ignore
import { creatures, placeDocuments } from "./documents.server.ts";
import { many, personAt, purposes, purposesOf, type Purpose } from "./people.server.ts";
import { lower } from "./words.ts";

/** Where they are for certain, or where they may be when nobody knows. */
function placesOf(habitats: readonly Habitat[]): string[] {
  const sure = habitats.filter(isSure);
  const shown = sure.length > 0 ? sure : habitats;
  return [...new Set(shown.map(({ place }) => placeDocuments.get(place.address)!.name))];
}

const titles: Record<Purpose, string> = {
  quests: "Quest givers",
  trade: "Merchants",
  service: "Travel and services",
  part: "Part of a quest",
  gift: "Gifts",
  treasure: "Unique items",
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
function lineOf(person: PersonDocument, purpose: Purpose): string {
  const { quests, rides, teaches, services, address } = person;
  const page = personAt(address);
  switch (purpose) {
    case "quests":
      return quests[0]?.quest ?? "";
    case "trade": {
      const [kind] = shopOf(address).filter((each) => each !== "Miscellaneous");
      return `Sells ${kind ? lower(kind) : many(person.sells[0]!.type)}`;
    }
    case "service":
      if (rides.length > 0) return `Travel to ${firstOf([...new Set(rides.map(({ to }) => to.name))])}`; // prettier-ignore
      if (teaches.length > 0) return `Trains ${firstOf(teaches.map(({ skill }) => skill))}`;
      return SERVICES[services[0]!.kind];
    case "part":
      return page.quests[0]?.name ?? "";
    case "gift":
      return `Gives you ${page.gifts[0]?.wares[0]?.name}`;
    case "treasure":
      return `Has ${[...page.pockets, ...page.worn].find(({ isOnly }) => isOnly)?.name}`;
  }
}

/**
 * The first thing that a player gets from someone, by the address of their page. On the page of a place, someone who
 * shares a name with others starts only the quests that start there.
 */
export function lineFor(href: string, place?: PlaceDocument): string | undefined {
  const person = notable.get(href.replace("/people/", ""));
  const [purpose] = person ? purposesOf(person) : [];
  if (!person || !purpose) return undefined;
  const line = lineOf(person, purpose);
  // In a list of quest givers the name of the quest is enough.
  if (purpose === "quests") {
    const isHere = place === undefined || countOf(person) === 1 || place.quests.some(({ quest }) => quest === line); // prettier-ignore
    return isHere ? `Starts "${line}"` : undefined;
  }
  return purpose === "part" ? `Part of "${line}"` : line;
}

function personCard(person: PersonDocument, purpose: Purpose): Card {
  const picture = faceOf("person", person.address);
  return {
    href: `/people/${person.address}`,
    name: person.name,
    ...(picture ? { picture, isCutout: isCutout("person", person.address) } : {}),
    line: lineOf(person, purpose),
    brief: lineFor(`/people/${person.address}`)!,
    places: placesOf(person.places),
  };
}

/** Someone who can do several things stands on each shelf that fits. */
export const peopleShelves = (): Shelf[] =>
  purposes
    .map((purpose) => ({
      id: purpose,
      title: titles[purpose],
      cards: [...notable.values()]
        .filter((person) => purposesOf(person).includes(purpose))
        .toSorted((a, b) => a.name.localeCompare(b.name, "en"))
        .map((person) => personCard(person, purpose)),
    }))
    .filter(({ cards }) => cards.length > 0);

/** The level at which a player meets most of them. */
function usualLevel({ places, forms }: CreatureDocument): number {
  const met = places.flatMap(({ level, most }) => Array.from({ length: Math.max(1, most) }, () => level.from)); // prettier-ignore
  const levels = met.length > 0 ? met : forms.map(({ level }) => level);
  return levels.toSorted((a, b) => a - b)[Math.floor(levels.length / 2)] ?? 1;
}
const bands = [
  { id: "early", title: "Mostly level 1 to 4", to: 4 },
  { id: "middle", title: "Mostly level 5 to 8", to: 8 },
  { id: "late", title: "Mostly level 9 or higher", to: Infinity },
];

function creatureCard(creature: CreatureDocument): Card {
  const picture = faceOf("creature", creature.address);
  const hit = hardestHit(creature);
  return {
    href: `/creatures/${creature.address}`,
    name: creature.name,
    ...(picture ? { picture, isCutout: isCutout("creature", creature.address) } : {}),
    line: `Level ${levelText(creature)}${hit > 0 ? "" : ", harmless"}`,
    places: placesOf(creature.places),
  };
}
export function creatureShelves(): Shelf[] {
  const all = [...creatures.values()].toSorted((a, b) => a.name.localeCompare(b.name, "en"));
  let from = 0;
  return bands
    .map(({ id, title, to }) => {
      const own = all.filter(
        (creature) => usualLevel(creature) > from && usualLevel(creature) <= to,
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
