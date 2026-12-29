import type { ItemDocument, Version } from "../../../../pipeline/src/publish/document.ts";
import type { Scale } from "../../../../pipeline/src/rules/scaling.ts";
import { lookOf } from "./cast.server.ts";
import { items } from "./documents.server.ts";
import type { Look } from "./photos.ts";
import type { Piece } from "./links.ts";
import { rowUrl } from "./itemlinks.server.ts";
import { wayBy } from "./named.server.ts";
import { confirmed, leftOut, rankOf } from "./sources.ts";
import { damageOf } from "./shots.ts";
import { detailsOf, speedLabel } from "./weapons.server.ts";

/** Something that a player could wear or wield instead. */
export interface Rival {
  address: string;
  look: Look | undefined;
  /** Those that a player can get, the surest one first. */
  versions: RivalVersion[];
}
/** One version, whose numbers and way belong together. */
interface RivalVersion {
  name: string;
  href: string;
  /** The number to compare, as the tooltip has it, and the second one, such as that of a heavy attack. */
  numbers: { number: number; scale: Scale | null }[];
  skill: string | null;
  minimum: number;
  way: readonly Piece[];
  /** The other versions and the other ways to this one. */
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

const versionOf = (item: ItemDocument, version: Version): RivalVersion => {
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
    name: version.name,
    href: rowUrl(item, version),
    numbers: pairs.flatMap(([number, by]) => (number ? [{ number, scale: by }] : [])),
    skill: facts.skill?.name ?? null,
    minimum: facts.skill?.minimum ?? 0,
    way: wayBy(confirmed(version.sources)),
    more: leftOut(version, item.versions.filter((each) => each !== version)), // prettier-ignore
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
    const isAlike = ({ facts: own }: Version) =>
      (own.damage !== null) === isWeapon &&
      !own.addsToBow &&
      (isWeapon
        ? own.skill?.name === facts.skill?.name && own.scale?.curve === facts.scale?.curve
        : own.slot === facts.slot && Boolean(own.physicalArmor));
    const rank = ({ sources }: Version) => rankOf(confirmed(sources));
    const versions = other.versions
      .filter((version) => confirmed(version.sources).length > 0 && isAlike(version))
      .toSorted((a, b) => rank(a) - rank(b))
      .map((version) => versionOf(other, version));
    return versions.length > 0
      ? [{ address: other.address, look: lookOf(other.address), versions }]
      : [];
  });
  if (list.length < 2) return null;
  const curve = facts.scale?.curve;
  // Shortbows stand beside longbows, and throwing stars beside blades.
  const word = curve === "bow" ? "Bow" : curve === "thrown" ? "Throwing weapon" : item.type.replace(/Weapon$/, "weapon"); // prettier-ignore
  const hasMagic = list.some(({ versions }) => versions.some(({ numbers }) => numbers.length > 1));
  return {
    title: isWeapon ? `${word}s compared` : `Armor for the ${facts.slot!.toLowerCase()} compared`,
    columns: isWeapon
      ? ["Damage", ...(hasMagic ? ["Heavy attack"] : [])]
      : ["Physical armor", ...(hasMagic ? ["Magic armor"] : [])],
    speedLabel,
    list,
  };
}
