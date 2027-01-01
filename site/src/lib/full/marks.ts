// What stands on the world map and on those of the interiors. The kinds come in the order of their importance, and a more important mark
// lies on top of the others.
import type { Area } from "#lib/map/area.ts";
import type { Look } from "./photos.ts";
import type { Hour } from "./rows.ts";

export interface Kind {
  id: string;
  title: string;
  /** What a single one is called. */
  one: string;
  /** A colour of app.css. */
  tone: string;
  /** The drawing in the mark, in a square of 16. */
  drawing: string;
  /** Where the map shows it before the reader chooses. */
  first?: "everywhere" | "wide";
}

export const kinds: readonly Kind[] = [
  {
    id: "quests",
    title: "Quests",
    one: "Quest",
    tone: "--tone-blossom",
    drawing: "M6.6 2h2.8L9 9.5H7zM8 11a1.6 1.6 0 1 1 0 3.2A1.6 1.6 0 0 1 8 11z",
    first: "everywhere",
  },
  {
    id: "shops",
    title: "Shops",
    one: "Shop",
    tone: "--tone-step",
    drawing:
      "M4 5h8l1.5 6.5A2.3 2.3 0 0 1 11.3 14H4.7a2.3 2.3 0 0 1-2.2-2.5zM5.5 4a2.5 2.5 0 0 1 5 0H9a1 1 0 0 0-2 0z",
    first: "everywhere",
  },
  {
    id: "travel",
    title: "Travel",
    one: "Travel",
    tone: "--tone-flower",
    drawing: "M7.3 1.5v7.3H2.5zM8.7 3.5l4.6 5.3H8.7zM1.5 10h13l-2.4 4H3.9z",
    first: "wide",
  },
  {
    id: "interiors",
    title: "Caves and dungeons",
    one: "Cave or dungeon",
    tone: "--tone-door",
    drawing: "M2.5 14V7.5a5.5 5.5 0 0 1 11 0V14h-3V8a2.5 2.5 0 0 0-5 0v6z",
    first: "everywhere",
  },
  {
    // Only on the map of an interior.
    id: "ways",
    title: "Entrances",
    one: "Exit",
    tone: "--tone-door",
    drawing: "M2.5 14V7.5a5.5 5.5 0 0 1 11 0V14h-3V8a2.5 2.5 0 0 0-5 0v6z",
  },
  {
    id: "places",
    title: "Places",
    one: "Place",
    tone: "--ink",
    drawing: "M8 2.5 13.5 8 8 13.5 2.5 8z",
    first: "everywhere",
  },
  {
    id: "finds",
    title: "Items",
    one: "Item",
    tone: "--tone-vine",
    drawing: "M8 1.6l1.9 4.2 4.6.5-3.4 3.1.9 4.5L8 11.6l-4 2.3.9-4.5L1.5 6.3l4.6-.5z",
  },
  {
    id: "people",
    title: "People",
    one: "Person",
    tone: "--tone-person",
    drawing: "M8 2a3 3 0 1 1 0 6 3 3 0 0 1 0-6zM2.5 14c.2-3.2 2.4-5 5.5-5s5.3 1.8 5.5 5z",
  },
  {
    id: "creatures",
    title: "Creatures",
    one: "Creature",
    tone: "--tone-creature",
    drawing:
      "M8 7.500c2.2 0 4 2.4 4 4.3 0 1.500-1.3 2-2.2 1.800a7 7 0 0 0-3.6 0C5.3 13.8 4 13.3 4 11.800c0-1.900 1.800-4.3 4-4.300zM5.6 2.300c.9 0 1.5 1 1.5 2.200s-.6 2-1.5 2-1.500-.9-1.500-2 .6-2.2 1.500-2.200zM10.4 2.300c.9 0 1.5 1 1.5 2.200s-.6 2-1.5 2-1.500-.9-1.500-2 .6-2.2 1.500-2.200z",
  },
  {
    id: "plants",
    title: "Plants",
    one: "Plant",
    tone: "--tone-plant",
    drawing: "M13.5 2.500C6 2 2.5 5 3 11.200L2 13.500l1.200.5 1-2.200C10 12.5 13.5 9 13.5 2.500z",
  },
  {
    id: "benches",
    title: "Brewing and cooking",
    one: "Bench or pot",
    tone: "--tone-container",
    drawing:
      "M2.500 6h11v1.500h-.8l-.6 4.700A2 2 0 0 1 10.100 14H5.900a2 2 0 0 1-2-1.800L3.300 7.500h-.8zM5.500 1.500h1.500v3H5.500zM9 1.500h1.500v3H9z",
  },
  {
    id: "containers",
    title: "Containers",
    one: "Container",
    tone: "--tone-container",
    drawing:
      "M2 7a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v.5H9.500V6.500h-3v1H2zM2 9h4.500v1.500h3V9H14v4.500H2z",
  },
  {
    id: "vines",
    title: "Vines",
    one: "Vines",
    tone: "--tone-plant",
    drawing:
      "M4.500 1.500C8 4 1.500 6 5 8.500S2.500 12.500 5 14.500h2C4.500 12 8.500 10.500 6.500 8S9 4.500 6.500 1.500zM9.500 1.500C13 4 6.500 6 10 8.500s-2.500 4 0 6h2c-2.500-2.500 1.500-4 -.5-6.500s2.500-3.500 0-6.500z",
  },
  {
    id: "doors",
    title: "Doors",
    one: "Door",
    tone: "--tone-container",
    drawing: "M4 1.500h8V14.500H4zM9.5 7a1 1 0 1 0 0 2 1 1 0 0 0 0-2z",
  },
  {
    // Only on the map of an interior.
    id: "sparks",
    title: "Sparks",
    one: "Sparks",
    tone: "--tone-flower",
    drawing:
      "M8 1.500l1.300 3.700L13 6.500 9.300 7.800 8 11.500 6.700 7.800 3 6.500l3.700-1.300zM12.500 10l.700 1.800 1.800.7-1.800.7-.7 1.800-.7-1.800-1.800-.7 1.800-.7zM4 10.500l.5 1.500 1.500.5-1.500.5-.5 1.500-.5-1.500L2 12.500l1.500-.5z",
  },
  {
    // Only on the world map.
    id: "whirlpools",
    title: "Whirlpools",
    one: "Danger",
    tone: "--tone-flower",
    drawing:
      "M8 1.800a6.200 6.200 0 1 1-6.200 6.200H4a4 4 0 1 0 4-4zM8 5.600a2.400 2.400 0 1 1-2.400 2.400H8z",
  },
];

/** Something that a mark holds, such as what a chest gives or who lives in a cave. */
export interface Held {
  name: string;
  href?: string;
  look?: Look;
  /** How many there are, when that says something. */
  many?: string;
  line?: string;
  /** How often it is there. */
  value?: string;
  /** What a player has to do for it that the law forbids. */
  crime?: string;
}
/** What a mark holds, the most important first. The page behind it has the rest. */
export interface Holds {
  title: string;
  rows: Held[];
  /** How many more there are, or what kinds of things the rest is where no page has it. */
  more?: number | string;
}

/** One row of a place, with a mark at each of its spots. */
export interface MarkRow {
  kind: string;
  /** What tells it apart in an address. Without it, that is the name. */
  id?: string;
  name: string;
  /** What stands in its mark in place of the sign of its kind, such as `3a` for a step of a quest. */
  number?: string;
  /** Such as `North of Westford`. */
  where: string;
  /** The page of that place. */
  whereHref?: string;
  /** What a player has to know, one fact to a line. */
  lines: string[];
  /** A town, whose name the map always shows. */
  isTown?: boolean;
  /** The page behind it. */
  href?: string;
  /** The one person who stands there, by the address of their page. */
  who?: string;
  /** Someone who does something for a player, such as healing. The panel of the place names them. */
  isServing?: true;
  /** Its name stands beside the mark, because it is worth looking for by itself. */
  isNotable?: true;
  /** What it is called instead of its kind, such as a dungeon. */
  type?: string;
  /** The person, the creature or the thing that it is about. */
  look?: Look;
  /** A photo of the place, and how much of its height is empty sky. */
  view?: { src: string; sky?: number };
  /** What someone does through the day. */
  hours?: Hour[];
  /** How far from each of its spots it notices a player, in metres. */
  radius?: number;
  /** Everything that one of its marks can hold. */
  holds?: Holds[];
  /** Which of these each spot holds. Without it, all hold the first. */
  holdsAt?: number[];
  /** What a player has to do for it that the law forbids, such as `Kill Zoa, 1,000 bounty`. */
  crime?: string;
  /** In a few words who or what gives the item that the reader looks for, such as `Crate 30%`. */
  brief?: string;
  /** How often it does, from 0 to 1. */
  share?: number;
  /** Whether it gives the item that the reader looks for each time, and without a crime. */
  isSteady?: true;
  spots: [x: number, y: number][];
  /** What has to be gone to show each spot. Without it, all of them always show. */
  ranges?: (Range | null)[];
  leads?: Lead;
}
/** How many of the highest layers of an interior have to be gone at least and at most to show a spot. */
export type Range = readonly [least: number, most: number];
/** Where a mark leads: into an interior, out to the world, or to another spot on the same map. */
export type Lead =
  /** The spot is that of the other end in there, where only one is meant. */
  | { to: "inside"; address: string; name: string; spot?: [x: number, y: number] }
  | { to: "world" | "here"; spot: [x: number, y: number] };

/** An interior with a map of its own. */
export interface Inside {
  address: string;
  name: string;
  /** Where its first entrance lies. */
  where: string;
  /** The rectangle around its ground. */
  area: Area;
  /** The floors that a reader can choose, each as the number of layers that it takes away. */
  floors: readonly number[];
  rows: MarkRow[];
}
/** Where to get an item or where the steps of a quest are, on the world map and in each interior by its address. */
export interface ItemSpots {
  name: string;
  look?: Look;
  rows: MarkRow[];
  inside: Record<string, MarkRow[]>;
}
/** A wide part of the world, whose name lies over the ground without a mark. */
export interface Region {
  name: string;
  x: number;
  y: number;
}

export interface Mark {
  /** Stays the same as long as the row does, so that an address can name it. */
  id: string;
  row: MarkRow;
  x: number;
  y: number;
  range?: Range;
  holds?: Holds;
}

export const slug = (text: string) =>
  text
    .normalize("NFD")
    .toLowerCase()
    .replace(/[\u0300-\u036f'\u2019]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

export function marksOf(rows: readonly MarkRow[]): Mark[] {
  const used = new Map<string, number>();
  return rows.flatMap((row) =>
    row.spots.map(([x, y], at) => {
      const name = `${row.kind}/${row.id ?? slug(row.name)}`;
      const number = (used.get(name) ?? 0) + 1;
      used.set(name, number);
      const range = row.ranges?.[at];
      const holds = row.holds?.[row.holdsAt?.[at] ?? 0];
      return {
        id: number === 1 ? name : `${name}/${number}`,
        row,
        x,
        y,
        ...(range ? { range } : {}),
        ...(holds ? { holds } : {}),
      };
    }),
  );
}

export const placeOf = ({ row }: Mark) => row.where || row.name;
/** What the marks in one row of a list share: the place, or the thing itself. */
export const sharedBy = (mark: Mark, isByPlace: boolean): string | MarkRow =>
  isByPlace ? placeOf(mark) : mark.row;
