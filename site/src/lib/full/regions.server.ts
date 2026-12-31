import type { CreatureDocument, Habitat, PlaceLink } from "../../../../pipeline/src/publish/document.ts"; // prettier-ignore
import { doubtOf, faceOf, habitatsShown, isCutout, isSure } from "./cast.server.ts";
import { namesFor } from "./castlists.server.ts";
import { creatures, placeTitle } from "./documents.server.ts";
import { onWorld } from "./insides.server.ts";
import { linked, type Piece, textOf } from "./links.ts";
import { figureOf } from "./photos.ts";
import { placePath } from "./placelinks.ts";
import { placeAt, restOf, servingAt } from "./places.server.ts";
import { questRegions } from "./questlist.server.ts";
import type { CardItem } from "./cards.ts";
import type { PlaceRow } from "./rows.ts";
import { isPlaceName, lower, span } from "./words.ts";

type Serving = ReturnType<typeof servingAt>[number] & { place: ReturnType<typeof placeAt> };

/** Such as `Ishgana, Akaga and Bisawa`, each with its page. */
const placesOf = (all: readonly PlaceLink[], named: (place: PlaceLink) => string): Piece[] => {
  const places = [...new Map(all.map((place) => [named(place), place]))];
  return places.flatMap(([name, place], at): Piece[] => [
    ...(at > 0 ? [{ text: at === places.length - 1 ? " and " : ", " }] : []),
    { text: at > 0 && !isPlaceName(name) ? lower(name) : name, href: placePath(place) },
  ]);
};
/** The places at which someone does the same under the same condition, such as `Ishgana. Only during a quest`. */
function whereabouts(serving: readonly Serving[]): Piece[][] {
  return [...Map.groupBy(serving, ({ when }) => when)].map(([when, same]) => [
    ...placesOf(
      same.map(({ place }) => place),
      placeTitle,
    ),
    ...(when ? [{ text: `, ${lower(when)}` }] : []),
  ]);
}
/** Everyone who sells something or does something for a player, as the pages of these places say it. */
function helpersAt(places: readonly Serving["place"][]): PlaceRow[] {
  const all = places.flatMap((place) =>
    servingAt(place).map((one): Serving => ({ ...one, place })),
  );
  // Two without a page are the same one if they do the same.
  const byPerson = Map.groupBy(all, ({ row, line }) => row.href ?? `${row.name}: ${line}`);
  return [...byPerson.values()].map((own, at): PlaceRow => {
    const [{ row }] = own as [Serving];
    const look = row.href && figureOf("person", faceOf("person", row.href.replace("/people/", "")));
    const byDeed = [...Map.groupBy(own, ({ line }) => line)];
    return {
      id: row.href ? row.id : `helper-${at}`,
      kind: "people",
      name: row.name,
      ...(row.href ? { href: row.href } : {}),
      ...(look ? { look } : {}),
      lines: byDeed.flatMap(([line, same]) => [
        linked(line, row.href ? namesFor(row.href) : []),
        ...whereabouts(same),
      ]),
      spots: own.flatMap(({ row: { spots }, place }) => onWorld(spots, place.address)),
    };
  });
}

/** Everything that lies at the places of a region, which the documents tell place by place. */
export function regionOf(address: string) {
  const region = placeAt(address);
  const own = [region, ...region.places.map((place) => placeAt(place.address))];
  const isHere = ({ place }: Habitat) => own.some((one) => one.address === place.address);
  const beastOf = (creature: CreatureDocument): (PlaceRow & CardItem & { from: number })[] => {
    // By the same rule as the list of creatures, so that both name the same ones here.
    const homes = habitatsShown(creature.places).filter(isHere);
    if (homes.length === 0) return [];
    const from = Math.min(...homes.map(({ level }) => level.from));
    const to = Math.max(...homes.map(({ level }) => level.to));
    const picture = faceOf("creature", creature.address);
    const doubt = homes.some(isSure) ? undefined : doubtOf(homes[0]!.conditions);
    return [
      {
        id: `creature-${creature.address}`,
        kind: "creatures",
        name: creature.name,
        href: `/creatures/${creature.address}`,
        line: `Level ${span(from, to)}`,
        ...(picture ? { picture } : {}),
        isCutout: isCutout("creature", creature.address),
        lines: [],
        // One that a player may never meet says where it is.
        ...(doubt
          ? {
              when: textOf(
                placesOf(
                  homes.map(({ place }) => place),
                  ({ name }) => name,
                ),
              ),
            }
          : {}),
        ...(doubt ? { unconfirmed: doubt } : {}),
        spots: homes.flatMap(({ spots, place }) => onWorld(spots, place.address)),
        from,
      },
    ];
  };
  const byName = (a: PlaceRow, b: PlaceRow) => a.name.localeCompare(b.name, "en");
  const helpers = helpersAt(own).toSorted(byName);
  const beasts = [...creatures.values()].flatMap(beastOf).toSorted((a, b) => a.from - b.from || byName(a, b)); // prettier-ignore
  return {
    quests: questRegions().find(({ href }) => href === `/places/${address}`)?.quests ?? [],
    helpers,
    beasts,
    /** What lies between the places. */
    rest: restOf(region, [...helpers, ...beasts]),
  };
}
