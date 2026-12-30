import { slug } from "./marks.ts";
import type { Piece } from "./links.ts";
import type { Look } from "./photos.ts";
import type { GrownText } from "../../../../pipeline/src/rules/scaling.ts";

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
