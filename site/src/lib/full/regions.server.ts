import type {
  CreatureDocument,
  Habitat,
  PersonDocument,
} from "../../../../pipeline/src/publish/document.ts";
import { faceOf, isSure } from "./cast.server.ts";
import { lineOf, namesFor } from "./castlists.server.ts";
import { creatures, people, placeDocuments, placeTitle } from "./documents.server.ts";
import { onWorld } from "./insides.server.ts";
import { linked } from "./links.ts";
import { purposesOf } from "./people.server.ts";
import { figureOf } from "./photos.ts";
import { placePath } from "./placelinks.ts";
import { questRegions } from "./questlist.server.ts";
import type { PlaceRow } from "./rows.ts";
import { span } from "./words.ts";

/** Everything that lies at the places of a region, which the documents tell place by place. */
export function regionOf(address: string) {
  const own = new Set([address, ...placeDocuments.get(address)!.places.map((place) => place.address)]); // prettier-ignore
  const here = ({ places }: { places: readonly Habitat[] }) =>
    places.filter((habitat) => own.has(habitat.place.address) && isSure(habitat));
  const spotsOf = (all: readonly Habitat[]) => all.flatMap(({ spots, place }) => onWorld(spots, place.address)); // prettier-ignore

  const helperOf = (person: PersonDocument): PlaceRow[] => {
    // Someone who starts a quest can sell something as well.
    const purpose = purposesOf(person).find((each) => each === "trade" || each === "service");
    const homes = here(person);
    const [home] = homes;
    if (!home || !purpose) return [];
    const href = `/people/${person.address}`;
    const look = figureOf("person", faceOf("person", person.address));
    return [
      {
        id: `person-${person.address}`,
        kind: "people",
        name: person.name,
        href,
        ...(look ? { look } : {}),
        lines: [
          linked(lineOf(person, purpose), namesFor(href)),
          [{ text: placeTitle(home.place), href: placePath(home.place) }],
        ],
        spots: spotsOf(homes.slice(0, 1)),
      },
    ];
  };
  const beastOf = (creature: CreatureDocument): (PlaceRow & { from: number })[] => {
    const homes = here(creature);
    if (homes.length === 0) return [];
    const from = Math.min(...homes.map(({ level }) => level.from));
    const to = Math.max(...homes.map(({ level }) => level.to));
    const look = figureOf("creature", faceOf("creature", creature.address));
    return [
      {
        id: `creature-${creature.address}`,
        kind: "creatures",
        name: creature.name,
        href: `/creatures/${creature.address}`,
        ...(look ? { look } : {}),
        lines: [],
        value: `Level ${span(from, to)}`,
        spots: spotsOf(homes),
        from,
      },
    ];
  };
  const byName = (a: PlaceRow, b: PlaceRow) => a.name.localeCompare(b.name, "en");
  return {
    quests: questRegions().find(({ href }) => href === `/places/${address}`)?.quests ?? [],
    helpers: [...people.values()].flatMap(helperOf).toSorted(byName),
    beasts: [...creatures.values()].flatMap(beastOf).toSorted((a, b) => a.from - b.from || byName(a, b)), // prettier-ignore
  };
}
