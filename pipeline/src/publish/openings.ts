import { MOVES_AFTER } from "./cast.ts";
import type { Form, Habitat, PersonDocument } from "./document.ts";
import { atPlace, grouped, listed, withArticle } from "./text.ts";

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
  return `${listed(spots.slice(0, 2), "and").replace(" and ", ", ")} and ${spots.length - 2} other places`;
}

/** Who someone is and where, with the one thing that most players come for. */
export function personOpening(
  { name, places }: Someone,
  {
    race,
    gender,
    age,
  }: { readonly race: string | null; readonly gender: string | null; readonly age: string | null },
  wares: readonly string[],
  quests: PersonDocument["quests"],
): string {
  const isMoved = ({ conditions }: Habitat) =>
    conditions.some(({ text }) => text.startsWith(MOVES_AFTER));
  const first = places.filter((one) => !isMoved(one));
  const moved = places.find(isMoved);
  const he = gender === "Male" ? "He" : gender === "Female" ? "She" : null;
  const people = `${age === "Old" ? "old " : ""}${race ?? "person"}`;
  const count = first.reduce((sum, { most }) => sum + most, 0);
  const quest = quests[0]?.quest;
  const does =
    wares.length > 0
      ? ` who sells ${listed(
          wares.slice(0, 3).map((one) => one.toLowerCase()),
          "and",
        )}`
      : quest !== undefined
        ? ` who starts the quest "${quest}"`
        : "";
  const where = first.length === 0 ? "" : ` ${spotsOf(first)}`;
  if (count > 1) return `${count} people${where} are called ${name}.`;
  const is = `${name} is ${withArticle(people)}${where}`;
  if (moved === undefined) return `${is}${does}.`;
  const after = moved.conditions
    .find(({ text }) => text.startsWith(MOVES_AFTER))
    ?.text.slice(MOVES_AFTER.length)
    .replace(/ (?:in|near|high above|[a-z]+ of) .*$/, "");
  const there = `${he ?? "They"} ${he === null ? "move" : "moves"} ${moved.place.name.startsWith("Near ") ? atPlace(moved.place.name) : `to ${moved.place.name}`} after${after}`;
  const then =
    wares.length > 0
      ? `${does.replace(" who sells", he === null ? " and sell" : " and sells")} there`
      : "";
  return `${is}${wares.length > 0 ? "" : does}. ${there}${then}.`;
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
