import {
  type GrownText,
  type Scale,
  type Share,
  textAt,
} from "../../../../pipeline/src/rules/scaling.ts";
import { merged } from "./effects.ts";
import { shortText } from "./effecttext.ts";
import { slug } from "./marks.ts";
import type { Piece } from "./links.ts";
import type { Look } from "./photos.ts";

export const enchantmentsPath = "/items/enchantments";
/** Two enchantments can share a name, such as one that works on every hit and one that needs a heavy attack. */
export const enchantmentId = (name: string, when: string | null) => slug([name, when].filter(Boolean).join(" ")); // prettier-ignore
export const enchantmentUrl = (name: string, when: string | null) =>
  `${enchantmentsPath}#${enchantmentId(name, when)}`;

/** A version of an item that has an enchantment. */
export interface Enchanted {
  name: string;
  href: string;
  look: Look | undefined;
  /** Such as `Light Weapon`. */
  type: string;
  /** What the enchantment does on it, line by line. */
  texts: GrownText[];
  /** The easiest way to get it. Null when nobody has confirmed one. */
  way: Piece[] | null;
}
export interface Enchantment {
  id: string;
  name: string;
  /** What sets it apart from another one of its name, such as `on arrows`. */
  apart: string | null;
  when: string | null;
  /** The word in the names of its items, such as `Barbed`, where its own name doesn't tell. */
  called: string | null;
  look: string | undefined;
  /** What it is for, by the id of its `Purpose`. Null in a game that sorts none. */
  purpose: string | null;
  /** The types of the items that have it, such as `Light Weapon`. */
  types: string[];
  /** The surest to get stand first. */
  things: Enchanted[];
}
/** What some enchantments do for a player. */
export interface Purpose {
  id: string;
  title: string;
  /** The symbol of the game for one of them. */
  look: string | undefined;
}

/** The texts of an enchantment on each of its items that a player surely gets, or on all of them where none is. */
export function textsOn(things: readonly Pick<Enchanted, "texts" | "way">[]): GrownText[][] {
  const known = things.filter(({ way }) => way !== null);
  return (known.length > 0 ? known : things).map(({ texts }) => texts);
}
/** What an enchantment does for a character on several items, from the weakest to the strongest of them. */
export function doneOn(
  all: readonly (readonly GrownText[])[],
  shareFor: (scale: Scale) => Share,
): string {
  const lines = (all[0] ?? []).map((_, at) =>
    merged(all.flatMap((texts) => (texts[at] ? [textAt(texts[at], shareFor)] : []))),
  );
  return shortText(lines.join(" "));
}
