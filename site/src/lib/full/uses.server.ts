// What an item is for: where it takes a player, what it opens and which quest asks for it.
import type {
  Condition,
  ItemDocument,
  PlaceDocument,
} from "../../../../pipeline/src/publish/document.ts";
import { isHouseKey } from "../../../../pipeline/src/publish/keys.ts";
import { isDemo } from "#lib/build.ts";
import { demoPath, guidePath } from "#lib/site.ts";
import { demoUses, noBrewing } from "../guide/items.ts";
import { items, placeDocuments } from "./documents.server.ts";
import { spotsAt } from "./insides.server.ts";
import type { SourceGroup, WayRow } from "./itemsources.ts";
import { kindOf } from "./kinds.ts";
import { linked, type Piece } from "./links.ts";
import { peopleNamed } from "./named.server.ts";
import { photosOf, questPhoto } from "./photos.server.ts";
import { viewOf } from "./photos.ts";
import { questLook, questPartsAt } from "./questlinks.server.ts";
import { questUrl } from "./quests.server.ts";
import { confirmed, isSteady, isUnconfirmed } from "./sources.ts";
import { wayOf } from "./ways.server.ts";
import { and, atPlace, lower, one, several } from "./words.ts";
import { placePath } from "./placelinks.ts";

/** One thing that an item is for, as a row that the map beside it can show. */
export type UseRow = WayRow;
export interface ItemUses {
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
const flights = new Map<string, Map<string, { way: Condition; places: Set<string> }>>();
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
const isBehind = ({ kind, text }: Condition) => kind === "locked" && text.startsWith("Behind ");
for (const { name, address, type, versions } of items.values())
  for (const { facts, sources } of versions)
    for (const source of confirmed(sources)) {
      const { place, conditions } = source;
      const worth = /^(?:Key|Quest item|Note)$/.test(type) ? Infinity : facts.value;
      for (const condition of conditions)
        for (const { address: needed } of condition.items) {
          if (needed === null) continue;
          if (condition.kind === "way" && place) {
            const own = flights.get(needed) ?? new Map<string, { way: Condition; places: Set<string> }>(); // prettier-ignore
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
  return places.size < islands.size ? `${WORDS[places.size]} of the ${lower(WORDS[islands.size]!)}: ${where}.` : `${where.charAt(0).toUpperCase()}${where.slice(1)}.`; // prettier-ignore
}

/** Where the item takes a player who can't walk there, and who has what else the way asks for. */
function flightRows(address: string): UseRow[] {
  return [...(flights.get(address)?.values() ?? [])].map(({ way, places }, at) => {
    const isIslands = isDemo && [...places].every(sideOf);
    // The page is about this one, so it is no link here.
    const pieces = wayOf([way])!.map(({ text, href }) => (href === `/items/${address}` || !href ? { text } : { text, href })); // prettier-ignore
    return {
      ...NOTHING,
      id: `flight-${at + 1}`,
      kind: "ways",
      name: isIslands ? "Floating islands" : andMore([...places]),
      // The Demo's guide shows the flight step by step.
      ...(isIslands
        ? {
            href: `${demoPath}#islands`,
            look: viewOf(questPhoto(guidePath.replace("/quests/", ""), "scene-island"))!,
          }
        : {}),
      lines: [...(isIslands ? [[{ text: islandsOf(places) }]] : []), pieces],
    };
  });
}

/** The interior behind a door that has its name. */
const interiorAt = (name: string): PlaceDocument | undefined =>
  [...placeDocuments.values()].find((place) => place.type === "Interior" && place.name === name);

/** `Tin Cup and Brass Key lie there`, with a link to each. */
function sentenceOf(names: readonly Piece[], [one, many]: readonly [string, string]): Piece[] {
  return [
    ...names.flatMap((piece, at): Piece[] => [
      ...(at > 0 ? [{ text: at === names.length - 1 ? " and " : ", " }] : []),
      piece,
    ]),
    { text: names.length > 1 ? many : one },
  ];
}

function doorRows({ name: item, address, uses }: ItemDocument): UseRow[] {
  return uses.opens.map(({ name, owners, place, spot, unconfirmed }, at) => {
    const interior = interiorAt(name);
    // The game calls the door of a house only a door. Whoever it belongs to lives there.
    const isHouse = name === "Door" && owners.length > 0;
    const what = isHouseKey(item)
      ? "your house"
      : isHouse
        ? `the house of ${and(owners.map((owner) => owner.name))}`
        : name === "Door"
          ? "a door"
          : interior
            ? name
            : `the ${name}`;
    const all = [...(behind.get(address) ?? [])]
      .toSorted(([, a], [, b]) => (a.worth === b.worth ? 0 : b.worth - a.worth))
      .map(([to, { name: called }]): Piece => ({ text: called, href: `/items/${to}` }));
    const inside =
      all.length <= NAMED
        ? all
        : [...all.slice(0, NAMED - 1), { text: `${all.length - NAMED + 1} more things` }];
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
        ...(inside.length > 0
          ? [[{ text: "The " }, ...sentenceOf(inside, [" lies inside.", " lie inside."])]]
          : []),
        ...(unconfirmed ? [[{ text: `Unconfirmed. ${unconfirmed}` }]] : []),
      ],
      ...(unconfirmed ? { unconfirmed } : {}),
      spots: spotsAt([spot], place.address),
    };
  });
}

/** Every lock that a lockpick opens, by its place, with how hard it is. */
function lockRows(): UseRow[] {
  const levelOf = (conditions: readonly Condition[]) =>
    conditions.map((condition) => (condition.kind === "locked" && !isBehind(condition) ? /lockpick \(([^)]+)\)/.exec(condition.text)?.[1] : undefined)).find(Boolean); // prettier-ignore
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
        return level === undefined ? [] : [{ what, count, level: isCrime ? `${level}, but a crime` : level }]; // prettier-ignore
      });
      if (locked.length === 0) return [];
      const kinds = [...Map.groupBy(locked, ({ what, level }) => `${what}|${level}`).values()];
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
            kinds.map((same) => {
              const [{ what, level }] = same as [(typeof same)[number]];
              const count = same.reduce((sum, each) => sum + each.count, 0);
              const text = `${count > 1 ? `${count} ${several(what)}` : one(what)}, ${level}`;
              return { text: `${text.charAt(0).toUpperCase()}${text.slice(1)}. ` };
            }),
          ],
        },
      ];
    },
  );
}

/** The quests that take it and those whose steps lead to it. A reward says nothing about what it is for. */
function questRows({
  address,
  type,
  versions,
  uses,
}: ItemDocument): (UseRow & { isReward: boolean })[] {
  const told = new Set([
    ...uses.quests.flatMap(({ quest }) => quest ?? []),
    ...versions.flatMap(({ sources }) =>
      confirmed(sources).flatMap(({ kind, from }) => (kind === "reward" && from ? [from] : [])),
    ),
  ]);
  const taken = uses.quests.flatMap(({ quest, text, people }, at) => {
    if (quest === null) return [];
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
  const parts = questPartsAt(`/items/${address}`, told).map(({ name, href, look, text }, at) => ({
    ...NOTHING,
    id: `quest-part-${at + 1}`,
    kind: "quests",
    name,
    href,
    ...(look ? { look } : {}),
    lines: [[{ text }]],
    isReward: text.startsWith("A reward"),
  }));
  return [...taken, ...parts];
}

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
    texts: item.uses.quests.flatMap(({ quest, text, people }) => (quest === null ? [linked(text, peopleNamed(people))] : [])), // prettier-ignore
    isFirst: isAsked || /^(?:Recipe|Key|Quest item)$/.test(item.type),
  };
}
