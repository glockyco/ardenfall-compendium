import { slug } from "./marks.ts";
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
  /** What the enchantment does on it, line by line. */
  texts: GrownText[];
  isUnconfirmed: boolean;
}
export interface Enchantment {
  id: string;
  name: string;
  when: string | null;
  /** The types of the items that have it, such as `Light Weapon`. */
  types: string[];
  /** The lists of items that hold them, by their titles. */
  kinds: string[];
  things: Enchanted[];
}
