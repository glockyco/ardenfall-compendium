import type { Facts } from "../../../../pipeline/src/publish/document.ts";
import type { Piece } from "./links.ts";

/** What a hit with it does. A bow does nothing without an arrow, so every page says what its shot does. */
export const damageOf = ({ damage, shot }: Pick<Facts, "damage" | "shot">): number | null =>
  shot?.damage ?? damage;

/** What a page says beside the damage of a shot. */
export const shotWith = ({ arrow: { name, address } }: NonNullable<Facts["shot"]>): Piece[] => [
  { text: "with a " },
  { text: name, href: `/items/${address}` },
];
