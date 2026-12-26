import type {
  Condition,
  Facts,
  ItemDocument,
  Range,
  Source,
  Spot,
  Version,
} from "../../../../pipeline/src/publish/document.ts";
import { grouped } from "../../../../pipeline/src/publish/numbers.ts";
import { linesOf } from "./effects.ts";

export type { Source, Version } from "../../../../pipeline/src/publish/document.ts";

/** The kind of mark that stands for the way to get something. */
export const markOf: Record<Source["kind"], string> = {
  lying: "finds",
  container: "containers",
  body: "containers",
  shop: "shops",
  person: "people",
  creature: "creatures",
  minko: "people",
  plant: "plants",
  gift: "people",
  reward: "quests",
  recipe: "finds",
  start: "finds",
};

/** Whether we don't know that a player gets to it. Such a source stands apart from the others. */
export const isUnconfirmed = ({ conditions }: Pick<Source, "conditions">) =>
  conditions.some(({ kind }) => kind === "unconfirmed");
export const confirmed = (sources: readonly Source[]) =>
  sources.filter((source) => !isUnconfirmed(source));

/** Whether it gives the item each time. A page tells such ways before those that depend on luck. */
export const isSteady = ({ chance }: Pick<Source, "chance">) => chance.kind === "certain";
export const isTheft = ({ conditions }: Pick<Source, "conditions">) =>
  conditions.some(({ kind }) => kind === "theft");
/** What a player pays for with their reputation. Whoever carries something has to be robbed or killed. */
export const isCrime = (source: Pick<Source, "conditions" | "kind">) =>
  isTheft(source) || source.kind === "person";

/** How a player gets the item: each source belongs to one of these, in the order of an item page. */
export const ways: { id: string; title: string; kinds: Source["kind"][] }[] = [
  { id: "lying", title: "Lying around", kinds: ["lying"] },
  { id: "plant", title: "Growing", kinds: ["plant"] },
  { id: "container", title: "In containers", kinds: ["container", "body"] },
  { id: "shop", title: "From merchants", kinds: ["shop"] },
  { id: "person", title: "From people", kinds: ["person", "minko"] },
  { id: "creature", title: "From creatures", kinds: ["creature"] },
  { id: "quest", title: "Gifts and rewards", kinds: ["gift", "reward"] },
  { id: "recipe", title: "Crafting", kinds: ["recipe"] },
  { id: "start", title: "From the start", kinds: ["start"] },
];
export interface WayGroup {
  id: string;
  title: string;
  rows: Source[];
}
/** The sources by the way in which a player gets the item. The way of the first one comes first. */
export function waysOf(sources: readonly Source[]): WayGroup[] {
  const [first] = sources;
  return ways
    .map(({ id, title, kinds }) => ({
      id,
      title,
      rows: sources.filter(({ kind }) => kinds.includes(kind)),
    }))
    .filter(({ rows }) => rows.length > 0)
    .toSorted((a, b) => Number(b.rows.includes(first!)) - Number(a.rows.includes(first!)));
}

/** A share as a player reads it. The site never says "1 in 33". */
export function odds(share: number): string {
  if (share > 0.99) return "over 99%";
  if (share < 0.01) return "under 1%";
  return `${Math.round(share * 100)}%`;
}

const range = ({ from, to }: Range) => (from === to ? `${from}` : `${from} to ${to}`);

/** "4%" for equal containers, or "25% to 50%" from the worst to the best. */
function each({ from, to }: Range): string {
  const [worst, best] = [odds(from), odds(to)];
  return worst === best ? best : `${worst} to ${best}`;
}

/** How often something is there. Null for what always is, and where a condition says on how many days. */
export function thereOf(rows: readonly Pick<Source, "chance" | "conditions">[]): string | null {
  if (rows.some((row) => row.chance.kind === "certain" || drawn(row))) return null;
  const none = rows.reduce((left, { chance }) => left * (chance.kind === "certain" ? 0 : 1 - chance.any), 1); // prettier-ignore
  return `There ${odds(1 - none)} of the time.`;
}

/** What a merchant has every day, over the goods and in a row. */
export const ALWAYS = "Always in stock";
/** The money of the game. */
export const money = "Diyuul";

type Stock = Pick<Source, "chance" | "conditions">;
/** Whether the draw of a day brings someone. */
const drawn = ({ conditions }: Pick<Source, "conditions">) =>
  conditions.find(({ kind }) => kind === "appears");
/**
 * How often a player finds it on sale. Nothing when it is there as long as its shop is, which isn't always. Who
 * isn't there every day has a share of the days of their own, so the stock can't be told in days.
 */
export function stockOf(source: Stock): string | null {
  const { chance, conditions } = source;
  if (chance.kind !== "certain")
    return drawn(source) ? `Has it ${odds(chance.any)} of the time` : `In stock on ${odds(chance.any)} of days`; // prettier-ignore
  return conditions.some(({ kind }) => kind === "stock") ? ALWAYS : null;
}
/** The days of a merchant and of the goods, such as `There on 14% of days, and in stock on 80% of those`. */
function daysOf(source: Source): string | null {
  const day = drawn(source)?.short.replace(" each day", " of days");
  if (!day) return stockOf(source);
  const { chance } = source;
  return `There on ${day}${chance.kind === "certain" ? "" : `, and in stock on ${odds(chance.any)} of those`}`;
}

/** The value of a row and what the reader has to know to read it right. */
export function worth(source: Source): { value: string; note: string | null } {
  const { chance, count, amount, price, kind } = source;
  if (kind === "shop") {
    return { value: `${grouped(price ?? 0)} ${money}`, note: daysOf(source) };
  }
  if (chance.kind === "certain") {
    if (count === 1) return { value: range(amount), note: null };
    const all = { from: count * amount.from, to: count * amount.to };
    return { value: range(all), note: amount.to > 1 ? `${range(amount)} from each` : null };
  }
  if (count === 1) return { value: odds(chance.any), note: null };
  const several = amount.to > 1 ? `, then ${range(amount)} of it` : "";
  return { value: odds(chance.any), note: `${each(chance.each)} in each${several}` };
}

/** What stands beside the place in a row: how many there are, the price or the chance. */
export function valueOf(source: Source): { many?: string; value?: string; unit?: string } {
  const { chance, kind, price, count, amount } = source;
  if (kind === "shop") return { value: grouped(price ?? 0), unit: money };
  const { value } = worth(source);
  if (chance.kind === "certain") return value === "1" ? {} : { many: value };
  // The chance is that of at least one, and the note below the place says that of each.
  if (count > 1) return { value, unit: `chance in all ${count}` };
  return { value, unit: amount.to > 1 ? `chance of ${range(amount)}` : "chance" };
}
/** The same in a few words. Empty for a single one that is always there. */
export function getting(source: Source): string {
  const { many, value, unit } = valueOf(source);
  if (many) return `${many} ${source.kind === "plant" ? "plants" : "pieces"}`;
  return value ? `${value} ${unit}` : "";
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
export const conditionsOf = (source: Source): Condition[] =>
  source.conditions.filter(
    ({ kind }) =>
      // The price and the heading say it, and what lies on display stands on the page of the merchant.
      !/^(?:stock|display)$/.test(kind) &&
      !(kind === "appears" && source.kind === "shop") &&
      !(kind === "take" && source.kind === "creature"),
  );

/** What a player has to know, in words that need no explanation below them. */
export function told({ kind, text, short }: Condition): string {
  if (kind === "later" || kind === "quest" || kind === "needs") return text;
  if (kind === "take" && short === "Pickpocket or kill")
    return "Pickpocket it or take it from the body.";
  if (kind === "take" || kind === "appears") return text;
  return short;
}

/** In two or three words, that someone or something isn't always there. The page behind it says when. */
export function whenOf(conditions: readonly Condition[]): string | null {
  const has = (kind: Condition["kind"]) => conditions.some((condition) => condition.kind === kind);
  if (has("appears")) return "Sometimes here";
  const asked = conditions.find(({ kind }) => kind === "quest" || kind === "later");
  if (asked?.text.startsWith("During")) return "During a quest";
  if (asked?.short.startsWith("Quest: ")) return "Needs a quest";
  return asked?.short ?? null;
}
/** What a source costs besides money, in single words. The list of all sources says the rest. */
export const catchesOf = ({ conditions }: Pick<Source, "conditions">): string[] =>
  [
    conditions.some(({ kind }) => kind === "theft") ? "Theft" : null,
    conditions.some(({ kind }) => kind === "locked") ? "Locked" : null,
    conditions.find(({ kind, short }) => kind === "take" && short === "Pickpocket or kill")?.short ?? null, // prettier-ignore
    whenOf(conditions),
  ].filter((word) => word !== null);

/** The key that opens something, as `Opens with Gloamgate Key`. A lock without a key says nothing here. */
export function keyFor(conditions: readonly Condition[]): string | null {
  const [key] = conditions.flatMap(({ kind, items }) => (kind === "locked" ? items : []));
  return key ? `Opens with ${key.name}` : null;
}
/** What a trader sells, in one short line. */
export const wares = (sells: readonly string[]): string => {
  const text = sells.filter((kind) => kind !== "Miscellaneous").slice(0, 3).join(", ").toLowerCase(); // prettier-ignore
  return text.charAt(0).toUpperCase() + text.slice(1);
};

/** Where to go for a source outdoors: the spots, or the ways into the interior. */
export function goTo({ place, spots }: Source): Spot[] {
  if (place && place.entrances.length > 0) return place.entrances.map(({ spot }) => spot);
  return spots.filter(({ map }) => map === "world");
}

/** One key for each place, because two regions can hold a place of the same name. */
export const placeKey = ({ place }: Source) =>
  place ? `${place.name}|${place.region ?? ""}` : null;

/** The part of an address that opens a version, such as `greater`. */
export const idOf = ({ label, name }: Pick<Version, "label" | "name">) =>
  (label ?? name).toLowerCase().replace(/[^a-z0-9]+/g, "-");

/**
 * The version to which the first sentence of the page of an item leads. Several can share a name, and the first
 * source of each is its easiest. Undefined without a proven source.
 */
export function easiestVersion({
  name,
  easiest: way,
  versions,
}: ItemDocument): Version | undefined {
  const proven = versions.filter(({ sources }) => confirmed(sources).length > 0);
  const isIt = ({ name: own, sources: [first] }: Version) =>
    own === (way?.version ?? name) &&
    first?.kind === way?.kind &&
    first?.price === way?.price &&
    first?.place?.name === way?.place?.name;
  return proven.find(isIt) ?? proven[0];
}

/** The first source in a few words: where it is, and what it takes. */
export function easiest(sources: readonly Source[]): string {
  const [source] = sources;
  if (!source) return "No known source";
  if (source.recipe) return `${source.recipe.craft} recipe`;
  const { kind, from, place, chance, conditions } = source;
  const price = kind === "shop" ? `${getting(source)}${from ? ` from ${from}` : ""}` : null;
  const catches = conditions.find((condition) => /^(theft|take|locked)$/.test(condition.kind));
  return [
    place?.name ?? (kind === "shop" ? null : giver(source)),
    price ?? (chance.kind === "certain" ? null : getting(source)),
    catches ? catches.short.charAt(0).toLowerCase() + catches.short.slice(1) : null,
  ]
    .filter(Boolean)
    .join(", ");
}

/** What sets a version apart, for the list of versions. */
export function gist({ effects, damage, physicalArmor, magicArmor }: Facts): string {
  if (effects.length > 0)
    return linesOf(effects)
      .map(({ when, text }) => (when ? `${when}: ${text}` : text))
      .join(" ");
  if (damage !== null) return `Damage ${damage}`;
  const armor = [
    physicalArmor && `${physicalArmor} physical`,
    magicArmor && `${magicArmor} magic`,
  ].filter(Boolean);
  return armor.length > 0 ? `Defense: ${armor.join(", ")}` : "No special effect";
}
