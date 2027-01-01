// The cards that a link shows beside itself, so that a reader learns what it leads to without leaving the page. The
// address of a link names its card, so no link needs a mark: `/tips/items/potion-of-speed.json` holds that of the item
// as "" and that of each version by its part of the address.
import { rulesRoute } from "#lib/site.ts";
import type { AboutVersion, Fact } from "./facts.ts";
import type { GrownText } from "../../../../pipeline/src/rules/scaling.ts";
import type { Look, Photo } from "./photos.ts";
import type { Casts } from "./versions.ts";

/** What stands on every card. */
interface Head {
  name: string;
  /** What it is, in a few words. */
  kind: string;
  look?: Look | undefined;
  /** A place or a quest, across the card. */
  scene?: Photo | undefined;
  /** What it does, in at most a few sentences. */
  lines: string[];
}
export type TipFact = Pick<Fact, "label" | "isLack" | "isNone"> & { value: string; note?: string };
/** A card in words. */
export interface Tip extends Head {
  facts: TipFact[];
  /** For which character the numbers are. */
  whom?: string | undefined;
}
/** Slates, scrolls or staves that cast a spell, with each of them that a player can get. */
export interface TipTool {
  name: string;
  /** Whether it is gone after one cast. */
  isUsedUp: boolean;
  castings: { name: string; casts: Casts; mana: number; skill: string | null }[];
}
/** What the build knows of a card. The reader's character makes the numbers of all but the first. */
export type TipData =
  | ({ of: "words"; facts: TipFact[] } & Head)
  | ({
      of: "item";
      type: string;
      about: AboutVersion[];
      facts: TipFact[];
      /** What a player has to know before anything else, which the words of the game leave out or get wrong. */
      note: string | null;
    } & Head)
  | ({ of: "spell"; does: string; tools: TipTool[] } & Head)
  /** What sets it off, and what it does on each of its items. */
  | ({ of: "enchantment"; when: string | null; all: GrownText[][] } & Head)
  | ({ of: "stat"; id: string } & Head);
/** The cards of one page, by the part of its address. That of the page itself is "". */
export type Tips = Record<string, TipData>;

const kinds = /^\/(?:items|spells|creatures|people|places|quests|achievements|character|factions|lore)\/[^/]+$/; // prettier-ignore
/** Pages whose parts have cards: rules and effects, traits and races, words, and the only faction of a game. */
export const partly: readonly string[] = [rulesRoute, "/character", "/words", "/factions"];
/** Where a link has no card, with the reason. Every other link needs one, or `compare.ts` stops the build. */
const without: readonly [path: RegExp, reason: string][] = [
  [/^\/$/, "Home is no thing"],
  [
    /^\/(?:about|demo-guide|guess-the-place|map)$/,
    "It is a page to read or to use, and its name says which",
  ],
  [/^\/(?:items(?:\/kinds\/[^/]+|\/enchantments)?|spells|creatures|people|places|quests|achievements|lore)$/, "It is a list, and its name says of what"], // prettier-ignore
  [/^\/gallery(?:\/[^/]+)?$/, "Its picture already stands there, or it is the page of all of them"],
  [/^\/photos\//, "It is a film to play or a picture to keep"],
  [/^\/(?:character|factions|words|game-mechanics)$/, "Only its parts are things"],
];
export const isWithout = (path: string) => without.some(([one]) => one.test(path));

/** Where the card of an address lies. Null for one that has none. */
export function tipAt({ pathname, hash }: URL): { file: string; part: string } | null {
  return kinds.test(pathname) || partly.includes(pathname)
    ? { file: `/tips${pathname}.json`, part: decodeURIComponent(hash.slice(1)) }
    : null;
}
/** The card for a part. One that has none of its own, such as a list on the page of an item, shows that of the page. */
export const tipIn = (tips: Tips, part: string): TipData | undefined => tips[part] ?? tips[""];

const loaded = new Map<string, Promise<Tips | undefined>>();
/** Loads the cards of a page once. Undefined when that fails, because a link works without its card. */
export function loadTips(file: string): Promise<Tips | undefined> {
  const known = loaded.get(file);
  if (known) return known;
  const asked = fetch(file)
    .then((answer) => (answer.ok ? (answer.json() as Promise<Tips>) : undefined))
    .catch(() => undefined);
  loaded.set(file, asked);
  return asked;
}
