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
import { atPlace, isFloating, isPlaceName } from "./at-place.ts";
import { capitalized, listed, uncapitalized, withArticle } from "./text.ts";
import { pronounsOf } from "./pronouns.ts";
import { isRole } from "./roles.ts";

interface Someone {
  readonly name: string;
  readonly places: readonly Habitat[];
}

const MANY = 3;

/** The spots by name, or how many there are when naming them all would fill the page. */
function spotsOf(places: readonly Habitat[]): string {
  const spots = [...new Set(places.map(({ place }) => atPlace(place.name)))];
  if (spots.length <= MANY) return listed(spots, "and");
  // One more name is shorter than a count that hides it.
  if (spots.length === MANY + 1) return listed(spots, "and");
  return `${listed(spots.slice(0, 2), "and").replace(" and ", ", ")} and ${spots.length - 2} other places`;
}

/** What someone does for a player. */
export interface Services {
  /** The kinds of things that they sell, the largest choice first. */
  readonly wares: readonly string[];
  /** What has to happen before they sell anything, such as `During the quest "Light the Lamp".` */
  readonly limit: MomentCondition | null;
  readonly skills: readonly string[];
  /** An earned one is only for who they think well of. */
  readonly services: readonly {
    readonly kind: PersonService["kind"];
    readonly isEarned: boolean;
  }[];
  /** The quests that start with them, and where. */
  readonly quests: readonly { readonly quest: string; readonly where: string }[];
  readonly rides: PersonDocument["rides"];
}

const SERVICES: Record<PersonService["kind"], (s: string) => string> = {
  heal: (s) => `heal${s} you`,
  bed: (s) => `rent${s} you a bed`,
  repair: (s) => `repair${s} your things`,
};

/** What has to have happened before the conditions of a spot hold, with the condition that says so. */
const momentIn = (
  conditions: readonly Condition[],
  relation: Moment["relation"],
): { readonly clause: string; readonly condition: MomentCondition } | undefined =>
  conditions.flatMap((one) =>
    (one.kind === "later" || one.kind === "quest") &&
    one.moment?.relation === relation &&
    one.moment.clause !== null
      ? [{ clause: one.moment.clause, condition: one }]
      : [],
  )[0];

/** The whole text of an opening. */
export const textOfOpening = ({ first, others }: Pick<PersonOpening, "first" | "others">): string =>
  [`${first}.`, ...others].join(" ");

/** `One lives with Ann and the other with Ben.` Those with the same housemates stand together. */
function homesOf(housemates: readonly (readonly string[])[], count: number): string {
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
    race,
    gender,
    age,
    housemates,
  }: {
    readonly race: string | null;
    readonly gender: string | null;
    readonly age: string | null;
    /** With whom each of several people lives. */
    readonly housemates: readonly (readonly string[])[];
  },
  { wares, limit, skills, services, quests, rides }: Services,
): PersonOpening {
  const isMoved = ({ conditions }: Habitat) => momentIn(conditions, "after") !== undefined;
  // Someone whom a quest brings to another spot is still one person.
  const isLater = ({ conditions }: Habitat) => conditions.some(({ kind }) => kind === "later");
  const atStart = places.filter((one) => !isLater(one));
  const first = atStart.length > 0 ? atStart : places.filter((one) => !isMoved(one)).slice(0, 1);
  const moved = places.find(isMoved);
  // Someone whom only a quest brings to the first spot does nothing for a new character.
  const bringing = atStart.length > 0 ? undefined : momentIn(first[0]?.conditions ?? [], "until");
  const later = bringing === undefined ? "" : ` until ${bringing.clause}`;
  const where = first.length === 0 ? "" : ` ${spotsOf(first)}`;
  const count = first.reduce((sum, { most }) => sum + most, 0);

  const goods = goodsOf(wares);
  // Someone whom nobody ever got to take them along carries no travelers.
  const sure = rides.filter(({ unconfirmed }) => unconfirmed === null);
  const goals = [...new Set(sure.map(({ to }) => to.name))];
  const isRefused = sure.length > 0 && sure.every(({ conditions }) => conditions.length > 0);
  const tasks = [...new Set(quests.map(({ quest }) => `"${quest}"`))];
  const s = count > 1 ? "" : "s";
  // "To Farwatch in Westford" would read as if the one lay in the other.
  const isDriver = goals.length > 0 && goods === "" && skills.length === 0;
  const from = isDriver && where.startsWith(" in ") ? `from ${where.slice(4)} ` : "";
  const sale = goods === "" ? null : `sell${s} ${goods}`;
  /** The shop opens later than its merchant comes, so the sentence about them can't promise it. */
  const isLimited =
    sale !== null &&
    limit !== null &&
    limit.moment?.relation !== "after" &&
    (limit.moment?.relation !== "until" || limit.moment.clause !== bringing?.clause);
  const starting = `start${s} the quest${tasks.length > 1 ? "s" : ""} ${listed(tasks, "and")}`;
  const { subject: they, isPlural } = pronounsOf(count > 1 ? null : gender);
  const who = `${they} ${isPlural ? "trust" : "trusts"}`;
  const doing = (isEarned: boolean) =>
    services.filter((one) => one.isEarned === isEarned).map(({ kind }) => SERVICES[kind](s));
  const earned = doing(true);
  const does = [
    ...(sale !== null && !isLimited ? [sale] : []),
    ...doing(false),
    ...(skills.length > 0 ? [`train${s} ${listed(skills, "and")}`] : []),
    ...(goals.length > 0 ? [`take${s} travelers ${from}to ${listed(goals, "and")}`] : []),
    ...(tasks.length > 0 && count === 1 ? [starting] : []),
    ...(earned.length > 0 ? [listed(earned, "and")] : []),
  ];
  // It comes last, so that it doesn't hold for the rest.
  const trust = earned.length > 0 ? ` once ${who} you` : "";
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
    const all = [...does, ...(isLimited ? [sale] : [])];
    const spots = [...new Set(quests.map((one) => atPlace(one.where)))];
    const many = count === 2 ? "two" : count;
    return {
      ...facts(limiting, first),
      first: isRole(name)
        ? `${many === "two" ? "Two" : many} people${where} are just called ${name}`
        : `There are ${many} people called ${name}${where}`,
      others: [
        ...(housemates.length > 0 && housemates.length <= MANY ? [homesOf(housemates, count)] : []),
        ...(all.length > 0 ? [`They ${listed(all, "and")}${trust}${only}.`] : []),
        // A name that many share says nothing about which of them has the quest.
        ...(tasks.length > 0
          ? [`One of them, ${listed(spots, "or")}, starts${starting.slice("start".length)}.`]
          : []),
      ],
      tellsRace: false,
    };
  }
  const known = isRole(name) ? `The ${name}` : name;
  const [main, ...others] = does;
  if (main === undefined && sale !== null)
    return {
      ...facts(limiting, first),
      first: `${known} ${sale}${where}${only}`,
      others: [],
      tellsRace: false,
    };
  const told = [...(bringing === undefined ? [] : [bringing.condition]), ...limiting];
  if (main === undefined)
    return {
      ...facts(told, first),
      first: `${known} is ${withArticle(`${age === "Old" ? "old " : ""}${race ?? "person"}`)}${where}`,
      others: later === "" ? [] : [`They aren't there${later}.`],
      tellsRace: race !== null,
    };
  const after = momentIn(moved?.conditions ?? [], "after");
  // Whoever moves to a shop trades only there.
  const shop = goods === "" ? undefined : moved;
  const there =
    shop !== undefined && after !== undefined
      ? ` ${atPlace(shop.place.name)} after ${after.clause}`
      : from === ""
        ? where
        : "";
  return {
    ...facts(
      [...told, ...(shop !== undefined && after !== undefined ? [after.condition] : [])],
      shop === undefined ? first : [shop],
    ),
    first: `${known} ${listed([`${main}${there}`, ...others], "and")}${trust}${later && `, but not${later}`}`,
    others: [
      ...(isRefused ? [`At first ${they} ${isPlural ? "refuse" : "refuses"}.`] : []),
      ...(isLimited
        ? [`${capitalized(they)} also ${isPlural ? "sell" : "sells"} ${goods}${only}.`]
        : []),
    ],
    tellsRace: false,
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
  return `The ${name} ${isPlaced ? "is" : "lives"} ${spotsOf(byHeight)}.`;
}
