import { MOVES_AFTER } from "./cast.ts";
import { NOT_UNTIL } from "./conditions.ts";
import type { Form, Habitat, PersonDocument, PersonService } from "./document.ts";
import { grouped } from "./numbers.ts";
import { atPlace, isHighAbove, listed, withArticle } from "./text.ts";

interface Someone {
  readonly name: string;
  readonly places: readonly Habitat[];
  readonly forms: readonly Form[];
}

const MANY = 3;
/** The shelf of everything that has no name of its own, as `WARES` in `places.ts` calls it. */
const OTHERS = "Miscellaneous";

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
  return `${listed(spots.slice(0, 2), "and").replace(" and ", ", ")} and ${spots.length - 2} other places`;
}

/** What someone does for a player. */
export interface Services {
  /** The kinds of things that they sell, the largest choice first. */
  readonly wares: readonly string[];
  /** What has to happen before they sell anything, such as `During the quest "Light the Lamp".` */
  readonly limit: string | null;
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
const SOME = 3;

/** What someone does for a player and where, or who they are when they do nothing. */
export function personOpening(
  { name, places }: Someone,
  {
    race,
    gender,
    age,
  }: { readonly race: string | null; readonly gender: string | null; readonly age: string | null },
  { wares, limit, skills, services, quests, rides }: Services,
): string {
  const isMoved = ({ conditions }: Habitat) =>
    conditions.some(({ text }) => text.startsWith(MOVES_AFTER));
  // Someone whom a quest brings to another spot is still one person.
  const isLater = ({ conditions }: Habitat) => conditions.some(({ kind }) => kind === "later");
  const atStart = places.filter((one) => !isLater(one));
  const first = atStart.length > 0 ? atStart : places.filter((one) => !isMoved(one)).slice(0, 1);
  const moved = places.find(isMoved);
  // Someone whom only a quest brings to the first spot does nothing for a new character.
  const bringing =
    atStart.length > 0
      ? undefined
      : first[0]?.conditions.find(({ text }) => text.startsWith(NOT_UNTIL))?.text;
  const later =
    bringing === undefined ? "" : ` until ${bringing.slice(NOT_UNTIL.length).replace(/\.$/, "")}`;
  const where = first.length === 0 ? "" : ` ${spotsOf(first)}`;
  const count = first.reduce((sum, { most }) => sum + most, 0);

  // "Miscellaneous" tells nobody what to come for.
  const named = wares.filter((one) => one !== OTHERS);
  const shown = (named.length > 0 ? named : wares.map((one) => `${one} items`)).map((one) =>
    one.toLowerCase(),
  );
  const goods = shown.length > SOME ? [...shown.slice(0, SOME), "more"] : shown;
  const goals = [...new Set(rides.map(({ to }) => to.name))];
  const tasks = [...new Set(quests.map(({ quest }) => `"${quest}"`))];
  const s = count > 1 ? "" : "s";
  // "To Farwatch in Westford" would read as if the one lay in the other.
  const isDriver = goals.length > 0 && goods.length + skills.length === 0;
  const from = isDriver && where.startsWith(" in ") ? `from ${where.slice(4)} ` : "";
  const sale = goods.length > 0 ? `sell${s} ${listed(goods, "and")}` : null;
  /** The shop opens later than its merchant comes, so the sentence about them can't promise it. */
  const isLimited = sale !== null && limit !== null && limit !== bringing && !limit.startsWith(MOVES_AFTER); // prettier-ignore
  const starting = `start${s} the quest${tasks.length > 1 ? "s" : ""} ${listed(tasks, "and")}`;
  const who = count > 1 ? "they trust" : gender === "Male" ? "he trusts" : gender === "Female" ? "she trusts" : "they trust"; // prettier-ignore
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
  const only = isLimited ? `, but only ${limit.charAt(0).toLowerCase()}${limit.slice(1)}` : "";
  if (count > 1) {
    const all = [...does, ...(isLimited ? [sale] : [])];
    const spots = [...new Set(quests.map((one) => atPlace(one.where)))];
    return [
      `${count} people${where} are called ${name}.`,
      ...(all.length > 0 ? [`They ${listed(all, "and")}${trust}${only || "."}`] : []),
      // A name that many share says nothing about which of them has the quest.
      ...(tasks.length > 0
        ? [`One of them, ${listed(spots, "or")}, starts${starting.slice("start".length)}.`]
        : []),
    ].join(" ");
  }
  const people = `${age === "Old" ? "old " : ""}${race ?? "person"}`;
  const [main, ...others] = does;
  if (main === undefined && isLimited) return `${name} ${sale}${where}${only}`;
  if (main === undefined)
    return `${name} is ${withArticle(people)}${where}.${later && ` They aren't there${later}.`}`;
  const after = moved?.conditions
    .find(({ text }) => text.startsWith(MOVES_AFTER))
    ?.text.slice(MOVES_AFTER.length)
    .replace(/\.$/, "");
  // Whoever moves to a shop trades only there.
  const there =
    moved !== undefined && goods.length > 0
      ? ` ${atPlace(moved.place.name)} after${after}`
      : from === ""
        ? where
        : "";
  const They = gender === "Male" ? "He also sells" : gender === "Female" ? "She also sells" : "They also sell"; // prettier-ignore
  const shop = isLimited ? ` ${They} ${listed(goods, "and")}${only}` : "";
  return `${name} ${listed([`${main}${there}`, ...others], "and")}${trust}${later && `, but not${later}`}.${shop}`;
}

/** Where a creature lives and how dangerous it is. One that was placed by hand stands in one spot. */
export function creatureOpening({ name, places, forms }: Someone, isPlaced: boolean): string {
  // Whoever looks for one tries the ground first.
  const byHeight = places.toSorted(
    (a, b) => Number(isHighAbove(a.place.name)) - Number(isHighAbove(b.place.name)),
  );
  const lives = `The ${name} ${isPlaced ? "is" : "lives"} ${spotsOf(byHeight)}.`;
  if (forms.length === 0) return lives;
  const range = (numbers: readonly number[]): string => {
    const [least, most] = [Math.min(...numbers), Math.max(...numbers)];
    return least === most ? grouped(most) : `${grouped(least)} to ${grouped(most)}`;
  };
  const attacks = forms.flatMap((form) => form.attacks);
  const hardest = Math.max(
    0,
    ...attacks.map(({ damage, headDamage }) => headDamage ?? damage ?? 0),
  );
  const hits = hardest === 0 ? "" : ` does up to ${Math.round(hardest)} damage`;
  const level = `${lives} It is level ${range(forms.map((form) => form.level))}`;
  const sturdy = forms.filter(({ health }) => health >= FRAIL);
  if (sturdy.length === 0)
    return `${level} and dies to one hit with any weapon.${hits === "" ? "" : ` Its hardest hit${hits}.`}`;
  const some =
    sturdy.length === forms.length ? "" : " Some have next to no health and die to one hit.";
  return `${level} with ${range(sturdy.map(({ health }) => health))} health${hits === "" ? "" : `, and one hit${hits}`}.${some}`;
}
