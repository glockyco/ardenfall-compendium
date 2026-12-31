import { sinceMoment } from "./since.ts";
import type {
  Condition,
  Habitat,
  Moment,
  MomentCondition,
  PersonDocument,
  PersonOpening,
  PersonService,
  PlaceLink,
} from "./document.ts";
import { phraseOf } from "./conditions.ts";
import { goodsOf } from "./goods.ts";
import {
  atPlace,
  isFloating,
  isPlaceName,
  beforePlace,
  placeNamed,
  placesInText,
} from "./at-place.ts";
import { capitalized, listed, uncapitalized } from "./text.ts";
import { pronounsOf } from "./pronouns.ts";
import { pluralOf } from "./plural.ts";
import { isRole } from "./roles.ts";

interface Someone {
  readonly name: string;
  readonly places: readonly Habitat[];
}

const MANY = 3;

/** The spots by name, or how many there are when naming them all would fill the page. */
function spotsOf(places: readonly Habitat[]): string {
  const unique = new Map(places.map(({ place }) => [place.name, place]));
  const spots = placesInText([...unique.values()]);
  // One more name is shorter than a count that hides it.
  const shown = spots.length <= MANY + 1 ? spots : spots.slice(0, 2);
  const rest = unique.size - shown.reduce((sum, { count }) => sum + count, 0);
  const names = shown.map(({ name }) => name);
  const said = shown.map(({ before, name }, at) => `${beforePlace(names, at, rest === 0 && at === names.length - 1)}${before}${name}`); // prettier-ignore
  return `${said.join("")}${rest > 0 ? ` and in ${rest} other place${rest === 1 ? "" : "s"}` : ""}`;
}

/** What someone does for a player. */
export interface Services {
  /** The kinds of things that they sell, the largest choice first. */
  readonly wares: readonly string[];
  /** The addresses of the places where they sell them. */
  readonly shops: readonly string[];
  /** What has to happen before they sell anything, such as `During the quest "Light the Lamp".` */
  readonly limit: MomentCondition | null;
  readonly skills: readonly string[];
  /** With the standing that each of them takes. Null when a new character has it. */
  readonly services: readonly Pick<PersonService, "kind" | "from">[];
  /** The faction whose standing counts. Null for someone without one. */
  readonly faction: string | null;
  /** The quests that start with them, and where. */
  readonly quests: readonly { readonly quest: string; readonly where: string }[];
  readonly rides: PersonDocument["rides"];
  /** Whether a player can buy a house from them. */
  readonly hasHouse: boolean;
}

const SERVICES: Record<PersonService["kind"], (s: string) => string> = {
  heal: (s) => `heal${s} you`,
  bed: (s) => `rent${s} you a bed`,
  repair: (s) => `repair${s} your things`,
};

const inSentence = (name: string) => (isRole(name) ? `the ${name}` : name);

/** What has to have happened before the conditions of a spot hold, with the condition that says so. */
const momentIn = (
  conditions: readonly Condition[],
  relation: Moment["relation"],
): { readonly since: string; readonly condition: MomentCondition } | undefined =>
  conditions.flatMap((one) => {
    if ((one.kind !== "later" && one.kind !== "quest") || one.moment?.relation !== relation)
      return [];
    const since = sinceMoment(one.moment);
    return since === null ? [] : [{ since, condition: one }];
  })[0];

/** The whole text of an opening. */
export const textOfOpening = ({ first, others }: Pick<PersonOpening, "first" | "others">): string =>
  [`${first}.`, ...others].join(" ");

/**
 * `One lives with Ann and the other with Ben.` Those with the same housemates stand together. Null where someone
 * lives with a whole crowd, because its names say less than the places where they stand.
 */
function homesOf(housemates: readonly (readonly string[])[], count: number): string | null {
  if (housemates.length === 0 || housemates.length > MANY) return null;
  if (housemates.some((names) => names.length > MANY)) return null;
  const all = Map.groupBy(housemates, (names) => listed(names.toSorted(), "and"));
  let told = 0;
  const homes = [...all.values()].map((same, at) => {
    told += same.length;
    const isRest = at > 0 && told === count;
    const some = NUMBERS[same.length] ?? `${same.length}`;
    const whose = same.length === count ? (count === 2 ? "both" : `all ${some}`) : isRest ? `the other${same.length > 1 ? ` ${some}` : ""}` : some; // prettier-ignore
    const verb = at > 0 ? "" : same.length > 1 ? " live" : " lives";
    return `${whose}${verb} with ${listed(same[0]!, "and")}`;
  });
  return `${capitalized(listed(homes, "and"))}.`;
}

const NUMBERS = ["", "one", "two", "three"];

/** What someone does for a player and where, or who they are when they do nothing. */
export function personOpening(
  { name, places }: Someone,
  {
    gender,
    housemates,
  }: {
    readonly gender: string | null;
    /** With whom each of several people lives. */
    readonly housemates: readonly (readonly string[])[];
  },
  { wares, shops, limit, skills, services, faction, quests, rides, hasHouse }: Services,
): PersonOpening {
  const isMoved = ({ conditions }: Habitat) => momentIn(conditions, "after") !== undefined;
  // Someone whom a quest brings to another spot is still one person.
  const isLater = ({ conditions }: Habitat) => conditions.some(({ kind }) => kind === "later");
  const atStart = places.filter((one) => !isLater(one));
  const first = atStart.length > 0 ? atStart : places.filter((one) => !isMoved(one)).slice(0, 1);
  const moved = places.find(isMoved);
  // Someone whom only a quest brings to the first spot does nothing for a new character.
  const bringing = atStart.length > 0 ? undefined : momentIn(first[0]?.conditions ?? [], "until");
  const later = bringing === undefined ? "" : ` ${bringing.since}`;
  const where = first.length === 0 ? "" : ` ${spotsOf(first)}`;
  const count = first.reduce((sum, { most }) => sum + most, 0);

  const goods = goodsOf(wares);
  const sure = rides.filter(({ refusal }) => refusal === null);
  const goals = [...new Set(sure.map(({ to }) => placeNamed(to.name)))];
  const isRefused = sure.length > 0 && sure.every(({ conditions }) => conditions.length > 0);
  const tasks = [...new Set(quests.map(({ quest }) => `"${quest}"`))];
  const s = count > 1 ? "" : "s";
  // "To Farwatch in Westford" would read as if the one lay in the other.
  const [plain, earned] = [services.filter(({ from }) => from === null), services.filter(({ from }) => from !== null)]; // prettier-ignore
  const isDriver = goals.length > 0 && plain.length === 0 && skills.length === 0;
  const from =
    isDriver && /^ (?:in|at|on) /.test(where) ? `from ${where.replace(/^ \w+ /, "")} ` : "";
  const sale = goods === "" ? null : `sell${s} ${goods}`;
  /** The shop opens later than its merchant comes, so the sentence about them can't promise it. */
  const isLimited =
    sale !== null &&
    limit !== null &&
    limit.moment?.relation !== "after" &&
    (limit.moment?.relation !== "until" || limit.text !== bringing?.condition.text);
  const starting = `start${s} the quest${tasks.length > 1 ? "s" : ""} ${listed(tasks, "and")}`;
  const { subject: they, object: them, isPlural } = pronounsOf(count > 1 ? null : gender);
  const does = (some: typeof services) => some.map(({ kind }) => SERVICES[kind](s));
  // Few people help a player and many trade, so that comes behind it.
  const doing = [
    ...does(plain),
    ...(skills.length > 0 ? [`train${s} you in ${listed(skills, "and")}`] : []),
    ...(goals.length > 0 ? [`take${s} travelers ${from}to ${listed(goals, "and")}`] : []),
    ...(sale !== null && !isLimited ? [sale] : []),
    ...(tasks.length > 0 && count === 1 ? [starting] : []),
    ...(earned.length > 0 ? [listed(does(earned), "and")] : []),
  ];
  // It comes last, so that it doesn't hold for the rest.
  const trust = earned[0] ? ` if your reputation with ${faction ?? them} is ${earned[0].from} or better` : ""; // prettier-ignore
  const only = isLimited ? `, but only ${uncapitalized(phraseOf(limit))}` : "";
  const facts = (told: readonly MomentCondition[], spots: readonly Habitat[]) => ({
    place: linkIn(spots),
    quests: [
      ...new Set([
        ...quests.map(({ quest }) => quest),
        ...told.flatMap((condition) => condition.quests),
      ]),
    ],
    tells: told.map(({ text }) => text),
  });
  const limiting = isLimited ? [limit] : [];
  if (count > 1) {
    // Of those who share a name, some can have a shop and others none.
    const selling = first.filter(({ place }) => shops.includes(place.address));
    const isPartly = sale !== null && selling.length > 0 && selling.length < first.length;
    const all = [...doing, ...(isLimited ? [sale] : [])].filter((each) => !isPartly || each !== sale); // prettier-ignore
    const spots = [...new Set(quests.map((one) => atPlace(one.where)))];
    return {
      ...facts(limiting, first),
      first: isRole(name)
        ? `There are ${count} ${pluralOf(name)}`
        : `There are ${count} people called ${name}`,
      others: [
        ...(where !== "" ? [`You meet them${where}.`] : []),
        ...[homesOf(housemates, count)].filter((homes) => homes !== null),
        ...(isPartly ? [`Those ${spotsOf(selling)} ${sale}${only}.`] : []),
        ...(all.length > 0 ? [`They ${listed(all, "and")}${trust}${isPartly ? "" : only}.`] : []),
        // A name that many share says nothing about which of them has the quest.
        ...(tasks.length > 0
          ? [`One of them, ${listed(spots, "or")}, starts${starting.slice("start".length)}.`]
          : []),
      ],
    };
  }
  const known = isRole(name) ? `The ${name}` : name;
  if (hasHouse)
    return {
      ...facts([], first),
      // "Sells you a house in Westford" would say where the house is.
      first: `You can buy a house from ${inSentence(name)}${where}`,
      others: doing.length > 0 ? [`${capitalized(they)} also ${listed(doing, "and")}.`] : [],
    };
  const [main, ...others] = doing;
  if (main === undefined && sale !== null)
    return {
      ...facts(limiting, first),
      first: `${known} ${sale}${where}${only}`,
      others: [],
    };
  const told = [...(bringing === undefined ? [] : [bringing.condition]), ...limiting];
  if (main === undefined)
    return {
      ...facts(told, first),
      first: `You can find ${inSentence(name)}${where}`,
      others:
        later === "" ? [] : [`${capitalized(they)} ${isPlural ? "are" : "is"} only there${later}.`],
    };
  const after = momentIn(moved?.conditions ?? [], "after");
  // Whoever moves to a shop trades only there.
  const shop = goods === "" ? undefined : moved;
  const there =
    shop !== undefined && after !== undefined
      ? ` ${atPlace(shop.place.name)} ${after.since}`
      : from === ""
        ? where
        : "";
  const begin = `${main}${there}`;
  // Behind "to Akaga and Ishgana", a comma keeps what else they do apart.
  const all = goals.length > 1 && isDriver && others.length === 1 ? `${begin}, and ${others[0]}` : listed([begin, ...others], "and"); // prettier-ignore
  return {
    ...facts(
      [...told, ...(shop !== undefined && after !== undefined ? [after.condition] : [])],
      shop === undefined ? first : [shop],
    ),
    first: `${known} ${all}${trust}${later && `, but only${later}`}`,
    others: [
      ...(isRefused ? [`At first ${they} ${isPlural ? "refuse" : "refuses"}.`] : []),
      ...(isLimited
        ? [`${capitalized(they)} also ${isPlural ? "sell" : "sells"} ${goods}${only}.`]
        : []),
    ],
  };
}

/** The page of the first place that has a name of its own. "South of Westford" isn't Westford. */
function linkIn(spots: readonly Habitat[]): PlaceLink | null {
  const { place } = spots.find((one) => isPlaceName(one.place.name)) ?? spots[0] ?? {};
  return place === undefined ? null : { kind: "place", name: place.name, address: place.address };
}

/** Where a creature lives. One that was placed by hand stands in one spot. */
export function creatureOpening({ name, places }: Someone, isPlaced: boolean): string {
  // Whoever looks for one tries the ground first.
  const byHeight = places.toSorted(
    (a, b) => Number(isFloating(a.place.name)) - Number(isFloating(b.place.name)),
  );
  return `The ${name} ${isPlaced ? "is" : /Larvae$/.test(name) ? "live" : "lives"} ${spotsOf(byHeight)}.`;
}
