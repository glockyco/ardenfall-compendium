import type { Facts } from "../../../../pipeline/src/publish/document.ts";
import type { Scale } from "../../../../pipeline/src/rules/scaling.ts";
import type { Piece } from "./links.ts";
import { and, span } from "./words.ts";

/** A number of the tooltip, and what it follows. */
export interface Strength {
  number: number;
  scale: Scale | null;
}

/** What a hit with it does. A bow does nothing without an arrow, so every page says what its shot does. */
export const damageOf = ({ damage, shot }: Pick<Facts, "damage" | "shot">): number | null =>
  shot?.damage ?? damage;

/** The damage of quick attacks or shots that hit, without a pause between them. Null for what a player throws and for what hardly hits. */
export function perSecondOf(
  facts: Pick<Facts, "damage" | "shot" | "attackSeconds" | "hardlyHits">,
): number | null {
  const damage = damageOf(facts);
  return damage === null || facts.attackSeconds === null || facts.hardlyHits
    ? null
    : damage / facts.attackSeconds;
}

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
type Shown = Pick<Facts, "addsToBow" | "damage" | "heavyAttackDamage" | "magicArmor" | "physicalArmor" | "scale" | "shot">; // prettier-ignore
/**
 * What the game's inventory says of a weapon or a piece of armor, and why our numbers are others. Null where both show
 * the same because nothing of a character counts. The tooltip of an arrow names no skill, so the names come from what
 * the damage grows with. `nameOf` gives the name of an attribute or a skill by its id.
 */
export function inInventory(
  versions: readonly Shown[],
  nameOf: (stat: string) => string,
): string | null {
  const shown = versions.filter(({ scale, damage, physicalArmor, magicArmor }) => scale !== null && (damage ?? physicalArmor ?? magicArmor)); // prettier-ignore
  const [first] = shown;
  if (!first) return null;
  const between = (numberOf: (facts: Shown) => number | null): string | null => {
    const numbers = shown.flatMap((facts) => numberOf(facts) || []);
    return numbers.length === 0 ? null : span(Math.min(...numbers), Math.max(...numbers));
  };
  const damage = between((facts) => facts.damage);
  const heavy = between(({ heavyAttackDamage }) => heavyAttackDamage);
  const physical = between(({ physicalArmor }) => physicalArmor);
  const magic = between(({ magicArmor }) => magicArmor);
  const said = damage
    ? [`${damage} damage${first.shot ? " without an arrow" : ""}`, heavy && `${heavy} for a heavy attack`] // prettier-ignore
    : [physical && `${physical} physical armor`, magic && `${magic} magic armor`];
  const { attribute = null, skill = null } = first.scale ?? {};
  const own = [attribute && `your ${nameOf(attribute)}`, skill && `your ${nameOf(skill)} skill`];
  const listed = (words: readonly (string | null)[]) => and(words.filter((word) => word !== null));
  const fight = !damage ? "armor that you have in a fight" : first.addsToBow ? "damage that it adds to your bow" : "damage that you deal in a fight"; // prettier-ignore
  return `In the game's inventory, every character sees the same numbers: ${listed(said)}. The numbers here follow ${listed(own)}, just like the ${fight}.`;
}
/** Both numbers together for one character, so that every list and table picks the same version of an item. */
export const strengthFor = (strengths: readonly Strength[], shareFor: (scale: Scale) => number) =>
  strengths.reduce((sum, { number, scale }) => sum + number * (scale ? shareFor(scale) : 1), 0);
