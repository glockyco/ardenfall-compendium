// What an item is for: where it takes a player, what it opens and which quest asks for it.
import { itemUrl } from "./itemlinks.server.ts";
import type {
  Condition,
  ItemDocument,
  PlaceDocument,
} from "../../../../pipeline/src/publish/document.ts";
import { isHouseKey } from "../../../../pipeline/src/publish/keys.ts";
import { isDemo } from "#lib/build.ts";
import { islandsPath } from "#lib/guide/islands.ts";
import { demoUses, islandFlight, noBrewing } from "../guide/items.ts";
import { items, placeDocuments, questUrl } from "./documents.server.ts";
import { spotsAt } from "./insides.server.ts";
import type { SourceGroup, WayRow } from "./itemsources.ts";
import { kindOf } from "./kinds.ts";
import { linked, type Piece } from "./links.ts";
import { peopleNamed } from "./named.server.ts";
import { photosOf } from "./photos.server.ts";
import { viewOf } from "./photos.ts";
import { questLook, questPartsAt, rolesOf } from "./questlinks.server.ts";
import { confirmed, isSteady, isUnconfirmed, levelsOf } from "./sources.ts";
import { wayOf } from "./ways.server.ts";
import { and, atPlace, capitalized, isPlain, lower, one, several } from "./words.ts";
import { placePath } from "./placelinks.ts";

/** One thing that an item is for, as a row that the map beside it can show. */
type UseRow = WayRow;
interface ItemUses {
  /** What a fold holds, because it would push the sources away. */
  rest: SourceGroup[];
  /** What a player has to know before anything else, such as that nobody needs it. */
  note: string | null;
  rows: UseRow[];
  /** What a quest without a name does with it. */
  texts: Piece[][];
  /** What it is for matters more than where it is. */
  isFirst: boolean;
}

const ALONE = { isSummed: false, isBulk: false };
const NOTHING = { ...ALONE, lines: [], spots: [] };
/** So many names stand in one line. */
const FEW = 3;
/** So many places with a lock stand open. */
const MOST = 6;
const andMore = (names: readonly string[]) =>
  names.length <= FEW ? and(names) : `${names.slice(0, FEW - 1).join(", ")} and ${names.length - FEW + 1} more`; // prettier-ignore

/** Every place that a player only gets to with this item, by the sentence that says how. */
interface Flight {
  readonly way: Condition;
  readonly places: Set<string>;
}
const flights = new Map<string, Map<string, Flight>>();
interface Treasure {
  readonly name: string;
  /** What is worth the most comes first, and before that what opens or tells something. */
  readonly worth: number;
}
/** What always lies behind a door that a key opens, by the address of the key and that of the thing. */
const behind = new Map<string, Map<string, Treasure>>();
/** Nobody opens a door for something that is worth less. In Diyuul. */
const TREASURE = 20;
/** So many things behind a door stand by name. */
const NAMED = 5;
/** Whether a lock is that of a door on the way, and not that of the thing itself. */
const isBehind = (condition: Condition) => condition.kind === "locked" && condition.of === "door";
for (const { name, address, type, versions } of items.values())
  for (const { facts, sources } of versions)
    for (const source of confirmed(sources)) {
      const { place, conditions } = source;
      const worth = /^(?:Key|Quest item|Note)$/.test(type) ? Infinity : facts.value;
      for (const condition of conditions)
        for (const { address: needed } of condition.items) {
          if (needed === null) continue;
          if (condition.kind === "way" && place) {
            const own = flights.get(needed) ?? new Map<string, Flight>();
            const flight = own.get(condition.text) ?? { way: condition, places: new Set<string>() };
            flight.places.add(place.name);
            flights.set(needed, own.set(condition.text, flight));
          }
          if (isBehind(condition) && isSteady(source) && worth >= TREASURE)
            behind.set(
              needed,
              (behind.get(needed) ?? new Map<string, Treasure>()).set(address, { name, worth }),
            );
        }
    }

/** How a floating island is told from the others, such as `southwest of Bisawa`. */
const sideOf = (name: string) => /^Floating island (.+)$/.exec(name)?.[1];
const islands = new Set([...items.values()].flatMap(({ versions }) => versions.flatMap(({ sources }) => confirmed(sources).flatMap(({ place }) => (place && sideOf(place.name) ? place.name : []))))); // prettier-ignore
const WORDS = ["No", "One", "Two", "Three", "Four", "Five", "Six"];

/** `Three of the four, southwest, south and southeast of Bisawa.` All of them lie around one place. */
function islandsOf(places: ReadonlySet<string>): string {
  const sides = [...places].map((name) => sideOf(name)!.split(" of "));
  const [[, around] = []] = sides;
  const where = `${and(sides.map(([side]) => side!))} of ${around}`;
  return places.size < islands.size ? `${WORDS[places.size]} of the ${lower(WORDS[islands.size]!)}: ${where}.` : `${capitalized(where)}.`; // prettier-ignore
}

/** Where the item takes a player who can't walk there, and who has what else the way asks for. */
function flightRows(address: string): UseRow[] {
  const all = [...(flights.get(address)?.values() ?? [])];
  const isIsland = ({ places }: Flight) => isDemo && [...places].every(sideOf);
  const [toIslands, others] = [all.filter(isIsland), all.filter((flight) => !isIsland(flight))];
  // One flight goes to all islands in a row.
  const [first] = toIslands;
  const tour: Flight[] = first
    ? [{ way: { ...first.way, text: islandFlight }, places: new Set(toIslands.flatMap(({ places }) => [...places])) }] // prettier-ignore
    : [];
  return [...tour, ...others].map((flight, at) => {
    const { way, places } = flight;
    const isIslands = isIsland(flight);
    // The page is about this one, so it is no link here.
    const pieces = wayOf([way])!.map(({ text, href }) => (href?.split("#")[0] === `/items/${address}` || !href ? { text } : { text, href })); // prettier-ignore
    return {
      ...NOTHING,
      id: `flight-${at + 1}`,
      kind: "ways",
      name: isIslands ? "Floating islands" : andMore([...places]),
      ...(isIslands
        ? {
            href: islandsPath,
            look: viewOf(photosOf("place", "floating-islands").scene)!,
          }
        : {}),
      lines: [...(isIslands ? [[{ text: islandsOf(places) }]] : []), pieces],
    };
  });
}

/** The interior behind a door that has its name. */
export const interiorAt = (name: string): PlaceDocument | undefined =>
  [...placeDocuments.values()].find((place) => place.type === "Interior" && place.name === name);

/** `Tin Cup and Brass Key.`, with a link to each. */
function sentenceOf(names: readonly Piece[]): Piece[] {
  return [
    ...names.flatMap((piece, at): Piece[] => [
      ...(at > 0 ? [{ text: at === names.length - 1 ? " and " : ", " }] : []),
      piece,
    ]),
    { text: "." },
  ];
}

/** What a key opens: `the house of Ann`, `Old Cellar` or `the Iron Gate`. The game calls the door of a house only a door. */
export function openedBy(
  key: string,
  { name, owners }: Pick<ItemDocument["uses"]["opens"][number], "name" | "owners">,
): string {
  if (isHouseKey(key)) return "your house";
  if (name !== "Door") return interiorAt(name) ? name : `the ${name}`;
  // Whoever it belongs to lives there.
  return owners.length > 0 ? `the house of ${and(owners.map((owner) => owner.name))}` : "a door";
}

function doorRows({ name: item, address, uses }: ItemDocument): UseRow[] {
  return uses.opens.map(({ name, owners, place, spot, unconfirmed }, at) => {
    const interior = interiorAt(name);
    const what = openedBy(item, { name, owners });
    const all = [...(behind.get(address) ?? [])]
      .toSorted(([, a], [, b]) => (a.worth === b.worth ? 0 : b.worth - a.worth))
      .map(([to, { name: called }]): Piece => ({
        text: called,
        href: itemUrl({ name: called, address: to }),
      }));
    const inside = all.length <= NAMED ? all : [...all.slice(0, NAMED - 1), { text: "more" }];
    const look = interior && viewOf(photosOf("place", interior.address).scene);
    return {
      ...ALONE,
      id: `door-${at + 1}`,
      kind: "doors",
      name: `Opens ${what}`,
      label: name === "Door" ? `Door ${atPlace(place.name)}` : name,
      ...(interior ? { href: `/places/${interior.address}` } : {}),
      ...(look ? { look } : {}),
      lines: [
        [{ text: place.name, href: placePath(place) }],
        ...(inside.length > 0 ? [[{ text: "Inside you find the " }, ...sentenceOf(inside)]] : []),
        ...(unconfirmed ? [[{ text: `Unconfirmed. ${unconfirmed}` }]] : []),
      ],
      ...(unconfirmed ? { unconfirmed } : {}),
      spots: spotsAt([spot], place.address),
    };
  });
}

/** From the easiest lock to the hardest. */
const LEVELS = ["Very Easy", "Easy", "Medium", "Hard", "Very Hard"];
/** `a chest`, `the Seaworn Chest` or `Gekki's Cache`. A name in the plural that ends in "goods" takes no article. */
const named = (what: string) =>
  isPlain(what) || /'s |goods$/i.test(what) ? one(what) : `the ${what}`;
/** Every lock that a lockpick opens, by its place, with how hard it is. */
function lockRows(): UseRow[] {
  const levelOf = (conditions: readonly Condition[]) => levelsOf(conditions)[0];
  return [...placeDocuments.values()].flatMap(
    ({ address, name, doors, containers, ways }): UseRow[] => {
      const locked = [
        ...containers.filter((row) => !isUnconfirmed(row)),
        // Some doors have the name of what lies behind them, and two of them would make two of that.
        ...doors.filter((row) => !isUnconfirmed(row)).map((row) => ({ ...row, name: "Door" })),
        ...ways.flatMap(({ out }) => (out ? [{ name: "Door", count: 1, conditions: out.conditions }] : [])), // prettier-ignore
      ].flatMap(({ name: what, count, conditions }) => {
        const level = levelOf(conditions);
        const isCrime = conditions.some(({ kind }) => kind === "theft");
        return level === undefined ? [] : [{ what, count, level, isCrime }]; // prettier-ignore
      });
      if (locked.length === 0) return [];
      const countedIn = (own: typeof locked) =>
        [...Map.groupBy(own, ({ what }) => what)].map(([what, same]) => {
          const count = sum(same);
          return count > 1 ? `${count} ${several(what)}` : named(what);
        });
      const levels = [...Map.groupBy(locked, ({ level }) => level)].toSorted(([a], [b]) => LEVELS.indexOf(a) - LEVELS.indexOf(b)); // prettier-ignore
      const crimes = locked.filter(({ isCrime }) => isCrime);
      const sum = (own: typeof locked) => own.reduce((total, { count }) => total + count, 0);
      const crimesIn = () =>
        [...Map.groupBy(crimes, ({ what }) => what)].map(([what, same]) => {
          const [some, all] = [sum(same), sum(locked.filter((each) => each.what === what))];
          return `${some < all ? `${some} of ` : ""}${all > 1 ? `the ${several(what)}` : isPlain(what) ? `the ${lower(what)}` : named(what)}`;
        });
      const look = viewOf(photosOf("place", address).scene);
      return [
        {
          ...NOTHING,
          id: `locks-${address}`,
          kind: "places",
          name,
          href: `/places/${address}`,
          ...(look ? { look } : {}),
          lines: [
            [
              {
                text: `You can open ${levels.map(([level, own], at) => `${at === 0 ? "" : at === levels.length - 1 ? ", and " : ", "}${and(countedIn(own))} (${level})`).join("")}.${crimes.length === 0 ? "" : crimes.length === locked.length ? (sum(locked) === 1 ? " That is a crime." : " Opening any of them is a crime.") : ` ${capitalized(and(crimesIn()))} belong${sum(crimes) === 1 ? "s" : ""} to someone, and opening ${sum(crimes) === 1 ? "it" : "them"} is a crime.`}`,
              },
            ],
          ],
        },
      ];
    },
  );
}

/** The quests that take it and those whose steps lead to it. A reward says nothing about what it is for. */
/** Whether the guide of the quest tells what the item does there, so that `You can use it at the vent.` adds nothing. */
function isGuided(address: string, { quest, text }: ItemDocument["uses"]["quests"][number]) {
  if (!text.startsWith("You can use it at ")) return false;
  const roles = rolesOf(`/items/${address}`);
  return quest === null ? roles.size > 0 : roles.has(quest);
}
function questRows({
  address,
  type,
  versions,
  uses,
}: ItemDocument): (UseRow & { isReward: boolean })[] {
  const told = new Set([
    ...uses.quests.flatMap((use) => (isGuided(address, use) ? [] : (use.quest ?? []))),
    ...versions.flatMap(({ sources }) =>
      confirmed(sources).flatMap(({ kind, from }) => (kind === "reward" && from ? [from] : [])),
    ),
  ]);
  const taken = uses.quests.flatMap((use, at) => {
    const { quest, text, people } = use;
    if (quest === null || isGuided(address, use)) return [];
    const [href, look] = [questUrl(quest), questLook(quest)];
    return [
      {
        ...NOTHING,
        id: `quest-${at + 1}`,
        kind: "quests",
        name: quest,
        ...(href ? { href } : {}),
        ...(look ? { look } : {}),
        // "Quest item." stands below the name of the item already.
        lines: text === `${type}.` ? [] : [linked(text, peopleNamed(people))],
        isReward: false,
      },
    ];
  });
  const parts = questPartsAt(`/items/${address}`, told).map(
    ({ name, href, look, text, pieces }, at) => ({
      ...NOTHING,
      id: `quest-part-${at + 1}`,
      kind: "quests",
      name,
      href,
      ...(look ? { look } : {}),
      lines: [[...pieces]],
      isReward: text.startsWith("A reward"),
    }),
  );
  return [...taken, ...parts];
}

if (isDemo)
  for (const address of Object.keys(demoUses))
    if (!items.has(address)) throw new Error(`guide/items.ts names ${address}, which has no page`);

const isLockpick = ({ address }: ItemDocument) => address === "lockpick";

export function usesOf(item: ItemDocument): ItemUses {
  const quests = questRows(item);
  const locks = isLockpick(item) ? lockRows() : [];
  const rows = [
    ...flightRows(item.address),
    ...doorRows(item),
    ...locks.slice(0, MOST),
    ...quests.map(({ isReward: _, ...row }) => row),
  ];
  const isAsked = rows.length > quests.length || quests.some(({ isReward }) => !isReward);
  const own = isDemo ? demoUses[item.address] : undefined;
  const isIngredient = kindOf(item.type).id === "ingredients" && item.uses.ingredientOf.length === 0; // prettier-ignore
  return {
    note: own ?? (isDemo && isIngredient ? `${noBrewing}${isAsked ? "" : ", so you can only sell it"}.` : null), // prettier-ignore
    rows,
    rest: locks.length > MOST ? [{ id: "locks", title: "Locks", notes: [], rows: locks.slice(MOST) }] : [], // prettier-ignore
    texts: item.uses.quests.filter((use) => !isGuided(item.address, use)).flatMap(({ quest, text, people }) => (quest === null ? [linked(text, peopleNamed(people))] : [])), // prettier-ignore
    isFirst: isAsked || /^(?:Recipe|Key|Quest item)$/.test(item.type),
  };
}
