import type { ItemDocument, Version } from "../../../../pipeline/src/publish/document.ts";
import type { Scale } from "../../../../pipeline/src/rules/scaling.ts";
import { lookOf } from "./cast.server.ts";
import { items } from "./documents.server.ts";
import type { Look } from "./photos.ts";
import type { Piece } from "./links.ts";
import { wayToItem } from "./named.server.ts";
import { confirmed, leftOut } from "./sources.ts";
import { damageOf } from "./shots.ts";
import { detailsOf, speedLabel } from "./weapons.server.ts";

/** Something that a player could wear or wield instead. */
export interface Rival {
  address: string;
  name: string;
  look: Look | undefined;
  /** The number to compare, as the tooltip has it, and the second one, such as that of a heavy attack. */
  numbers: { number: number; scale: Scale | null }[];
  skill: string | null;
  minimum: number;
  /** The surest way to any of its versions, as in the lists. */
  way: readonly Piece[];
  /** What that leaves out of its versions and of the ways to them. */
  more: string | null;
  /** As `speedLabel` says. */
  speed: string | null;
  /** Such as `Both hands`, for a weapon. */
  slot: string | null;
}
export interface Rivals {
  title: string;
  columns: string[];
  speedLabel: string;
  list: Rival[];
}

const rivalOf = (item: ItemDocument, version: Version): Rival => {
  const { facts } = version;
  const damage = damageOf(facts);
  const { heavyAttackDamage: heavy, physicalArmor, magicArmor, scale, magicScale } = facts;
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
  return {
    address: item.address,
    name: item.name,
    look: lookOf(item.address),
    numbers: pairs.flatMap(([number, by]) => (number ? [{ number, scale: by }] : [])),
    skill: facts.skill?.name ?? null,
    minimum: facts.skill?.minimum ?? 0,
    way: wayToItem(item) ?? [{ text: "Unconfirmed" }],
    more: leftOut(item.versions),
    speed: detailsOf(item.address, facts).find(({ label }) => label === speedLabel)?.value ?? null,
    slot: damage === null ? null : facts.slot,
  };
};

/** What a weapon or a piece of armor stands beside: weapons of the same skill, or armor for the same place. */
export function rivalsOf(item: ItemDocument): Rivals | null {
  const [{ facts } = { facts: null }] = item.versions;
  if (!facts || facts.addsToBow) return null;
  const isWeapon = facts.damage !== null;
  if (!isWeapon && !(facts.physicalArmor && facts.skill)) return null;
  const list = [...items.values()].flatMap((other) => {
    if (other.unconfirmed) return [];
    const version = other.versions.find(({ sources }) => confirmed(sources).length > 0);
    if (!version || (version.facts.damage !== null) !== isWeapon || version.facts.addsToBow)
      return [];
    const isAlike = isWeapon
      ? version.facts.skill?.name === facts.skill?.name && version.facts.scale?.curve === facts.scale?.curve // prettier-ignore
      : version.facts.slot === facts.slot && Boolean(version.facts.physicalArmor);
    return isAlike ? [rivalOf(other, version)] : [];
  });
  if (list.length < 2) return null;
  const curve = facts.scale?.curve;
  // Shortbows stand beside longbows, and throwing stars beside blades.
  const word = curve === "bow" ? "Bow" : curve === "thrown" ? "Throwing weapon" : item.type.replace(/Weapon$/, "weapon"); // prettier-ignore
  const hasMagic = list.some(({ numbers }) => numbers.length > 1);
  return {
    title: isWeapon ? `${word}s compared` : `Armor for the ${facts.slot!.toLowerCase()} compared`,
    columns: isWeapon
      ? ["Damage", ...(hasMagic ? ["Heavy attack"] : [])]
      : ["Physical armor", ...(hasMagic ? ["Magic armor"] : [])],
    speedLabel,
    list,
  };
}
