import { sinceMoment } from "./since.ts";
import { isNameless, whoseBody } from "./nameless.ts";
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
import { holdersAt, partsOf, partsText, wholeOf } from "./chances.ts";
import { needWords } from "./need-words.ts";
import { isSeveralThings, pluralOf } from "./plural.ts";
import { grouped } from "./numbers.ts";
import { coinOf } from "./stories.ts";
import { atPlace, isFloating } from "./at-place.ts";
import { isRole, theOwn } from "./roles.ts";
import { capitalized, listed, uncapitalized, withArticle } from "./text.ts";
import type { World } from "./world.ts";

/** Between two of these, one chance is as good as another. */
const STEPS = [1, 0.5, 0.25, 0.1, 0.01];

/** So many numbers of the effort say how sure a way is: the ones up to the chance. */
const SURENESS = 4;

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
 * 1. everything else before one that a player only gets to with the item itself
 * 2. everything else before killing someone who would leave the player alone
 * 3. a certain one before a chance, and chances by steps of a half, a quarter, a tenth and a hundredth, because a
 *    bought thing with a good chance is easier than a free one with next to none
 * 4. one that a player surely walks to before one that takes a flight or a climb
 * 5. a legal one before theft, robbing people and opening the door of someone
 * 6. one without a fight
 * 7. one that needs nothing first, such as a key, a quest or an hour
 * 8. a free one before a bought one, and that before a recipe, which needs ingredients
 * 9. the one nearest to where a new character starts
 *
 * One thing stands outside of this order, see `isFreeToTake`.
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
    has("itself") ? 1 : 0,
    has("kill") ? 1 : 0,
    STEPS.filter((step) => share < step).length,
    has("way") || has("away") || isFloating(place?.name ?? "") ? 1 : 0,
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

/** Whether a player first has to find the recipe. */
const isToLearn = ({ conditions }: Source): boolean =>
  conditions.some((one) => one.kind === "learn" && one.how !== null);
/**
 * Whether it surely lies there for everyone, if only on an island in the sky. It comes before a recipe that a player has
 * to find, although the recipe comes before a theft, and a theft on the ground before the island.
 */
const isFreeToTake = ({ kind, chance, conditions, price }: Source): boolean =>
  (kind === "container" || kind === "lying" || kind === "body") &&
  chance.kind === "certain" &&
  price === null &&
  !conditions.some(
    (one) =>
      WAITING.has(one.kind) || one.kind === "theft" || one.kind === "itself" || isBreakIn(one),
  );

/** All of some sources by the rule above, so that the first one is the easiest wherever only one is shown. */
export function byEffort(sources: readonly Source[], world: World): Source[] {
  const nameOf = ({ place, from }: Source) => `${place?.name ?? ""} ${from ?? ""}`;
  const sorted = sources
    .map((source) => ({ source, effort: effortOf(source, world) }))
    .sort(
      (a, b) =>
        compare(a.effort, b.effort) ||
        b.source.count * b.source.amount.to - a.source.count * a.source.amount.to ||
        nameOf(a.source).localeCompare(nameOf(b.source), "en"),
    )
    .map(({ source }) => source);
  const free = sorted[0] && isToLearn(sorted[0]) ? sorted.find(isFreeToTake) : undefined;
  return free ? [free, ...sorted.filter((source) => source !== free)] : sorted;
}

/** The easiest of some sources, by the rule above. */
export function easiestSource(sources: readonly Source[], world: World): Source | null {
  const [first, ...others] = sources.map((source) => ({ source, effort: effortOf(source, world) }));
  if (first === undefined) return null;
  const easier = (best: typeof first, one: typeof first) => (compare(one.effort, best.effort) < 0 ? one : best); // prettier-ignore
  const { source } = others.reduce(easier, first);
  return isToLearn(source) ? (byEffort(sources, world)[0] ?? source) : source;
}

/** What a first sentence is made from. */
interface Context {
  readonly loaded: LoadedSnapshot;
  readonly world: World;
  readonly cast: Cast;
}

/** Whether a player gets it without wronging anyone. */
const isFair = ({ kind, conditions }: Source): boolean =>
  !conditions.some(({ kind }) => kind === "theft" || kind === "kill") &&
  !conditions.some(isBreakIn) &&
  !(kind === "person" && conditions.some((one) => one.kind === "take" && one.isInPockets));

/**
 * The way that the page of an item, the lists and the search name first: the easiest of all versions, and of equal ones
 * that to the first version. The version with the name of the page comes before others that are as sure, when there is a
 * fair way to it. A poor chance to get it never hides a sure way to another one.
 */
export function easiestWay(
  { name: pageName, type }: Pick<ItemDocument, "name" | "type">,
  versions: readonly Version[],
  context: Context,
): Easiest | null {
  const all = versions.flatMap((version) => {
    const source = easiestSource(version.sources, context.world);
    return source === null ? [] : [{ version, source, effort: effortOf(source, context.world) }];
  });
  const [first, ...others] = all;
  if (first === undefined) return null;
  type Way = typeof first;
  const easier = (best: Way, one: Way) => (compare(one.effort, best.effort) < 0 ? one : best);
  const best = others.reduce(easier, first);
  const [named, ...namesakes] = all.filter(
    ({ version, effort }) =>
      version.name === pageName &&
      version.sources.some(isFair) &&
      compare(effort.slice(0, SURENESS), best.effort.slice(0, SURENESS)) === 0,
  );
  const { version, source } = named === undefined ? best : namesakes.reduce(easier, named);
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
    text: sentence(source, holders, words, calledIn(source, cast), () => coinOf(loaded).name),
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
    // What a player has or pays ends the sentence, and other needs take one of their own.
    const found =
      all.find((one) => (one.kind === "needs" ? one.ask !== null : !isOnlyByHours(one))) ?? all[0];
    if (found !== undefined) return found;
  }
  return null;
}

/** What has to happen or hold besides the condition that the sentence names first. */
const besides = ({ kind: way, conditions }: Source, main: Condition | null): Condition[] =>
  conditions.filter(
    (one) =>
      one !== main &&
      (/^(?:needs|quest|later)$/.test(one.kind) || (one.kind === "appears" && way !== "shop")),
  );

/** Whether nobody has to open the lock on the way who comes at the right hour. */
const isOnlyByHours = (condition: Condition): boolean =>
  isBehindDoor(condition) && condition.isByHours;

/** Whether a new character can do it already. */
const isMet = (condition: Condition): boolean =>
  condition.kind === "learn"
    ? condition.how === null
    : condition.kind === "skill" && condition.isMet;

interface ItemWords {
  /** At the start of a sentence. */
  readonly subject: string;
  readonly object: string;
  /** With everything that sets it apart, such as `Greater Potion of Glue`. */
  readonly name: string;
  readonly isPlural: boolean;
}

function itemWords(name: string | null, itemName: string, type: string): ItemWords {
  const isText = type === "Book" || type === "Note" || type === "Recipe";
  const isPlural = isSeveralThings(itemName, type);
  const again = isPlural ? "them" : "it";
  if (name !== null) {
    // Nobody finds "a Common Meat".
    const object = isPlural || isText || type === "Food" ? name : withArticle(name);
    return { subject: capitalized(object), object, name, isPlural };
  }
  return { subject: isPlural ? "They" : "It", object: again, name: itemName, isPlural };
}

/** Whoever has it, in the middle of a sentence. Null for an object. */
function calledIn({ from }: Source, cast: Cast): string | null {
  if (from === null) return null;
  const name = whoseBody(from) ?? from;
  const link = cast.linkOf(name);
  return link === null ? null : cast.called(name, link);
}

function sentence(
  source: Source,
  holders: readonly Source[],
  item: ItemWords,
  called: string | null,
  currency: () => string,
): string {
  const main = mainCondition(source);
  const said =
    holders.length > 1
      ? amongAll(source, holders, item)
      : clauses[source.kind](source, item, called, currency);
  const isStolen = source.conditions.some((condition) => condition.kind === "theft");
  const locks = main?.kind !== "locked" ? [] : source.conditions.filter(({ kind }) => kind === "locked"); // prettier-ignore
  const doors = locks.filter(isBehindDoor);
  const door = doors.find((condition) => !isOnlyByHours(condition)) ?? doors[0];
  const ending = main === null ? "" : inSentence(door ?? main);
  const odds = source.kind === "shop" ? oddsOf(source.chance) : null;
  const but = isStolen
    ? `, but taking ${item.isPlural ? "them" : "it"} is stealing`
    : odds === null
      ? ""
      : `, with ${chanceOf(odds)} to be in stock`;
  const isSaid = ending !== "" && main?.kind !== "locked";
  // Every door and the chest itself can have a lock.
  const untold =
    locks.length > 0
      ? [...doors, ...locks.filter((one) => !isBehindDoor(one))]
      : main === null || isSaid
        ? []
        : [main];
  const told = [...untold, ...besides(source, main)]
    .map((condition) => afterwards(condition, source, doors.length > 0))
    .join("");
  // Whoever steals knows that already.
  const after = isStolen ? told.replaceAll(/ Opening (?:it|them) is a crime\./g, "") : told;
  const parts = partsText(partsOf(holders));
  return `${said}${ending}${but}.${parts === null ? "" : ` ${parts}`}${after}`;
}

/** The condition as the end of a sentence. Empty for one that needs a sentence of its own. */
function inSentence(condition: Condition): string {
  const { text } = condition;
  const words = text.replace(/\.$/, "");
  switch (condition.kind) {
    case "locked":
      return isBehindDoor(condition) ? ` ${uncapitalized(condition.where)}` : "";
    case "quest":
      return /^Only (?:once|during|after) /.test(words) ? words.slice("Only".length) : "";
    case "appears":
      return condition.hours === null ? "" : ` from ${condition.hours}`;
    case "skill":
      return ` with ${condition.short}`;
    case "later":
      return condition.moment?.relation === "after" ? ` ${sinceMoment(condition.moment)}` : "";
    case "needs": {
      const { ask } = condition;
      return ask === null ? "" : ` ${needWords(ask)}`;
    }
    default:
      return "";
  }
}

function afterwards(condition: Condition, { from }: Source, isBehind: boolean): string {
  const { text } = condition;
  // A reward for a quest goes without saying to whoever completes it.
  if (condition.kind === "theft") return "";
  if (condition.kind === "reward" && condition.when === "success") return "";
  if (condition.kind === "locked") {
    const { of, opens, where } = condition;
    if (opens === null) return "";
    // The sentence has said where it is, and that a chest is locked.
    if (of === "door") return text.slice(where.length + 1);
    return isBehind ? ` For the ${noun(from).name}, ${uncapitalized(opens)}` : ` ${opens}`;
  }
  if (condition.kind === "learn") return ` You learn the recipe ${condition.how}.`;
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
  if (/'s /.test(name) && !isLocked) return theOwn(name);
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

const spotsOf = ({ count }: Source): string => (count > 1 ? ` in ${count} places` : "");

function contained(source: Source, { subject, object, isPlural }: ItemWords): string {
  const odds = oddsOf(source.chance);
  const { name } = noun(source.from);
  const where = (many: string) =>
    source.count === 1 ? holder(source) : `${many}the ${source.count} ${pluralOf(name)}`;
  return odds === null
    ? `${subject} ${isPlural ? "are" : "is"} in ${where("each of ")}${at(source)}`
    : `There is ${chanceOf(odds)} to find ${object} in ${where("")}${at(source)}`;
}

/** All that a player searches in a place, such as `the 6 crates and 2 barrels`. */
function amongAll(source: Source, holders: readonly Source[], { object }: ItemWords): string {
  const counts = new Map<string, number>();
  for (const { kind, from, count } of holders) {
    const name = kind === "body" ? "body" : noun(from).name;
    counts.set(name, (counts.get(name) ?? 0) + count);
  }
  const names = [...counts].map(([name, count], at) => {
    const many = `${count} ${pluralOf(name)}`;
    return count === 1 ? `the ${name}` : at === 0 ? `the ${many}` : many;
  });
  // Whoever has no lockpick or comes at the wrong hour has a smaller chance.
  const odds = chanceOf(oddsOf(source.chance) ?? 1);
  const most = partsOf(holders).length > 0 && !odds.startsWith("less") ? "up to " : "";
  return `There is ${most}${odds} to find ${object} in ${listed(names, "and")}${at(source)}`;
}

function onBody(
  source: Source,
  { subject, object, isPlural }: ItemWords,
  called: string | null,
): string {
  const { count, from } = source;
  const odds = oddsOf(source.chance);
  const whose = from === null ? null : whoseBody(from);
  const one =
    whose === null
      ? noun(from ?? "body").name
      : `body of ${called ?? (isRole(whose) ? withArticle(whose) : whose)}`;
  const many =
    whose === null ? `${count} ${pluralOf(one)}` : `bodies of ${count} ${pluralOf(whose)}`;
  if (odds !== null) {
    const where = count === 1 ? `the ${one}` : `the ${many}`;
    return `There is ${chanceOf(odds)} to find ${object} on ${where}${at(source)}`;
  }
  return count === 1
    ? `${subject} ${isPlural ? "are" : "is"} on the ${one}${at(source)}`
    : whose === null
      ? `Each of the ${many}${at(source)} has ${object}`
      : `${subject} ${isPlural ? "are" : "is"} on the ${many}${at(source)}`;
}

/** In the middle of a sentence, such as `Ann`, `the Dock Hermit` or `a stranger`. */
function who(from: string | null, called: string | null): string {
  if (from === null) return "someone";
  return isNameless(from) ? `a ${uncapitalized(from)}` : (called ?? from);
}

/** The sentence for each kind of source, up to its condition. */
const clauses: Record<
  SourceKind,
  (source: Source, item: ItemWords, called: string | null, currency: () => string) => string
> = {
  lying: (source, { object }) => `You can find ${object}${spotsOf(source)}${at(source)}`,
  plant: (source, { subject, isPlural }) =>
    `${subject} ${isPlural ? "grow" : "grows"}${spotsOf(source)}${at(source)}`,
  container: contained,
  body: onBody,
  shop: (source, { object }, called, currency) =>
    `${capitalized(who(source.from, called))} sells ${object} for ${grouped(source.price ?? 0)} ${currency()}${at(source)}`,
  person: (source, { object }, called) => {
    const canBeRobbed = source.conditions.some((one) => one.kind === "take" && one.isInPockets);
    const name = `${who(source.from, called)}${at(source)}`;
    if (source.conditions.some((condition) => condition.kind === "kill"))
      return `You get ${object} by killing ${name}`;
    return canBeRobbed
      ? `You can pickpocket ${object} from ${name}`
      : `${capitalized(name)} drops ${object} when killed`;
  },
  creature: (source, { object }) => {
    const odds = oddsOf(source.chance);
    const name = `${source.count === 1 ? "The" : "Every"} ${source.from}${at(source)}`;
    return odds === null
      ? `${name} drops ${object} when killed`
      : `${name} has ${chanceOf(odds)} to drop ${object}`;
  },
  minko: (source, { object }) => `A Minko${at(source)} drops ${object} when you get close`,
  gift: (source, { object }, called) =>
    source.from === null
      ? `You get ${object}${at(source)}`
      : `${capitalized(who(source.from, called))} gives ${object} to you${at(source)}`,
  reward: (source, { subject, isPlural }) =>
    `${subject} ${isPlural ? "are" : "is"} a reward for the quest "${source.from}"`,
  recipe: ({ recipe, from, conditions }, { object, name }) => {
    const isKnown = conditions.some((one) => one.kind === "learn" && one.how === null);
    const verb = recipe?.craft === "Cooking" ? "cook" : "brew";
    // A recipe that bears the name of the item says nothing new.
    const what = `You can ${verb} ${object}${from === name ? "" : ` from the recipe ${from}`}`;
    return `${what}${isKnown ? `${from === name ? " with a recipe" : ","} ${from === name ? "that" : "which"} you know from the start` : ""}`;
  },
  start: (_, { object }) => `You start the game with ${object}`,
};
