import { isBehindDoor } from "./conditions.ts";
import type { Facts, FindReason, ItemDocument, Source, Version } from "./document.ts";

/** What gear or a trinket that nobody else has must be worth to be more than a trifle. */
const KEEPSAKE = 25;
/** These open, tell or teach something, so they count at any price. */
const TELLING = new Set(["Key", "Quest item", "Note", "Book", "Recipe"]);

/** What a player fights with or wears against it. */
const isGear = ({ damage, physicalArmor, magicArmor, manaCost }: Facts): boolean =>
  damage !== null || manaCost !== null || (physicalArmor ?? 0) > 0 || (magicArmor ?? 0) > 0;
/** It is there for certain behind no closed door, and nobody owns it or has to die for it. */
const isFree = ({ kind, chance, conditions }: Source): boolean =>
  /^(?:lying|container|body)$/.test(kind) &&
  chance.kind === "certain" &&
  !conditions.some(({ kind }) => /^(?:theft|unconfirmed)$/.test(kind)) &&
  !conditions.some(isBehindDoor);

/**
 * What a player comes to a place for. Each reason is a fact and no verdict: that a book raises a skill, or that
 * nothing else gives the item, no other place, shop, recipe or quest. Gear counts where it lies nearest to the start,
 * because someone new has none yet. Shops are left out, because their stock
 * has its own list.
 */
export function reasonsFor(
  { type }: ItemDocument,
  { facts, sources }: Version,
  source: Source,
  /** There may be more sources that the page doesn't show, because nobody knows whether a player gets there. */
  hasDoubtful: boolean,
): FindReason[] {
  if (source.place === null || source.kind === "shop") return [];
  const reasons: FindReason[] = [];
  const raises = facts.book?.raises ?? null;
  if (raises !== null && source.chance.kind === "certain") {
    const short = `${raises.name} +${raises.by}`;
    reasons.push({
      kind: "raises",
      text: `Reading it raises ${raises.name} by ${raises.by}.`,
      short,
    });
  }
  if (isGear(facts) && source === sources[0] && isFree(source))
    reasons.push({ kind: "gear", text: "Lies here for the taking.", short: "Free" });
  const { address } = source.place;
  const isOnly = !hasDoubtful && sources.every(({ place }) => place?.address === address);
  if (isOnly && (facts.value >= KEEPSAKE || TELLING.has(type)))
    reasons.push({ kind: "only", text: "No other known source.", short: "Only here" });
  return reasons;
}
