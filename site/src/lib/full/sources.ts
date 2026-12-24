import type {
  Condition,
  Facts,
  Range,
  Source,
  Spot,
  Version,
} from "../../../../pipeline/src/publish/document.ts";

export type { Source, Version } from "../../../../pipeline/src/publish/document.ts";

/** The three questions that the table answers one after the other. */
export type Group = "certain" | "shop" | "chance";
export const groups: { id: Group; title: string; value: string }[] = [
  { id: "certain", title: "Guaranteed", value: "You get" },
  { id: "shop", title: "In shops", value: "Price" },
  { id: "chance", title: "By chance", value: "Chance" },
];

export const groupOf = (source: Source): Group =>
  source.kind === "shop" ? "shop" : source.chance.kind === "certain" ? "certain" : "chance";

/** Whether we don't know that a player gets to it. Such a source stands apart from the others. */
export const isUnconfirmed = ({ conditions }: Pick<Source, "conditions">) =>
  conditions.some(({ kind }) => kind === "unconfirmed");
export const confirmed = (sources: readonly Source[]) =>
  sources.filter((source) => !isUnconfirmed(source));

/** How many rows of each group stand in the page. The others load when the reader asks. */
const shown: Record<Group, number> = { certain: 5, shop: 3, chance: 4 };

/**
 * The sources that stand in the page. The document lists the best ones of each group first. A list
 * that would hide only two or three rows is shown whole.
 */
export function best(sources: readonly Source[]): Source[] {
  const seen: Record<Group, number> = { certain: 0, shop: 0, chance: 0 };
  const picked = sources.filter((source) => seen[groupOf(source)]++ < shown[groupOf(source)]);
  return sources.length - picked.length <= 3 ? [...sources] : picked;
}

/** A share as a player reads it: "44%", and "1 in 26" when a percentage would be small. */
export function odds(share: number): string {
  if (share >= 0.995) return "over 99%";
  if (share >= 0.2) return `${Math.round(share * 100)}%`;
  return `1 in ${Math.round(1 / share)}`;
}

const range = ({ from, to }: Range) => (from === to ? `${from}` : `${from} to ${to}`);

/** "1 in 26" for equal containers, or "1 in 4 to 1 in 2" from the worst to the best. */
function each({ from, to }: Range): string {
  const [worst, best] = [odds(from), odds(to)];
  return worst === best ? best : `${worst} to ${best}`;
}

/** The money of the game. */
export const money = "Diyuul";

/** The value of a row and what the reader has to know to read it right. */
export function worth(source: Source): { value: string; note: string | null } {
  const { chance, count, amount, price, kind } = source;
  if (kind === "shop") {
    const stock =
      chance.kind === "certain" ? "Always in stock" : `In stock on ${odds(chance.any)} of days`;
    return {
      value: `${price} ${money}`,
      note: chance.kind === "certain" ? stock : stock.replace(/on (1 in \d+) of/, "on $1"),
    };
  }
  if (chance.kind === "certain") {
    if (count === 1) return { value: range(amount), note: null };
    const all = { from: count * amount.from, to: count * amount.to };
    return { value: range(all), note: `${range(amount)} from each` };
  }
  const several = amount.to > 1 ? `${range(amount)} at once` : null;
  if (count === 1) return { value: odds(chance.any), note: several };
  return {
    value: odds(chance.any),
    note: [`from at least one of ${count}`, `${each(chance.each)} each`, several]
      .filter(Boolean)
      .join("\n"),
  };
}

/** What gives the item, in the words of the row. */
export function giver({ kind, from, count }: Source): string {
  const name = {
    lying: "Loose item",
    container: from,
    body: from,
    shop: from,
    person: from,
    creature: from,
    minko: from,
    plant: "Plant",
    gift: from ? `Gift from ${from}` : "Gift",
    reward: from ? `Reward from ${from}` : "Reward",
    recipe: from,
    start: "Starting item",
  }[kind];
  return count > 1 ? `${name} (${count})` : (name ?? "");
}

/** What the row's other cells already say. */
const said = new Set<Condition["kind"]>(["stock"]);
export const conditionsOf = (source: Source): Condition[] =>
  source.conditions.filter(({ kind }) => !said.has(kind));

/** The notes whose few words need the whole sentence, which stands once below the table. */
const explained = new Set<Condition["kind"]>(["theft", "later", "appears", "display", "quest"]);
export function explanations(sources: readonly Source[]): [short: string, text: string][] {
  const found = new Map<string, string>();
  for (const { kind, short, text } of sources.flatMap(conditionsOf))
    if (explained.has(kind) && !text.startsWith(short)) found.set(short, text);
  return [...found];
}

/** Where to go for a source outdoors: the spots, or the ways into the interior. */
export function goTo({ place, spots }: Source): Spot[] {
  if (place && place.entrances.length > 0) return place.entrances.map(({ spot }) => spot);
  return spots.filter(({ map }) => map === "world");
}

/** One key for each place, because two regions can hold a place of the same name. */
export const placeKey = ({ place }: Source) =>
  place ? `${place.name}|${place.region ?? ""}` : null;

/** The places of the listed sources in the order of the table. Each gets the number of its pin. */
export function numbers(sources: readonly Source[]): Map<string, number> {
  const found = new Map<string, number>();
  for (const source of sources) {
    const key = placeKey(source);
    if (key && !found.has(key) && goTo(source).length > 0) found.set(key, found.size + 1);
  }
  return found;
}

/** The part of an address that opens a version, such as `greater`. */
export const idOf = ({ label, name }: Pick<Version, "label" | "name">) =>
  (label ?? name).toLowerCase().replace(/[^a-z0-9]+/g, "-");

/** The first source in a few words, to choose a version by how easy it is to get. */
export function easiest(sources: readonly Source[]): string {
  const [source] = sources;
  if (!source) return "No known source";
  const { value } = worth(source);
  if (source.recipe) return `${source.recipe.craft} recipe`;
  const how = { certain: "Guaranteed", shop: value, chance: value }[groupOf(source)];
  const who =
    source.kind === "shop" && source.from
      ? ` from ${source.from.replace(/^An? /, (word) => word.toLowerCase())}`
      : "";
  const where = source.place?.name ?? (source.kind === "shop" ? null : giver(source));
  // A certain source that takes a theft or a fight is no gift.
  const catches = source.conditions.find(({ kind }) => /^(theft|take|locked)$/.test(kind));
  return `${how}${who}${where ? `: ${where}` : ""}${catches ? ` (${catches.short})` : ""}`;
}

/** What sets a version apart, for the list of versions. */
export function gist({ effects, damage, physicalThreshold, magicThreshold }: Facts): string {
  if (effects.length > 0)
    return effects.map(({ when, text }) => (when ? `${when}: ${text}` : text)).join(" ");
  if (damage !== null) return `Damage ${damage}`;
  const protection = [
    physicalThreshold && `${physicalThreshold} physical`,
    magicThreshold && `${magicThreshold} magic`,
  ].filter(Boolean);
  return protection.length > 0 ? `Protection: ${protection.join(", ")}` : "No special effect";
}
