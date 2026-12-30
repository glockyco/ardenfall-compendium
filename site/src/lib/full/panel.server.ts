// What the panel of a mark says. Nothing else on the map explains it, so each line is a sentence of its own.
import { sinceMoment } from "../../../../pipeline/src/publish/since.ts";
import type {
  CastLink,
  Condition,
  PersonDocument,
  PlaceLink,
  Source,
  Spot,
} from "../../../../pipeline/src/publish/document.ts";
import { chanceEachDay } from "../../../../pipeline/src/publish/daily.ts";
import { people } from "./documents.server.ts";
import {
  amountHere,
  chanceOf,
  sinceIn,
  isTaking,
  isTimed,
  money,
  range,
  valueOf,
} from "./sources.ts";
import { and, atPlace, capitalized, lower } from "./words.ts";

const pronoun = ({ gender }: Pick<PersonDocument, "gender">) =>
  gender === "Male" ? "He" : gender === "Female" ? "She" : null;

/** When something is there, if it isn't always. */
function whenHere(conditions: readonly Condition[], page: CastLink | null): string | null {
  const appears = conditions.find((one) => one.kind === "appears");
  if (appears) {
    const { hours, share, text } = appears;
    if (share !== null) {
      const person = page?.kind === "person" ? people.get(page.address) : undefined;
      const they = person && pronoun(person);
      return `${chanceEachDay(share)} If ${they ? `${lower(they)} isn't` : person ? "nobody is" : "it isn't"} there, come back the next day.`; // prettier-ignore
    }
    return hours === null ? text : `Here from ${hours}.`;
  }
  const asked = conditions.find(isTimed);
  if (!asked) return null;
  const { text, moment } = asked;
  const appearing = text.replace(/^(?:Only|Available) /, "Appears ");
  if (moment === null) return appearing;
  switch (moment.relation) {
    case "once":
      return appearing;
    case "after": {
      const who = page?.kind === "person" ? people.get(page.address) : undefined;
      const they = who && pronoun(who);
      return they ? `${they} ${lower(text)}` : text;
    }
    case "until":
      return moment.clause === null
        ? "Not here at the start of the game."
        : `Appears ${sinceMoment(moment)}.`;
    case "sale":
      return text;
  }
}

/** What someone who trades only after a move wants first, at the spot where they stand before it. */
export function beforeMove(page: CastLink | null, place: PlaceLink): string | null {
  const person = page?.kind === "person" ? people.get(page.address) : undefined;
  if (!person || person.sells.length === 0) return null;
  const isMove = (condition: Condition) => sinceIn(condition, "after") !== undefined;
  const [shop] = person.places.filter(({ conditions }) => conditions.some(isMove));
  const isHere = person.places.some((home) => home.place.name === place.name && !home.conditions.some(isMove)); // prettier-ignore
  if (!shop || !isHere) return null;
  const they = pronoun(person);
  return `Talk to ${they === "He" ? "him" : they === "She" ? "her" : "them"} first. Then ${they ? `${lower(they)} opens` : "they open"} the shop ${atPlace(shop.place.name)}.`; // prettier-ignore
}

/** The one condition that a player has to know at the spot. The pages say the rest. */
export const needs = (conditions: readonly Condition[], page: CastLink | null): string[] =>
  [conditions.find(({ kind }) => kind === "locked")?.text ?? whenHere(conditions, page)].filter(
    (line) => line !== null,
  );

/**
 * What a source gives and what a player has to do for it: at one of its spots, or at the entrance of the place, where
 * one mark stands for all of them.
 */
export function getHere(source: Source, isEntrance = false): string[] {
  const { kind, from, count, chance, conditions, page } = source;
  const { value = "" } = valueOf(source);
  const isSure = chance.kind === "certain";
  const manyOf = (amount: Source["amount"]) => (amount.to > 1 ? range(amount) : undefined);
  const all = manyOf(source.amount) ?? "it";
  const many = isEntrance ? valueOf(source).many : manyOf(amountHere(source));
  const canRob = conditions.some((one) => isTaking(one) && one.isInPockets);
  /** With luck, or for several together. */
  const by = (does: string) =>
    isSure
      ? isEntrance && count > 1
        ? `Each of the ${count} always ${does} ${all}.`
        : `Always ${does} ${all}.`
      : count > 1
        ? `There's ${chanceOf(value)} that at least one of the ${count} ${does} it.`
        : `${capitalized(does)} ${all} with ${chanceOf(value)}.`;
  const lies = (does: string) =>
    isSure
      ? many
        ? `${many} ${does.toLowerCase()} here.`
        : `${does}s here.`
      : `${does}s here with ${chanceOf(value)}.`;
  const how = {
    lying: lies("Lie"),
    plant: lies("Grow"),
    container: by("contains"),
    body: by("has"),
    creature: by("drops"),
    minko: by("drops"),
    shop: `Sells it for ${value} ${money}.`,
    person: `${isSure ? `Carries ${all}.` : by("carries")} ${canRob ? "Pickpocket or kill them to get it." : "You can take it from their body."}`,
    gift: from === null ? "You get it here." : `You get ${all} from ${from}.`,
    reward: from === null ? "You get it as a reward." : `Reward of the quest "${from}".`,
    recipe: "You make it here.",
    start: "You start with it.",
  }[kind];
  // The mark itself says that one thing lies or grows there.
  const isPlain = (kind === "lying" || kind === "plant") && isSure && many === undefined;
  return [...(isPlain ? [] : [how]), ...needs(conditions, page)];
}

/** Everyone who sleeps at home, with the spot of their bed and the place of it. */
const homes = [...people.values()].flatMap(({ name, day }) =>
  (day?.parts ?? []).flatMap(({ act, isAtHome, spot, place }) =>
    act === "sleep" && isAtHome && spot ? [{ name, spot, address: place?.address }] : [],
  ),
);
/** The game puts the bed of someone about two metres behind their door. */
const BEHIND = 5;
/** Whose home a door leads to. */
export function homeBehind(door: Spot, address: string): string | null {
  const names = homes
    .filter(
      ({ spot, address: own }) =>
        spot.map === door.map && (spot.map === "world" || own === address),
    ) // prettier-ignore
    .filter(({ spot }) => Math.hypot(spot.x - door.x, spot.z - door.z) < BEHIND)
    .map(({ name }) => name);
  if (names.length === 0) return null;
  return names.length === 1 ? `${names[0]!}'s home` : `Home of ${and(names)}`;
}
