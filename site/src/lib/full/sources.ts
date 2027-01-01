import { sinceMoment } from "../../../../pipeline/src/publish/since.ts";
import { FIXED } from "./links.ts";
import type {
  Condition,
  ItemDocument,
  Moment,
  MomentCondition,
  Range,
  Source,
  Spot,
  TakeCondition,
  Version,
} from "../../../../pipeline/src/publish/document.ts";
import { holdersAt, partsOf, wholeOf } from "../../../../pipeline/src/publish/chances.ts";
import { goodsOf } from "../../../../pipeline/src/publish/goods.ts";
import { whoseBody } from "../../../../pipeline/src/publish/nameless.ts";
import { needWords } from "../../../../pipeline/src/publish/need-words.ts";
import { grouped } from "../../../../pipeline/src/publish/numbers.ts";
import { theOwn } from "../../../../pipeline/src/publish/roles.ts";
import { withArticle } from "../../../../pipeline/src/publish/text.ts";
import { and, atPlace, capitalized, isPlain, lower, NO_WAY, one, several, span } from "./words.ts";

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

/** How hard the locks of the thing itself are that a lockpick opens. A door on the way has its own row. */
export const levelsOf = (conditions: readonly Condition[]): string[] =>
  conditions.flatMap((one) =>
    one.kind === "locked" && one.of === "itself" && one.level !== null ? [one.level] : [],
  );
/** Whether it gives the item each time. A page tells such ways before those that depend on luck. */
export const isSteady = ({ chance }: Pick<Source, "chance">) => chance.kind === "certain";
export const isTheft = ({ conditions }: Pick<Source, "conditions">) =>
  conditions.some(({ kind }) => kind === "theft");
/** How a player gets something from someone who has it on them. */
export const isTaking = (one: Condition): one is TakeCondition =>
  one.kind === "take" || one.kind === "kill";
/** Whether something is there or on offer only from some point of the game on, or only during a quest. */
export const isTimed = (one: Condition): one is MomentCondition =>
  one.kind === "later" || one.kind === "quest";
/** Since when, such as `once you have lit the lamp`, if a condition says so in this way. */
export const sinceIn = (condition: Condition, relation: Moment["relation"]): string | undefined =>
  isTimed(condition) && condition.moment?.relation === relation
    ? (sinceMoment(condition.moment) ?? undefined)
    : undefined;
/** What a condition keeps to itself, because it would give a quest away. */
export const secretIn = (condition: Condition): string | null =>
  (isTimed(condition) && condition.moment?.secret) || null;
/** Whether two conditions say the same, also in what they keep to themselves. */
export const isSame = (one: Condition, other: Condition): boolean =>
  one.text === other.text && secretIn(one) === secretIn(other);
/** Whether someone who would leave the player alone has to die for it. */
export const isKilling = ({ conditions }: Pick<Source, "conditions">) =>
  conditions.some(({ kind }) => kind === "kill");
/** Whether a player has to rob or kill someone for it. Whoever attacks first drops what they have like a creature. */
const isRobbing = ({ conditions, kind }: { conditions: readonly Condition[]; kind: string }) =>
  isKilling({ conditions }) ||
  (kind === "person" && conditions.some((one) => isTaking(one) && one.isInPockets));
/** What a player pays for with their reputation. */
export const isCrime = (source: Pick<Source, "conditions" | "kind">) =>
  isTheft(source) || isRobbing(source);
/** What takes a crime or a fight with someone who wears it. Easier ways come before it. */
export const isCostly = (source: Pick<Source, "conditions" | "kind">) =>
  isCrime(source) || source.kind === "person";
/** How many of an item a player may take in a place for certain: what lies around, in containers and on bodies. */
export const surelyIn = (sources: readonly Source[], address: string): number =>
  sources
    .filter(
      (source) =>
        /^(?:lying|container|body)$/.test(source.kind) &&
        source.place?.address === address &&
        isSteady(source) &&
        !isCrime(source),
    )
    .reduce((sum, { count, amount }) => sum + count * amount.from, 0);

/** What the law forbids about it, in a few words with the bounty. Null when a player may simply take it. */
export function crimeOf({
  kind,
  from,
  conditions,
}: Pick<Source, "conditions" | "from"> & { kind: string }): string | null {
  const shortOf = (about: Condition["kind"]) => conditions.find((each) => each.kind === about)?.short; // prettier-ignore
  const theft = shortOf("theft");
  if (theft) return theft;
  if (!isRobbing({ conditions, kind })) return null;
  return [
    isKilling({ conditions }) ? `Kill ${from ?? "someone"}` : "Pickpocket or kill",
    shortOf("bounty"),
  ]
    .filter(Boolean)
    .join(", ");
}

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

/** What is rarer than that would round to nothing. */
const LEAST = 0.005;
/** A share as a player reads it. The site never says "1 in 33". */
export function odds(share: number): string {
  // Only what would round to all or nothing gets words, so that two chances of 1% add up to 2% for a reader too.
  if (share >= 0.995) return "over 99%";
  if (share < LEAST) return "under 1%";
  return `${Math.round(share * 100)}%`;
}

export const range = ({ from, to }: Range) => span(from, to);
/** How often it gives the item, from 0 to 1. */
export const shareOf = ({ chance }: Pick<Source, "chance">) =>
  chance.kind === "certain" ? 1 : chance.any;

/** "4%" for equal containers, or "25% to 50%" from the worst to the best. */
export function eachOdds({ from, to }: Range): string {
  const [worst, best] = [odds(from), odds(to)];
  if (worst === best) return best;
  return from < LEAST ? `at most ${best}` : `${worst} to ${best}`;
}

/**
 * How often something is there. Null for what always is, and where a condition says on how many days. The map says it
 * at the spot, so there it is `here`.
 */
export function thereOf(
  rows: readonly Pick<Source, "chance" | "conditions">[],
  where: "there" | "here" = "there",
): string | null {
  if (rows.some((row) => row.chance.kind === "certain" || drawn(row))) return null;
  const none = rows.reduce((left, { chance }) => left * (chance.kind === "certain" ? 0 : 1 - chance.any), 1); // prettier-ignore
  return `${capitalized(odds(1 - none))} chance to be ${where}.`;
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
 * How likely a player finds it on sale, with the days on which a merchant isn't there. Nothing when it is there
 * as long as its shop is, which isn't always.
 */
export function stockOf({ chance, conditions }: Stock): string | null {
  if (chance.kind !== "certain") return `${capitalized(odds(chance.any))} chance to be in stock`;
  return conditions.some(({ kind }) => kind === "stock") ? ALWAYS : null;
}

/** `a 4% chance`, `an 8% chance` or `less than a 1% chance`, for a share as `odds` tells it. */
export const chanceOf = (share: string) =>
  share.startsWith("under")
    ? "less than a 1% chance"
    : `${/^(?:8|11%|18%|over)/.test(share) ? "an" : "a"} ${share} chance`;
/** What all of them give together, for a row that has the chance of one. `where` can leave out some, such as a theft. */
export const togetherOf = (share: number, where = "") =>
  `${share < LEAST ? "Less than a 1%" : capitalized(odds(share))} chance to find at least one there${where}.`;

/** The value of a row and what the reader has to know to read it right. */
export function worth(source: Source): { value: string; note: string | null } {
  const { chance, count, amount, price, kind } = source;
  if (kind === "shop") {
    return { value: `${grouped(price ?? 0)} ${money}`, note: stockOf(source) };
  }
  if (chance.kind === "certain") {
    if (count === 1) return { value: range(amount), note: null };
    const all = { from: count * amount.from, to: count * amount.to };
    return { value: range(all), note: amount.to > 1 ? `${range(amount)} from each` : null };
  }
  return { value: odds(chance.any), note: null };
}

/** What a player gets at one spot of a row. Where several things share a spot, only their sum is known. */
export const amountHere = ({
  kind,
  count,
  amount,
  spots,
}: Pick<Source, "amount" | "count" | "kind" | "spots">): Range =>
  /^(?:lying|plant)$/.test(kind) && count !== spots.length
    ? { from: count * amount.from, to: count * amount.to }
    : amount;

/** The chance that at least one of several has it. */
export const TOGETHER = "chance to find one there";
/** What stands behind the chance of someone in several places. */
export const KILL = "chance per kill";
/** What stands beside the place in a row: how many there are, the price or the chance. */
export function valueOf(source: Source): { many?: string; value?: string; unit?: string } {
  const { chance, kind, price, count, amount } = source;
  if (kind === "shop") return { value: grouped(price ?? 0), unit: money };
  const { value } = worth(source);
  if (chance.kind === "certain") return value === "1" ? {} : { many: value };
  if (count > 1) return { value, unit: TOGETHER };
  return { value, unit: amount.to > 1 ? `chance of ${range(amount)}` : "chance" };
}
/** What stands beside a row that names what it is about, such as `Crate (10)`: the chance of one of them. */
export function eachValueOf(source: Source): ReturnType<typeof valueOf> {
  const { chance, count, amount } = source;
  if (source.kind === "shop" || chance.kind === "certain" || count === 1) return valueOf(source);
  const unit = amount.to > 1 ? `chance of ${range(amount)} each` : "chance each";
  return { value: eachOdds(chance.each), unit };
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
    gift: from ? `Gift from ${from}` : "For a quest",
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
export function told(condition: Condition): string {
  const { kind, text, short } = condition;
  if (
    kind === "regrows" ||
    kind === "locked" ||
    kind === "way" ||
    kind === "itself" ||
    kind === "later" ||
    kind === "quest" ||
    kind === "reward" ||
    kind === "needs"
  )
    return text;
  if (/^(?:take|kill|given|bounty|appears|away)$/.test(kind)) return text;
  return short;
}

/** The key that opens something, as `Opens with Gloamgate Key`. A lock without a key says nothing here. */
export function keyFor(conditions: readonly Condition[]): string | null {
  const [key] = conditions.flatMap(({ kind, items }) => (kind === "locked" ? items : []));
  return key ? `Opens with ${key.name}` : null;
}
/** What a merchant sells, in one short line. */
export const wares = (sells: readonly string[]): string => {
  const text = goodsOf(sells);
  return capitalized(text);
};

/** What a player has to do or wait for before. */
const isBound = ({ conditions }: Source) =>
  conditions.some(({ kind }) => /^(?:way|itself|locked|needs|quest|reward|later)$/.test(kind));
/**
 * How surely a player gets something, from 0 for what always lies there for free. Money comes next, then a chance, and
 * something stolen or taken in a fight with someone counts like a chance of one in ten.
 */
export function rankOf(sources: readonly Source[]): number {
  const [first] = sources;
  if (!first) return 9;
  const { chance, price } = wholeOf(first, sources);
  if (isKilling(first)) return 8;
  if (isCostly(first)) return chance.kind === "certain" ? 2.9 : 5 - chance.any;
  if (chance.kind === "certain") return (price === null ? 0 : 1) + (isBound(first) ? 0.5 : 0);
  return 3 - chance.any;
}

/** Where to go for a source outdoors: the spots, or the ways into the interior. */
export function goTo({ place, spots }: Source): Spot[] {
  if (place && place.entrances.length > 0) return place.entrances.map(({ spot }) => spot);
  return spots.filter(({ map }) => map === "world");
}

/** One key for each place, because two regions can hold a place of the same name. */
export const placeKey = ({ place }: Source) =>
  place ? `${place.name}|${place.region ?? ""}` : null;

/** Whoever has a name stands first. A chest is only known by its place. */
export const isSomeone = ({ kind, from }: Pick<Source, "kind" | "from">) =>
  from !== null && /^(?:shop|person|minko|creature|gift|reward)$/.test(kind);
/** To whom or where a source leads, which has one row on the page of an item. */
const goalOf = (source: Source) =>
  isSomeone(source) ? source.from! : (placeKey(source) ?? giver(source));
/**
 * What a row with a single way to one version leaves out, such as `3 more versions, 4 more places`. The places are those
 * of the same version. Null when nothing is left out. `called` is the word for one of the others, and `names` are what
 * they are called where a line has room for that.
 */
export function leftOut(
  version: Pick<Version, "sources">,
  others: readonly Pick<Version, "sources">[] = [],
  { called = "version", names = [] }: { called?: string; names?: readonly string[] } = {},
): string | null {
  const found = others.filter(({ sources }) => sources.length > 0).length;
  const more = (count: number, word: string) =>
    // Together, so that no line ends with the number.
    count > 0 ? [`${count}${FIXED}more${FIXED}${word}${count === 1 ? "" : "s"}`] : [];
  const ways = new Set(version.sources.map(goalOf)).size;
  const besides =
    names.length > 0
      ? [names.length === 1 ? `Also a ${names[0]} ${called}` : `Also ${and(names)} ${called}s`]
      : more(found, called);
  return [...besides, ...more(ways - 1, "place")].join(", ") || null;
}

/** The part of an address that opens a version, such as `greater`. */
export const idOf = ({ label, name }: Pick<Version, "label" | "name">) =>
  (label ?? name).toLowerCase().replace(/[^a-z0-9]+/g, "-");

/** `locked (Easy)`, but `Lore Magic 70`, because a skill keeps its name. */
const withinLine = (short: string) => (/^\p{Lu}\S*(?: \p{Lu}\S*)* \d+$/u.test(short) ? short : lower(short)); // prettier-ignore

/**
 * The version to which the first sentence of the page of an item leads. Several can share a name, and the first
 * source of each is its easiest. Undefined without a proven source.
 */
export function easiestVersion({
  name,
  easiest: way,
  versions,
}: ItemDocument): Version | undefined {
  const proven = versions.filter(({ sources }) => sources.length > 0);
  const isIt = ({ name: own, sources: [first] }: Version) =>
    own === (way?.version ?? name) &&
    first?.kind === way?.kind &&
    first?.price === way?.price &&
    first?.place?.name === way?.place?.name;
  return proven.find(isIt) ?? proven[0];
}

/**
 * The first source in a few words: who has it, where, and what it takes. `version` stands behind it where a list or the
 * search shows it for an item with several. `isInside` is for a line in which something stands before it, and `isBrief`
 * for a row of a long list, whose item has the whole sentence on its page.
 */
export function easiest(
  sources: readonly Source[],
  version: string | null = null,
  isInside = false,
  isBrief = false,
): string {
  const [source] = sources;
  if (!source) return NO_WAY;
  const way = source.recipe
    ? `${source.recipe.craft} recipe`
    : wayOf(source, sources, isInside ? lower : (verb) => verb, isBrief);
  return version === null ? way : `${way} (${version})`;
}
/** Of the containers of a place the most common kinds stand by name. */
const KINDS = 2;
/** What a player searches, such as `6 crates and 2 barrels` or `the Elf Skeleton`. The most common kinds stand by name. */
export function holdersOf(holders: readonly Source[]): string {
  const counted = (own: readonly Source[]) =>
    [...Map.groupBy(own, ({ from, kind }) => from ?? (kind === "body" ? "Body" : "Container"))]
      .map(([name, same]) => [name, same.reduce((sum, { count }) => sum + count, 0)] as const)
      .toSorted((a, b) => b[1] - a[1]);
  const boxes = counted(holders.filter(({ kind }) => kind !== "body"));
  // A skeleton is a thing with a name of its own, and of all others the name says whose body it is.
  const lying = counted(holders.filter(({ kind }) => kind === "body").map((source) => (whoseBody(source.from ?? "") === null ? source : { ...source, from: null }))); // prettier-ignore
  const isLong = boxes.length > KINDS + 1;
  const called = ([name, count]: readonly [string, number]) =>
    // A few have a name of their own, such as `Gekki's Cache`.
    count > 1
      ? `${count} ${name === "Body" ? "bodies" : several(name)}`
      : name.includes("'s ")
        ? theOwn(name)
        : isPlain(name)
          ? one(name)
          : `the ${name}`;
  const shown = [...boxes.slice(0, isLong ? KINDS : undefined), ...lying].map(called);
  return and(isLong ? [...shown, "more"] : shown);
}
/** What something depends on that isn't a thing to have, such as `during the quest "The Lamp"`. Null for all else. */
function dependsOn(condition: Condition): string | null {
  if (condition.kind === "reward") return condition.when === "choice" ? "depending on your choices" : null; // prettier-ignore
  if (condition.kind === "needs") {
    const { ask, until, short, quests, factions } = condition;
    if (until !== null) return `until you complete the quest "${until}"`;
    return ask === null && quests.length + factions.length > 0
      ? `needs ${withinLine(short)}`
      : null;
  }
  if (!isTimed(condition)) return null;
  const { during, quests, short } = condition;
  if (during !== null) return `during the quest "${during}"`;
  const names = quests.map((name) => `"${name}"`);
  if (names.length === 0) return withinLine(short);
  // Either of several quests can be enough, or it can take all of them. The page of the item says which.
  return names.length === 1 ? `needs the quest ${names[0]}` : `depends on the quests ${and(names)}`;
}
/** What it takes, in a few words. The page of the item says all of it. */
function takesOf({ kind, conditions }: Source): string[] {
  const asks = conditions.flatMap((one) => (one.kind === "needs" && one.ask ? [needWords(one.ask)] : [])); // prettier-ignore
  const way = conditions.find((one) => one.kind === "way");
  const locks = conditions.filter((one) => one.kind === "locked");
  // The door comes first for whoever gets there.
  const lock = locks.find(({ of }) => of === "door") ?? locks[0];
  // The chance of goods counts the days on which their merchant isn't there.
  const hours = kind === "shop" ? null : conditions.find((one) => one.kind === "appears")?.hours;
  // Several things take a player to an island, whose name says so.
  const [thing, ...others] = way?.items ?? [];
  const isBreakIn = lock?.isCrime === true && !isTheft({ conditions });
  const locked = lock && `${withinLine(lock.short)}${isBreakIn ? ` that ${/ doors/.test(lock.short) ? "are" : "is"} a crime to open` : ""}`; // prettier-ignore
  const given = conditions.find((condition) => condition.kind === "given");
  return [
    ...asks,
    ...conditions.map(dependsOn),
    hours,
    thing && others.length === 0 ? `with ${withArticle(thing.name)}` : null,
    given ? withinLine(given.short) : null,
    locked,
  ].flatMap((text) => text ?? []);
}
/** What the chance of a whole place depends on, such as `locks and the time of day`. Null when nothing differs. */
function luckBy(first: Source, all: readonly Source[]): string | null {
  const reasons = partsOf(holdersAt(first, all)).map(({ condition }) => {
    if (condition.kind === "locked") return "locks";
    if (condition.kind === "appears") return condition.hours === null ? "the day" : "the time of day"; // prettier-ignore
    const [quest] = condition.quests;
    return quest === undefined ? withinLine(condition.short) : `the quest "${quest}"`;
  });
  return reasons.length === 0 ? null : `depending on ${and([...new Set(reasons)].toSorted())}`;
}
/** What a player does to whoever has it: the words before the name. */
export const doing = ({ kind, isInPockets, isInPocketsUnworn }: TakeCondition): string => {
  if (kind === "kill") return isInPocketsUnworn ? "Kill or pickpocket" : "Kill";
  return isInPockets ? "Pickpocket or kill" : "Dropped by";
};
/** `start` puts the first word of a sentence into the case that it needs. A name keeps its own. */
function wayOf(
  first: Source,
  all: readonly Source[],
  start: (verb: string) => string,
  isBrief: boolean,
): string {
  const source = wholeOf(first, all);
  const { kind, from, place, chance, conditions } = source;
  const where =
    kind === "reward" && from !== null
      ? `Reward from "${from}"`
      : isSomeone(source)
        ? `${from}${place ? ` ${atPlace(place.name)}` : ""}`
        : (place?.name ?? giver(source));
  // The chance is that of the whole place, and the page of the item names what to search there.
  const by = luckBy(first, all);
  const luck =
    chance.kind === "certain"
      ? null
      : `${by === null || shareOf(source) < LEAST ? "" : "up to "}${valueOf(source).value} ${valueOf({ ...source, count: 1 }).unit}`;
  const taking = conditions.find(isTaking);
  const victim = `${taking?.who ?? (source.count > 1 && from !== null ? withArticle(from) : from)}${place ? ` ${atPlace(place.name)}` : ""}`;
  if (taking?.kind === "kill") {
    // It comes after every other way, so nobody sells it. The page says that a player has to kill for it.
    const isSame = from !== null && all.every(({ from: other }) => other === from);
    const isHere = all.every((other) => placeKey(other) === placeKey(source));
    const others = isSame ? (isHere ? "" : " and elsewhere") : " and by others";
    const holder = `${start(taking.isWorn ? "Worn by" : "Carried by")} ${victim}${others}`;
    // Nobody kills the same person in all of their places, so the page counts each of them by itself.
    const isApart = isSame && !isHere && chance.kind === "chance" && chance.each.from === chance.each.to; // prettier-ignore
    const own = isApart ? `${odds(chance.each.from)} ${KILL}` : luck;
    return [holder, own, ...takesOf(source)].filter(Boolean).join(", ");
  }
  /** Whoever wants something for it makes no gift. */
  const isTrade = conditions.some((one) => one.kind === "needs" && one.ask?.form === "gives");
  const isStolen = !taking && isTheft({ conditions }) && place !== null;
  const takes = takesOf(source);
  // Where nothing else is known, the name of the quest says more than that it is for one.
  if (kind === "gift" && from === null && place === null && takes.length > 0)
    return start(capitalized(takes.join(", ")));
  return [
    isStolen
      ? `${start("Steal it")} ${atPlace(place.name)}`
      : taking && kind !== "shop"
        ? `${start(doing(taking))} ${victim}`
        : where,
    // Nobody gives what lies ready for a quest.
    kind === "gift" && from !== null && !isTrade ? "as a gift" : null,
    // A list with a column for it leaves the price out.
    kind === "shop" && source.price !== null ? getting(source) : null,
    kind === "shop" && chance.kind !== "certain"
      ? isBrief
        ? `${odds(chance.any)} chance`
        : lower(stockOf(source)!)
      : null,
    kind === "shop" ? null : luck,
    // "Up to" says already that it differs.
    isBrief ? null : by,
    ...takes.map((text) =>
      isBrief ? text.replace(/^behind a door that is (?=locked from )/, "") : text,
    ),
  ]
    .filter(Boolean)
    .join(", ");
}
/** What stands before the way to a version. Null when it has the name of the item. */
export const easiestLabel = (item: ItemDocument, version: Version): string | null =>
  item.versions.length > 1 && version.name !== item.name ? (version.label ?? version.name) : null;
/** The easiest way to an item, which names the version that it leads to unless that has the name of the item. */
export function easiestOf(item: ItemDocument, isInside = false): string | null {
  const version = easiestVersion(item);
  if (!version) return null;
  return easiest(version.sources, easiestLabel(item, version), isInside);
}
