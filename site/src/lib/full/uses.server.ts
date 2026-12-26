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
import { castUrl } from "./cast.server.ts";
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
import { confirmed, isUnconfirmed } from "./sources.ts";
import { linksOf } from "./ways.server.ts";
import { and, atPlace, one, several } from "./words.ts";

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
/** What lies behind a door that a key opens, by the address of the key. */
const behind = new Map<string, Map<string, string>>();
for (const { name, address, versions } of items.values())
  for (const { sources } of versions)
    for (const { place, conditions } of confirmed(sources))
      for (const condition of conditions)
        for (const { address: needed } of condition.items) {
          if (needed === null) continue;
          if (condition.kind === "way" && place) {
            const own = flights.get(needed) ?? new Map<string, { way: Condition; places: Set<string> }>(); // prettier-ignore
            const flight = own.get(condition.text) ?? { way: condition, places: new Set<string>() };
            flight.places.add(place.name);
            flights.set(needed, own.set(condition.text, flight));
          }
          if (condition.kind === "locked" && condition.text.startsWith("Behind "))
            behind.set(
              needed,
              (behind.get(needed) ?? new Map<string, string>()).set(address, name),
            );
        }

/** The islands of the Demo have a part in its guide, with the flight step by step. */
function flightRows(address: string): UseRow[] {
  return [...(flights.get(address)?.values() ?? [])].map(({ way, places }, at) => {
    const isIslands = [...places].every((name) => /^Floating island/.test(name));
    const count = places.size > 1 ? `${["Two", "Three", "Four", "Five"][places.size - 2] ?? places.size} floating islands` : "A floating island"; // prettier-ignore
    return {
      ...NOTHING,
      id: `flight-${at + 1}`,
      kind: "ways",
      name: isIslands ? count : andMore([...places]),
      ...(isDemo && isIslands
        ? {
            href: `${demoPath}#islands`,
            look: viewOf(questPhoto(guidePath.replace("/quests/", ""), "scene-island"))!,
          }
        : {}),
      lines: [linked(way.text, linksOf(way.items.filter((other) => other.address !== address)))], // prettier-ignore
    };
  });
}

/** The interior behind a door that has its name. */
const interiorAt = (name: string): PlaceDocument | undefined =>
  [...placeDocuments.values()].find((place) => place.type === "Interior" && place.name === name);

/** `Ann and Bo live there`, with a link to everyone who has a page. */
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
        ? `a house ${atPlace(place.name)}`
        : name === "Door"
          ? "a door"
          : interior
            ? name
            : `the ${name}`;
    const people = owners.map((owner): Piece => {
      const href = castUrl(owner);
      return { text: owner.name, ...(href ? { href } : {}) };
    });
    const inside = [...(behind.get(address) ?? [])].map(([to, called]) => ({ text: called, href: `/items/${to}` })); // prettier-ignore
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
        ...(isHouse
          ? [sentenceOf(people, [" lives there.", " live there."])]
          : [[{ text: place.name, href: `/places/${place.address}` }]]),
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
    conditions.map(({ kind, text }) => (kind === "locked" ? /lockpick \(([^)]+)\)/.exec(text)?.[1] : undefined)).find(Boolean); // prettier-ignore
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
