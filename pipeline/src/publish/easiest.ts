import type { Cast } from "./cast.ts";
import { isBehindDoor, isBreakIn } from "./conditions.ts";
import type {
  Chance,
  Condition,
  ConditionKind,
  Easiest,
  ItemDocument,
  Source,
  SourceKind,
  Version,
} from "./document.ts";
import type { LoadedSnapshot } from "../snapshot/load.ts";
import { holdersAt, wholeOf } from "./chances.ts";
import { marksIn } from "./gate.ts";
import { grouped } from "./numbers.ts";
import { coinOf } from "./stories.ts";
import { atPlace } from "./at-place.ts";
import { capitalized, headOf, listed, uncapitalized, withArticle } from "./text.ts";
import type { World } from "./world.ts";

/** Between two of these, one chance is as good as another. */
const STEPS = [1, 0.5, 0.25, 0.1, 0.01];

/** What has to be done or awaited before. */
const WAITING: ReadonlySet<ConditionKind> = new Set([
  "locked",
  "needs",
  "quest",
  "reward",
  "later",
  "appears",
  "skill",
]);

/**
 * How hard a way is. The first number that differs decides:
 *
 * 1. a proven way before an unconfirmed one
 * 2. everything else before one that a player only gets to with the item itself
 * 3. everything else before killing someone who would leave the player alone
 * 4. a certain one before a chance, and chances by steps of a half, a quarter, a tenth and a hundredth, because a
 *    bought thing with a good chance is easier than a free one with next to none
 * 5. one that a player walks, jumps or swims to before one that takes a flight
 * 6. a legal one before theft, robbing people and opening the door of someone
 * 7. one without a fight
 * 8. one that needs nothing first, such as a key, a quest or an hour
 * 9. a free one before a bought one, and that before a recipe, which needs ingredients
 * 10. the one nearest to where a new character starts
 */
function effortOf(
  { kind, chance, conditions, price, place, spots }: Source,
  world: World,
): number[] {
  const has = (wanted: ConditionKind) => conditions.some((condition) => condition.kind === wanted);
  const share = chance.kind === "certain" ? 1 : chance.any;
  const isRobbery = kind === "person";
  // Of an interior, the way in counts.
  const from =
    place === null || place.entrances.length === 0
      ? spots
      : place.entrances.map(({ spot }) => spot);
  return [
    marksIn(conditions).length,
    has("itself") ? 1 : 0,
    has("kill") ? 1 : 0,
    STEPS.filter((step) => share < step).length,
    has("way") ? 1 : 0,
    has("theft") || isRobbery || conditions.some(isBreakIn) ? 1 : 0,
    kind === "creature" || isRobbery ? 1 : 0,
    conditions.some((condition) => WAITING.has(condition.kind)) ? 1 : 0,
    kind === "recipe" ? 2 : price === null ? 0 : 1,
    Math.min(...from.map((spot) => world.fromStart(spot)), from.length === 0 ? 0 : Infinity),
    -share,
    price ?? 0,
  ];
}

function compare(a: readonly number[], b: readonly number[]): number {
  for (const [at, one] of a.entries()) {
    const other = b[at] ?? 0;
    if (one !== other) return one < other ? -1 : 1;
  }
  return 0;
}

/** All of some sources by the rule above, so that the first one is the easiest wherever only one is shown. */
export function byEffort(sources: readonly Source[], world: World): Source[] {
  const nameOf = ({ place, from }: Source) => `${place?.name ?? ""} ${from ?? ""}`;
  return sources
    .map((source) => ({ source, effort: effortOf(source, world) }))
    .sort(
      (a, b) =>
        compare(a.effort, b.effort) ||
        b.source.count * b.source.amount.to - a.source.count * a.source.amount.to ||
        nameOf(a.source).localeCompare(nameOf(b.source), "en"),
    )
    .map(({ source }) => source);
}

/** The easiest of some sources, by the rule above. */
export function easiestSource(sources: readonly Source[], world: World): Source | null {
  const [first, ...others] = sources.map((source) => ({ source, effort: effortOf(source, world) }));
  if (first === undefined) return null;
  return others.reduce((best, one) => (compare(one.effort, best.effort) < 0 ? one : best), first)
    .source;
}

/** What a first sentence is made from. */
interface Context {
  readonly loaded: LoadedSnapshot;
  readonly world: World;
  readonly cast: Cast;
}

/** Whether a player gets it without wronging anyone. */
const isFair = ({ kind, conditions }: Source): boolean =>
  marksIn(conditions).length === 0 &&
  !conditions.some(({ kind }) => kind === "theft" || kind === "kill") &&
  !conditions.some(isBreakIn) &&
  !(kind === "person" && conditions.some((one) => one.kind === "take" && one.isInPockets));

/**
 * The first sentence of the page of an item. Whoever looks for a name wants the version that has it, so that one counts
 * when there is a fair way to it. Otherwise the easiest way of all does, and of equal ones that to the first version.
 */
export function easiestWay(
  { name: pageName, type }: Pick<ItemDocument, "name" | "type">,
  versions: readonly Version[],
  context: Context,
): Easiest | null {
  const named = versions.filter(({ name, sources }) => name === pageName && sources.some(isFair));
  let best: { version: Version; source: Source } | null = null;
  for (const version of named.length > 0 ? named : versions) {
    const source = easiestSource(version.sources, context.world);
    if (source === null) continue;
    if (
      best === null ||
      compare(effortOf(source, context.world), effortOf(best.source, context.world)) < 0
    )
      best = { version, source };
  }
  if (best === null) return null;
  const { version, source } = best;
  const name = version.name === pageName ? null : version.name;
  return wayOf(source, version.sources, { name, itemName: version.name, type }, context);
}

/**
 * One way as a sentence. It says `it` for an item without a name, which stands above the sentence. Of `all` ways, it
 * counts the other containers of the place with it.
 */
export function wayOf(
  only: Source,
  all: readonly Source[],
  item: { readonly name: string | null; readonly itemName: string; readonly type: string },
  { cast, loaded }: Pick<Context, "cast" | "loaded">,
): Easiest {
  const holders = holdersAt(only, all);
  const source = wholeOf(only, all);
  const { kind, page, place, price, chance } = source;
  const words = itemWords(item.name, item.itemName, item.type);
  return {
    text: sentence(source, holders, words, isCommon(source, cast), () => coinOf(loaded).name),
    version: item.name,
    kind,
    page,
    place: place === null ? null : { kind: "place", name: place.name, address: place.address },
    price,
    chance,
    condition: mainCondition(source),
  };
}

const MATTERING: readonly ConditionKind[] = [
  "itself",
  "way",
  "locked",
  "needs",
  "quest",
  "reward",
  "later",
  "appears",
  "skill",
  "theft",
  "learn",
];

function mainCondition({ kind: way, conditions }: Source): Condition | null {
  for (const kind of MATTERING) {
    // The chance of goods counts the days on which their merchant isn't there.
    if (way === "shop" && kind === "appears") continue;
    const all = conditions.filter((condition) => condition.kind === kind && !isMet(condition));
    // A lock asks for more than the right hour.
    const found = all.find((condition) => !isOnlyByHours(condition)) ?? all[0];
    if (found !== undefined) return found;
  }
  return null;
}

/** Whether nobody has to open the lock on the way who comes at the right hour. */
const isOnlyByHours = (condition: Condition): boolean =>
  isBehindDoor(condition) && condition.isByHours;

const KNOWN = "Recipe known from the start.";

/** Nothing that a reader has to do. A limit such as `up to 15` only says when a better version comes out. */
const isMet = ({ kind, text }: Condition): boolean =>
  text === KNOWN || (kind === "skill" && text.includes(" up to "));

interface ItemWords {
  /** At the start of a sentence. */
  readonly subject: string;
  readonly object: string;
  /** Once the sentence has named it. */
  readonly again: string;
  readonly isPlural: boolean;
}

function itemWords(name: string | null, itemName: string, type: string): ItemWords {
  // Of a scroll of strong winds, the scroll counts.
  const head = headOf(itemName);
  const isText = type === "Book" || type === "Note" || type === "Recipe";
  const isPlural =
    !isText &&
    !/\blens$/i.test(head) &&
    (/(?:[^su]|[aeiou]e)s$/i.test(head) || /(?:Teeth|Antennae)$/.test(head));
  const again = isPlural ? "them" : "it";
  if (name !== null) return { subject: name, object: name, again, isPlural };
  return { subject: isPlural ? "They" : "It", object: again, again, isPlural };
}

const BODY_OF = "Body of ";

/** Several can share a name, such as the villagers of a place or the creatures of a kind. */
function isCommon({ from }: Source, cast: Cast): boolean {
  const link = cast.linkOf(from?.startsWith(BODY_OF) === true ? from.slice(BODY_OF.length) : from);
  return link?.kind === "creature" || cast.isCommon(link);
}

function sentence(
  source: Source,
  holders: readonly Source[],
  item: ItemWords,
  isCommon: boolean,
  currency: () => string,
): string {
  const main = mainCondition(source);
  const said =
    holders.length > 1
      ? amongAll(source, holders, item)
      : clauses[source.kind](source, item, isCommon, currency);
  const isStolen = source.conditions.some((condition) => condition.kind === "theft");
  const locks = main?.kind !== "locked" ? [] : source.conditions.filter(({ kind }) => kind === "locked"); // prettier-ignore
  const doors = locks.filter(isBehindDoor);
  const door = doors.find((condition) => !isOnlyByHours(condition)) ?? doors[0];
  const ending = main === null ? "" : inSentence(door ?? main);
  const odds = source.kind === "shop" ? oddsOf(source.chance) : null;
  const but = isStolen
    ? `, but taking ${item.again} is theft`
    : odds === null
      ? ""
      : `, but only has ${item.again} ${odds < 0.005 ? "less than 1%" : `about ${percentOf(odds)}`} of the time`;
  const isSaid = ending !== "" && main?.kind !== "locked";
  // Every door and the chest itself can have a lock.
  const untold = locks.length > 0 ? locks : main === null || isSaid ? [] : [main];
  const after = untold.map((condition) => afterwards(condition, source)).join("");
  return `${said}${ending}${but}.${after}`;
}

/** The condition as the end of a sentence. Empty for one that needs a sentence of its own. */
function inSentence(condition: Condition): string {
  const { text } = condition;
  const words = text.replace(/\.$/, "");
  switch (condition.kind) {
    case "locked":
      return isBehindDoor(condition) ? ` ${uncapitalized(condition.where)}` : "";
    case "quest":
      return condition.during === null ? "" : ` ${uncapitalized(words)}`;
    case "appears":
      return words.startsWith("Available from") ? words.replace("Available", "") : "";
    case "skill":
      return ` with${words.slice("With".length)}`;
    case "later":
      return condition.moment?.relation === "after" ? ` after ${condition.moment.clause}` : "";
    case "needs": {
      if (words.includes(" Or: ") || words.includes(". ")) return "";
      if (words.startsWith("You hand over")) return ` for${words.slice("You hand over".length)}`;
      const except = words.match(/ unless .*/);
      if (except !== null) return except[0];
      const needed = words.replace(/^Needs /, "");
      return needed.endsWith(" character") ? ` if you play ${needed}` : ` if you have ${needed}`;
    }
    default:
      return "";
  }
}

function afterwards(condition: Condition, { from }: Source): string {
  const { text } = condition;
  // A reward for a quest goes without saying to whoever completes it.
  if (condition.kind === "theft") return "";
  if (condition.kind === "reward" && condition.when === "success") return "";
  if (condition.kind === "locked") {
    const { of, opens, isOpenable } = condition;
    if (opens === null) return "";
    if (of === "door") return ` ${opens}`;
    return isOpenable ? ` The ${noun(from).name} ${uncapitalized(opens)}` : ` ${text}`;
  }
  if (condition.kind === "learn")
    return ` ${text.replace(/^Recipe learned/, "You learn the recipe")}`;
  return ` ${text}`;
}

/** A plain word such as `chest` gets an article, and a name of its own keeps its capitals. */
function noun(from: string | null): { readonly name: string; readonly isPlain: boolean } {
  const name = from ?? "container";
  const isPlain = !/[\s'](?=[A-Z])|'s /.test(name);
  return { name: isPlain ? name.toLowerCase() : name, isPlain };
}

function holder({ from, count, conditions }: Source): string {
  const { name, isPlain } = noun(from);
  const isLocked = conditions.some(
    (condition) => condition.kind === "locked" && !isBehindDoor(condition),
  );
  const words = `${isLocked ? "locked " : ""}${name}`;
  if (/'s /.test(name) && !isLocked) return name;
  return count === 1 && !isPlain ? `the ${words}` : withArticle(words);
}

const at = ({ place }: Source): string => (place === null ? "" : ` ${atPlace(place.name)}`);

/** A chance of 1% or more in whole percent. */
const percentOf = (share: number): string => `${Math.min(99, Math.round(share * 100))}%`;

const chanceOf = (share: number): string =>
  share < 0.005 ? "less than a 1% chance" : `${withArticle(percentOf(share))} chance`;

function oddsOf(chance: Chance): number | null {
  return chance.kind === "certain" ? null : chance.any;
}

function lying(verb: "lie" | "grow") {
  return (source: Source, { subject, isPlural }: ItemWords): string => {
    const spots = source.count > 1 ? ` in ${source.count} spots` : "";
    return `${subject} ${isPlural ? verb : `${verb}s`}${spots}${at(source)}`;
  };
}

function contained(source: Source, { subject, object, isPlural }: ItemWords): string {
  const odds = oddsOf(source.chance);
  const { name } = noun(source.from);
  const where = (many: string) =>
    source.count === 1 ? holder(source) : `${many} of the ${source.count} ${name}s`;
  return odds === null
    ? `${subject} ${isPlural ? "are" : "is"} in ${where("each")}${at(source)}`
    : `There is ${chanceOf(odds)} to find ${object} in ${where("one")}${at(source)}`;
}

/** All that a player searches in a place, such as `the 6 crates and 2 barrels`. */
function amongAll(source: Source, holders: readonly Source[], { object }: ItemWords): string {
  const counts = new Map<string, number>();
  for (const { kind, from, count } of holders) {
    const name = kind === "body" ? "body" : noun(from).name;
    counts.set(name, (counts.get(name) ?? 0) + count);
  }
  const names = [...counts].map(([name, count], at) => {
    const many = `${count} ${name === "body" ? "bodies" : `${name}s`}`;
    return count === 1 ? `the ${name}` : at === 0 ? `the ${many}` : many;
  });
  return `There is ${chanceOf(oddsOf(source.chance) ?? 1)} to find ${object} in ${listed(names, "and")}${at(source)}`;
}

function onBody(
  source: Source,
  { subject, object, isPlural }: ItemWords,
  isCommon: boolean,
): string {
  const { count, from } = source;
  const odds = oddsOf(source.chance);
  const whose = from?.startsWith(BODY_OF) === true ? from.slice(BODY_OF.length) : null;
  const one =
    whose === null ? (from ?? "body") : `body of ${isCommon ? withArticle(whose) : whose}`;
  const many = whose === null ? `${count} ${one}s` : `bodies of ${count} ${whose}s`;
  if (odds !== null) {
    const where = count === 1 ? `the ${one}` : `one of the ${many}`;
    return `There is ${chanceOf(odds)} to find ${object} on ${where}${at(source)}`;
  }
  return count === 1
    ? `${subject} ${isPlural ? "are" : "is"} on the ${one}${at(source)}`
    : whose === null
      ? `Each of the ${many}${at(source)} has ${object}`
      : `${subject} ${isPlural ? "are" : "is"} on the ${many}${at(source)}`;
}

function who(from: string | null, isCommon: boolean): string {
  if (from === null) return "Someone";
  // They have another name in every game.
  const stranger = /^(?:Merchant|Stranger)(?= \(|$)/.exec(from)?.[0];
  if (stranger !== undefined) return `A ${stranger.toLowerCase()}${from.slice(stranger.length)}`;
  return isCommon ? capitalized(withArticle(from)) : from;
}

/** The sentence for each kind of source, up to its condition. */
const clauses: Record<
  SourceKind,
  (source: Source, item: ItemWords, isCommon: boolean, currency: () => string) => string
> = {
  lying: lying("lie"),
  plant: lying("grow"),
  container: contained,
  body: onBody,
  shop: (source, { object }, isCommon, currency) =>
    `${who(source.from, isCommon)} sells ${object} for ${grouped(source.price ?? 0)} ${currency()}${at(source)}`,
  person: (source, { object }, isCommon) => {
    const canBeRobbed = source.conditions.some((one) => one.kind === "take" && one.isInPockets);
    const name = `${who(source.from, isCommon)}${at(source)}`;
    if (source.conditions.some((condition) => condition.kind === "kill"))
      return `You get ${object} by killing ${name.replace(/^An? /, (article) => article.toLowerCase())}`;
    return canBeRobbed
      ? `${name} carries ${object} and can be pickpocketed`
      : `${name} drops ${object} when killed`;
  },
  creature: (source, { object }) => {
    const odds = oddsOf(source.chance);
    const name = `${source.count === 1 ? "The" : "Every"} ${source.from}${at(source)}`;
    return odds === null
      ? `${name} drops ${object} when killed`
      : `${name} has ${chanceOf(odds)} to drop ${object}`;
  },
  minko: (source, { object }) => `A Minko${at(source)} drops ${object} when you get close`,
  gift: (source, { object }, isCommon) =>
    source.from === null
      ? `You get ${object}${at(source)}`
      : `${who(source.from, isCommon)} gives ${object} to you${at(source)}`,
  reward: (source, { subject, isPlural }) =>
    `${subject} ${isPlural ? "are" : "is"} a reward for the quest "${source.from}"`,
  recipe: ({ recipe, from, conditions }, { object }) => {
    const isKnown = conditions.some(({ text }) => text === KNOWN);
    const verb = recipe?.craft === "Cooking" ? "cook" : "brew";
    return `You can ${verb} ${object} from the recipe ${from}${isKnown ? ", which you know from the start" : ""}`;
  },
  start: (_, { object }) => `You start the game with ${object}`,
};
