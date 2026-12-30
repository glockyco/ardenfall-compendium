import type { Facts } from "../../../../pipeline/src/publish/document.ts";
import type { Scale, Share } from "../../../../pipeline/src/rules/scaling.ts";
import type { Piece } from "./links.ts";

/** A number of the tooltip, and what it follows. */
export interface Strength {
  number: number;
  scale: Scale | null;
}

/** What a hit with it does. A bow does nothing without an arrow, so every page says what its shot does. */
export const damageOf = ({ damage, shot }: Pick<Facts, "damage" | "shot">): number | null =>
  shot?.damage ?? damage;

/** What a page says beside the damage of a shot. */
export const shotWith = ({ arrow: { name, address } }: NonNullable<Facts["shot"]>): Piece[] => [
  { text: "with a " },
  { text: name, href: `/items/${address}` },
];

/** What two versions of a weapon or a piece of armor compare by: damage and heavy attack, or physical and magic armor. */
export function strengthsOf(facts: Facts): Strength[] {
  const { heavyAttackDamage: heavy, physicalArmor, magicArmor, scale, magicScale } = facts;
  const damage = damageOf(facts);
  const pairs: [number | null, Scale | null][] =
    damage === null
      ? [
          [physicalArmor, scale],
          [magicArmor, magicScale],
        ]
      : [
          [damage, scale],
          [heavy, scale],
        ];
  return pairs.flatMap(([number, by]) => (number ? [{ number, scale: by }] : []));
}
/** Both numbers together for one character, so that every list and table picks the same version of an item. */
export const strengthFor = (strengths: readonly Strength[], shareFor: (scale: Scale) => Share) =>
  strengths.reduce((sum, { number, scale }) => {
    const { times, plus } = scale ? shareFor(scale) : { times: 1, plus: 0 };
    return sum + number * times + plus;
  }, 0);
