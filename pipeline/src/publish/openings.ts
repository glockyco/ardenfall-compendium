import { MOVES_AFTER } from "./cast.ts";
import { NOT_UNTIL } from "./conditions.ts";
import type { Form, Habitat, PersonDocument } from "./document.ts";
import { grouped } from "./numbers.ts";
import { atPlace, capitalized, listed, withArticle } from "./text.ts";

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
  /** The shop waits for a quest of its own, whatever else they do before. */
  readonly isShopLater: boolean;
  readonly skills: readonly string[];
  readonly quests: PersonDocument["quests"];
  readonly rides: PersonDocument["rides"];
}

/** What someone does for a player and where, or who they are when they do nothing. */
export function personOpening(
  { name, places }: Someone,
  {
    race,
    age,
  }: { readonly race: string | null; readonly gender: string | null; readonly age: string | null },
  { wares, isShopLater, skills, quests, rides }: Services,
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
  const goods = (named.length > 0 ? named : wares.map((one) => `${one} items`))
    .slice(0, 3)
    .map((one) => one.toLowerCase());
  const goals = [...new Set(rides.map(({ to }) => to.name))];
  const tasks = [...new Set(quests.map(({ quest }) => `"${quest}"`))];
  const s = count > 1 ? "" : "s";
  // "To Farwatch in Westford" would read as if the one lay in the other.
  const isDriver = goals.length > 0 && goods.length + skills.length === 0;
  const from = isDriver && where.startsWith(" in ") ? `from ${where.slice(4)} ` : "";
  // "Not until" can only name one moment, so a shop that opens later still gets its own sentence.
  const isApart = isShopLater && later !== "" && skills.length > 0;
  const does = [
    ...(goods.length > 0 && !isApart ? [`sell${s} ${listed(goods, "and")}`] : []),
    ...(skills.length > 0 ? [`train${s} ${listed(skills, "and")}`] : []),
    ...(goals.length > 0 ? [`take${s} travelers ${from}to ${listed(goals, "and")}`] : []),
    ...(tasks.length > 0
      ? [`start${s} the quest${tasks.length > 1 ? "s" : ""} ${listed(tasks, "and")}`]
      : []),
  ];
  if (count > 1) {
    const called = `${count} people${where} are called ${name}.`;
    return does.length === 0 ? called : `${called} They ${listed(does, "and")}.`;
  }
  const people = `${age === "Old" ? "old " : ""}${race ?? "person"}`;
  const [main, ...others] = does;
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
  const more = isApart ? ` ${capitalized(listed(goods, "and"))} are for sale later still.` : "";
  return `${name} ${listed([`${main}${there}`, ...others], "and")}${later && `, but not${later}`}.${more}`;
}

/** Where a creature lives and how dangerous it is. One that was placed by hand stands in one spot. */
export function creatureOpening({ name, places, forms }: Someone, isPlaced: boolean): string {
  const lives = `The ${name} ${isPlaced ? "is" : "lives"} ${spotsOf(places)}.`;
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
