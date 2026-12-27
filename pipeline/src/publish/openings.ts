import type {
  Condition,
  Form,
  Habitat,
  Moment,
  MomentCondition,
  PersonDocument,
  PersonService,
} from "./document.ts";
import { goodsOf } from "./goods.ts";
import { grouped } from "./numbers.ts";
import { atPlace, isFloating } from "./at-place.ts";
import { capitalized, listed, uncapitalized, withArticle } from "./text.ts";
import { pronounsOf } from "./pronouns.ts";
import { isRole } from "./roles.ts";

interface Someone {
  readonly name: string;
  readonly places: readonly Habitat[];
  readonly forms: readonly Form[];
}

const MANY = 3;

/**
 * Less health than any weapon takes with one hit. The field once held a multiplier of about 1 for each kind, and
 * `CharacterStatsController` now reads it as health. The full game still brings in some characters with the old
 * number, and those have no more health than that.
 */
const FRAIL = 10;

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

/** What has to have happened before the conditions of a spot hold. */
const clauseIn = (
  conditions: readonly Condition[],
  relation: Moment["relation"],
): string | undefined =>
  conditions.flatMap((one) =>
    (one.kind === "later" || one.kind === "quest") && one.moment?.relation === relation
      ? (one.moment.clause ?? [])
      : [],
  )[0];

/** `One lives with Ann and the other with Ben.` */
function homesOf(housemates: readonly (readonly string[])[], count: number): string {
  const isAll = housemates.length === count;
  const homes = housemates.map((names, at) => {
    const whose = at === 0 ? "one lives" : isAll && at === count - 1 ? "the other" : "one";
    return `${whose} with ${listed(names, "and")}`;
  });
  return `${capitalized(listed(homes, "and"))}.`;
}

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
): string {
  const isMoved = ({ conditions }: Habitat) => clauseIn(conditions, "after") !== undefined;
  // Someone whom a quest brings to another spot is still one person.
  const isLater = ({ conditions }: Habitat) => conditions.some(({ kind }) => kind === "later");
  const atStart = places.filter((one) => !isLater(one));
  const first = atStart.length > 0 ? atStart : places.filter((one) => !isMoved(one)).slice(0, 1);
  const moved = places.find(isMoved);
  // Someone whom only a quest brings to the first spot does nothing for a new character.
  const bringing = atStart.length > 0 ? undefined : clauseIn(first[0]?.conditions ?? [], "until");
  const later = bringing === undefined ? "" : ` until ${bringing}`;
  const where = first.length === 0 ? "" : ` ${spotsOf(first)}`;
  const count = first.reduce((sum, { most }) => sum + most, 0);

  const goods = goodsOf(wares);
  const goals = [...new Set(rides.map(({ to }) => to.name))];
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
    (limit.moment?.relation !== "until" || limit.moment.clause !== bringing);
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
  const only = isLimited ? `, but only ${uncapitalized(limit.text)}` : "";
  if (count > 1) {
    const all = [...does, ...(isLimited ? [sale] : [])];
    const spots = [...new Set(quests.map((one) => atPlace(one.where)))];
    return [
      isRole(name)
        ? `The ${count === 2 ? "two" : count} people${where} who are called ${name} have no name of their own.`
        : `There are ${count === 2 ? "two" : count} people called ${name}${where}.`,
      ...(housemates.length > 0 && housemates.length <= MANY ? [homesOf(housemates, count)] : []),
      ...(all.length > 0 ? [`They ${listed(all, "and")}${trust}${only || "."}`] : []),
      // A name that many share says nothing about which of them has the quest.
      ...(tasks.length > 0
        ? [`One of them, ${listed(spots, "or")}, starts${starting.slice("start".length)}.`]
        : []),
    ].join(" ");
  }
  const people = `${age === "Old" ? "old " : ""}${race ?? "person"}`;
  const known = isRole(name) ? `The ${name}` : name;
  const [main, ...others] = does;
  if (main === undefined && isLimited) return `${known} ${sale}${where}${only}`;
  if (main === undefined)
    return `${known} is ${withArticle(people)}${where}.${later && ` They aren't there${later}.`}`;
  const after = clauseIn(moved?.conditions ?? [], "after");
  // Whoever moves to a shop trades only there.
  const there =
    moved !== undefined && goods !== ""
      ? ` ${atPlace(moved.place.name)} after ${after}`
      : from === ""
        ? where
        : "";
  const They = capitalized(they);
  const shop = isLimited ? ` ${They} also ${isPlural ? "sell" : "sells"} ${goods}${only}` : "";
  return `${known} ${listed([`${main}${there}`, ...others], "and")}${trust}${later && `, but not${later}`}.${shop}`;
}

/** Where a creature lives and how dangerous it is. One that was placed by hand stands in one spot. */
export function creatureOpening({ name, places, forms }: Someone, isPlaced: boolean): string {
  // Whoever looks for one tries the ground first.
  const byHeight = places.toSorted(
    (a, b) => Number(isFloating(a.place.name)) - Number(isFloating(b.place.name)),
  );
  const lives = `The ${name} ${isPlaced ? "is" : "lives"} ${spotsOf(byHeight)}.`;
  if (forms.length === 0) return lives;
  const range = (numbers: readonly number[]): string => {
    const [least, most] = [Math.min(...numbers), Math.max(...numbers)];
    return least === most ? grouped(most) : `${grouped(least)} to ${grouped(most)}`;
  };
  const attacks = forms.flatMap((form) => form.attacks);
  const hardest = Math.max(0, ...attacks.map(({ damage }) => damage ?? 0));
  const hits = hardest === 0 ? "" : ` does up to ${Math.round(hardest)} damage`;
  const level = `${lives} It is level ${range(forms.map((form) => form.level))}`;
  const sturdy = forms.filter(({ health }) => health >= FRAIL);
  if (sturdy.length === 0)
    return `${level} and dies to one hit with any weapon.${hits === "" ? "" : ` Its hardest hit${hits}.`}`;
  const some =
    sturdy.length === forms.length ? "" : " Some have next to no health and die to one hit.";
  return `${level} with ${range(sturdy.map(({ health }) => health))} health${hits === "" ? "" : `, and one hit${hits}`}.${some}`;
}
