import type { FindReason, ItemDocument, Source, Version } from "./document.ts";

/** What a certain find has to be worth to earn a line. Most loose things and simple gear stay below it. */
const VALUABLE = 100;
/** What gear or a trinket that nobody else has must be worth at least. */
const KEEPSAKE = 25;
/** Worth a look at any price when they are found only once. */
const TELLING = new Set(["Key", "Quest item", "Note", "Book", "Recipe"]);

/**
 * Why a source is worth the way to its place. Shops are left out, because their stock has its own list.
 * - A book raises a skill, and the find is certain.
 * - No other place, shop, recipe or quest gives the item, even if here it takes luck. It has to be more than
 *   a trifle, unless it opens, tells or teaches something.
 * - It teaches a recipe, and no other place has a better chance.
 * - It is certain and worth a lot.
 */
export function reasonsFor(
  { type }: ItemDocument,
  { facts, sources }: Version,
  source: Source,
): FindReason[] {
  if (source.place === null || source.kind === "shop") return [];
  const reasons: FindReason[] = [];
  const isCertain = source.chance.kind === "certain";
  const raises = facts.book?.raises ?? null;
  if (raises !== null && isCertain) {
    const short = `${raises.name} +${raises.by}`;
    reasons.push({
      kind: "raises",
      text: `Reading it raises ${raises.name} by ${raises.by}.`,
      short,
    });
  }
  const { address } = source.place;
  const isOnly = sources.every(({ place }) => place?.address === address);
  if (isOnly && (facts.value >= KEEPSAKE || TELLING.has(type))) {
    reasons.push({ kind: "only", text: "You can get it nowhere else.", short: "Only here" });
  } else if (type === "Recipe") {
    const best = Math.max(
      ...sources.filter(({ kind }) => kind !== "shop").map((other) => chanceIn(other)),
    );
    if (chanceIn(source) === best) {
      const text = "No other place has a better chance for this recipe, apart from shops.";
      reasons.push({ kind: "recipe", text, short: "Best chance" });
    }
  }
  if (isCertain && facts.value >= VALUABLE) {
    reasons.push({ kind: "valuable", text: `It is worth ${facts.value}.`, short: "Valuable" });
  }
  return reasons;
}

function chanceIn({ chance }: Source): number {
  return chance.kind === "certain" ? 1 : chance.any;
}
