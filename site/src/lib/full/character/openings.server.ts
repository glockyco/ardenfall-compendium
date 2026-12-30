import { theOwn } from "../../../../../pipeline/src/publish/roles.ts";
import { itemUrl } from "../itemlinks.server.ts";
import type {
  CharacterStat,
  Condition,
  GuidePart,
  PlaceDocument,
  Reward,
  Spot,
} from "../../../../../pipeline/src/publish/document.ts";
import type { LockLevel } from "../../../../../pipeline/src/rules/scaling.ts";
import { character } from "#lib/build.ts";
import { lookOf } from "../cast.server.ts";
import { creation, items, placeDocuments } from "../documents.server.ts";
import type { Piece } from "../links.ts";
import type { Look } from "../photos.ts";
import { viewOf } from "../photos.ts";
import { photosOf, questPhoto } from "../photos.server.ts";
import { quests, questUrlAt } from "../documents.server.ts";
import { confirmed, getting, isSteady, isUnconfirmed, levelsOf, type Source } from "../sources.ts";
import { and, atPlace, span } from "../words.ts";
import { houseAt } from "../houses.server.ts";
import type { Check } from "./next.ts";
import { isGiverKnown, rowOf, type RewardRow } from "./creation.server.ts";

/** A reply, a gap or a thing that opens with enough points. */
export type CheckRow = RewardRow & Check & { isNamed: boolean };
/** Something behind a lock that a lockpick opens. */
export interface LockRow {
  id: string;
  name: string;
  href: string;
  look: Look | undefined;
  /** The name of its level, such as `Very Easy`. */
  level: string;
  isCrime: boolean;
  lines: Piece[][];
}

interface Step {
  /** The quest with the address of the step on its page. */
  quest: Piece & { href: string };
  title: string | null;
  /** The picture that the step has for itself. */
  look: Look | undefined;
}
/** The step of a written quest that asks for these points, such as `Strength 5`, and speaks of the same thing. */
function stepWith(need: string, { kind, text, quest }: Reward): Step | undefined {
  const isThing = kind === "object" || kind === "lock";
  if (!isThing && quest === null) return undefined;
  const asked = new RegExp(`(?<!\\p{L})${need}(?!\\d)`, "u");
  for (const { address, name, guide } of quests.values()) {
    const url = questUrlAt(address);
    if (!guide || !url || (quest !== null && quest !== name)) continue;
    const about = isThing ? text.toLowerCase() : "";
    const found = stepIn(guide.steps, asked, about, null);
    if (!found?.id) continue;
    const [, own, file] = /^quests\/([^/]+)\/(.+)$/.exec(found.part.picture ?? "") ?? [];
    return {
      quest: { text: name, href: `${url}#${found.id}` },
      title: found.part.title?.text ?? null,
      look: own && file ? viewOf(questPhoto(own, file)) : undefined,
    };
  }
  return undefined;
}
/** A step without an address of its own is close below the last one before it that has one. */
function stepIn(
  parts: readonly GuidePart[],
  asked: RegExp,
  about: string,
  above: string | null,
): { id: string | null; part: GuidePart } | null {
  let last = above;
  for (const part of parts) {
    last = part.id ?? last;
    const words = [...(part.title ? [part.title] : []), ...part.texts].map(({ text }) => text).join(" "); // prettier-ignore
    if (asked.test(words) && words.toLowerCase().includes(about)) return { id: last, part };
    const found = stepIn([...part.parts, ...part.folds], asked, about, last);
    if (found) return found;
  }
  return null;
}

/** What a player does with a thing, because its name alone doesn't say it. */
const DEEDS: Readonly<Record<string, string>> = {
  "Heavy Board": "Shove away",
  Vent: "Unblock",
  "strength Bloodbound Heart": "Destroy",
  "alteration_magic Bloodbound Heart": "Merge with",
};
/** `in Westford and Eastford`, or each place with its own word where those differ. */
function inPlaces(names: readonly string[]): string {
  const all = names.map((name) => atPlace(name));
  return all.every((one) => one.startsWith("in ")) ? `in ${and(all.map((one) => one.slice(3)))}` : and(all); // prettier-ignore
}

function thingOf(reward: Reward, stat: string): string {
  const { kind, text, from, quest, page, places } = reward;
  const s = places.length > 1 ? "s" : "";
  if (kind === "lock") return `Open the ${text}${s}`;
  if (kind === "object") return `${DEEDS[`${stat} ${text}`] ?? DEEDS[text] ?? "Get past"} the ${text}${s}`; // prettier-ignore
  if (kind === "shortcut") return `Take the shortcut${s}${from === null ? "" : ` through the ${from}${s}`}`; // prettier-ignore
  if (kind === "way") return `Choose another reply in the quest "${quest}"`;
  if (kind === "reply" && page === null && places[0]) return `${text} ${atPlace(places[0].name)}`;
  if (!isGiverKnown(reward)) return `${text} in ${quest}`;
  return from === null ? text : `${text} from ${from}`;
}

/** What an attribute or a skill opens, from the lowest points on. */
export function checksOf({ id, name }: CharacterStat): CheckRow[] {
  const rows = creation.openings
    // Every character has the first point.
    .filter(({ stat, points }) => stat === id && points > 1)
    .flatMap(({ points, rewards }) => rewards.map((reward) => ({ points, reward })));
  return rows.map(({ points, reward }) => {
    const row = rowOf(reward);
    const thing = thingOf(reward, id);
    const step = stepWith(`${name} ${points}`, reward);
    const isThing = reward.kind === "object" || reward.kind === "lock";
    const isInWorld = isThing || reward.kind === "shortcut";
    // The step says better where the thing stands, and leads to it on the map.
    const lines = step
      ? [
          ...row.lines
            .slice(isThing && reward.places.length > 0 ? 1 : 0)
            .filter((line) => !line.some(({ text }) => text === step.quest.text)),
          [step.quest, ...(isThing && step.title ? [{ text: `: ${step.title}` }] : [])],
        ]
      : row.lines;
    return {
      ...row,
      id: `${points} ${row.id}`,
      points,
      // XP from nobody the export can name tells a reader of the hints nothing to look for.
      isNamed: reward.kind !== "experience" || reward.from !== null || reward.quest !== null,
      thing:
        isInWorld && reward.places.length > 0
          ? `${thing} ${inPlaces(reward.places.map(({ name }) => name))}`
          : thing,
      links: step
        ? [{ name: thing, href: step.quest.href }]
        : reward.places.map(({ name, address }) => ({ name, href: `/places/${address}` })),
      look: step?.look ?? row.look,
      lines: [
        ...(isThing ? behind(reward) : []),
        ...lines,
        ...(reward.experience === null ? [] : [[{ text: `+${reward.experience} XP` }]]),
      ],
    };
  });
}
/** So near stands what something hides, in metres. */
const NEAR = 2;
/** What a thing keeps from a player, because a board or a vent alone says nothing about its use. */
function behind({ text, spot, places }: Reward): Piece[][] {
  const way = new RegExp(`(?<!\\p{L})the ${text}(?!\\p{L})`, "iu");
  const found = findsIn(({ conditions }) => conditions.some((one) => one.kind === "way" && way.test(one.text))); // prettier-ignore
  if (found.length > 0) return [[{ text: "The way to " }, ...listOf(found)]];
  if (!spot) return [];
  const isNear = ({ map, x, y, z }: Spot) =>
    map === spot.map && Math.hypot(x - spot.x, y - spot.y, z - spot.z) < NEAR;
  return places.flatMap(({ address }) =>
    (placeDocuments.get(address)?.containers ?? []).flatMap(({ name, spots, conditions }) => {
      const own = isUnconfirmed({ conditions }) ? undefined : spots.find(isNear);
      const contents = own ? contentsOf(address, [own]) : [];
      return contents.length === 0 ? [] : [[{ text: `${name} beside it: ` }, ...contents]];
    }),
  );
}

const isAt = (spots: readonly Spot[]) => (spot: Spot) =>
  spots.some(
    ({ map, x, y, z }) => map === spot.map && x === spot.x && y === spot.y && z === spot.z,
  );

/** So many things still fit into one line. */
const MOST = 3;
interface Find {
  name: string;
  href: string;
  source: Source;
  /** In how many ways a player gets it. */
  ways: number;
}
/** What some of the sources give, the surest first and of that the rarest. */
function findsIn(isMeant: (source: Source) => boolean): Find[] {
  const share = ({ source: { chance } }: Find) => (chance.kind === "certain" ? 1 : chance.any);
  return [...items.values()]
    .flatMap((item) =>
      item.versions.flatMap(({ name, sources }) => {
        const own = confirmed(sources);
        const source = own.find(isMeant);
        return source
          ? [{ name, href: itemUrl({ name, address: item.address }), source, ways: own.length }]
          : [];
      }),
    )
    .toSorted((a, b) => share(b) - share(a) || a.ways - b.ways);
}
/** What a player finds there for sure, such as "Lamp (2) and Rope", or else the likeliest thing with its chance. */
function listOf(finds: readonly Find[]): Piece[] {
  const sure = finds.filter(({ source }) => isSteady(source)).slice(0, MOST);
  const [first] = finds;
  if (sure.length === 0)
    return first ? [{ text: first.name, href: first.href }, { text: `, ${getting(first.source)}` }] : []; // prettier-ignore
  return sure.flatMap(({ name, href, source: { amount } }, at) => [
    ...(at === 0 ? [] : [{ text: at === sure.length - 1 ? " and " : ", " }]),
    { text: name, href },
    ...(amount.to > 1 ? [{ text: ` (${span(amount.from, amount.to)})` }] : []), // prettier-ignore
  ]);
}
const contentsOf = (address: string, spots: readonly Spot[]): Piece[] => {
  const isHere = isAt(spots);
  return listOf(findsIn(({ kind, place, spots: own }) => kind === "container" && place?.address === address && own.some(isHere))); // prettier-ignore
};

/** What else opens it, such as `Also opens with Iago's Key`. */
function keysOf(conditions: readonly Condition[]): Piece[][] {
  const keys = conditions.flatMap(({ kind, items: own }) => (kind === "locked" ? own : []));
  if (keys.length === 0) return [];
  return [
    [
      { text: "Also opens with " },
      ...keys.flatMap(({ name, address }, at): Piece[] => [
        ...(at === 0 ? [] : [{ text: " or " }]),
        ...(theOwn(name) === name ? [] : [{ text: "the " }]),
        { text: name, ...(address ? { href: itemUrl({ name, address }) } : {}) },
      ]),
    ],
  ];
}

function locksIn(place: PlaceDocument): LockRow[] {
  const { address, name } = place;
  /** Doors of houses with a name stand one by one, or nobody could tell them apart. */
  const doors = place.doors.flatMap((door) => {
    const housed = door.spots.flatMap((spot) => {
      const house = houseAt(address, spot);
      return house ? [{ ...door, count: 1, spots: [spot], house: house.name }] : [];
    });
    const spots = door.spots.filter((spot) => !houseAt(address, spot));
    return [...housed, ...(spots.length > 0 ? [{ ...door, count: spots.length, spots }] : [])];
  });
  const rowsOf = (
    all: readonly (PlaceDocument["doors"][number] & { house?: string })[],
    isContainer: boolean,
  ) =>
    all.flatMap((row, at): LockRow[] => {
      const level = isUnconfirmed(row) ? undefined : levelsOf(row.conditions)[0];
      if (level === undefined) return [];
      const contents = isContainer ? contentsOf(address, row.spots) : [];
      const [first] = contents.flatMap(({ href }) => /^\/items\/(.+)$/.exec(href ?? "")?.[1] ?? []);
      return [
        {
          id: `${address} ${isContainer ? "container" : "door"} ${at}`,
          name:
            row.house ??
            `${row.name}${row.count > 1 ? ` (${row.count})` : ""} ${atPlace(row.where ?? name)}`,
          href: `/places/${address}`,
          look: (first && lookOf(first)) || viewOf(photosOf("place", address).scene) || "",
          level,
          isCrime: row.conditions.some(({ kind }) => kind === "theft"),
          lines: [
            ...(contents.length > 0 ? [contents] : []),
            ...(row.house ? [[{ text: "In " }, { text: name, href: `/places/${address}` }]] : []),
            ...keysOf(row.conditions),
          ],
        },
      ];
    });
  const passages = place.ways.flatMap(({ to, out }): LockRow[] => {
    const level = out && !isUnconfirmed(out) ? levelsOf(out.conditions)[0] : undefined;
    if (level === undefined) return [];
    return [
      {
        id: `${address} to ${to.address}`,
        name: to.name,
        href: `/places/${to.address}`,
        look: viewOf(photosOf("place", to.address).scene) ?? "",
        level,
        isCrime: out!.conditions.some(({ kind }) => kind === "theft"),
        lines: [
          [{ text: "From " }, { text: name, href: `/places/${address}` }],
          ...keysOf(out!.conditions),
        ],
      },
    ];
  });
  return [...passages, ...rowsOf(place.containers, true), ...rowsOf(doors, false)];
}

/** Everything that a lockpick opens. What holds something for sure comes first, and what is a crime last. */
export const locks: readonly LockRow[] = [...placeDocuments.values()]
  .filter(({ unconfirmed }) => unconfirmed === null)
  .flatMap(locksIn)
  .toSorted(
    (a, b) =>
      Number(a.isCrime) - Number(b.isCrime) ||
      Number(b.lines.length > 0) - Number(a.lines.length > 0),
  );
/** How hard the locks are that a player meets. */
export const lockLevels: LockLevel[] = character.locks.levels.filter(({ name }) =>
  locks.some(({ level }) => level === name),
);
