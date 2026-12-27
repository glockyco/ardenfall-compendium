// What the panel of a mark says. Nothing else on the map explains it, so each line is a sentence of its own.
import type {
  CastLink,
  Condition,
  PersonDocument,
  PlaceFind,
  PlaceLink,
  Source,
  Spot,
} from "../../../../pipeline/src/publish/document.ts";
import { people } from "./documents.server.ts";
import { foundAt } from "./found.ts";
import { clauseOf, isTimed, money, valueOf } from "./sources.ts";
import { and, atPlace, lower } from "./words.ts";

const pronoun = ({ gender }: Pick<PersonDocument, "gender">) =>
  gender === "Male" ? "He" : gender === "Female" ? "She" : null;

/** When something is there, if it isn't always. */
export function whenHere(conditions: readonly Condition[], page: CastLink | null): string | null {
  const find = (kind: Condition["kind"]) => conditions.find((each) => each.kind === kind);
  const appears = find("appears");
  if (appears)
    return appears.text
      .replace(
        /^(\S+) chance each day\. .*$/,
        "Here on $1 of days. Otherwise leave and come back a day later.",
      )
      .replace(/^Available /, "Here ");
  const asked = conditions.find(isTimed);
  if (!asked) return null;
  const { text, moment } = asked;
  if (moment === null) return `Only here ${lower(text)}`;
  switch (moment.relation) {
    case "once":
      return `Only here ${lower(text)}`;
    case "after": {
      const who = page?.kind === "person" ? people.get(page.address) : undefined;
      const they = who && pronoun(who);
      return they ? `${they} ${lower(text)}` : text;
    }
    case "until":
      return moment.clause === null
        ? "Not here at the start of the game."
        : `Not here until ${moment.clause}.`;
    case "sale":
      return text;
  }
}

/** What someone who trades only after a move wants first, at the spot where they stand before it. */
export function beforeMove(page: CastLink | null, place: PlaceLink): string | null {
  const person = page?.kind === "person" ? people.get(page.address) : undefined;
  if (!person || person.sells.length === 0) return null;
  const isMove = (condition: Condition) => clauseOf(condition, "after") !== undefined;
  const [shop] = person.places.filter(({ conditions }) => conditions.some(isMove));
  const isHere = person.places.some((home) => home.place.name === place.name && !home.conditions.some(isMove)); // prettier-ignore
  if (!shop || !isHere) return null;
  const they = pronoun(person);
  return `Talk to ${they === "He" ? "him" : they === "She" ? "her" : "them"} first. Then ${they ? `${lower(they)} opens` : "they open"} the shop ${atPlace(shop.place.name)}.`; // prettier-ignore
}

/** The one condition that a player has to know at the spot. The pages say the rest. */
export const needs = (conditions: readonly Condition[], page: CastLink | null = null): string[] =>
  [conditions.find(({ kind }) => kind === "locked")?.text ?? whenHere(conditions, page)].filter(
    (line) => line !== null,
  );

/** What only repeats the mark. */
const isPlain = (line: string) => /^(?:Lies|Grows) here\.$/.test(line);
/** How a player gets something, unless it simply lies or grows here. */
export const foundHere = (find: PlaceFind): string[] =>
  [howHere(find)].filter((line) => !isPlain(line));
function howHere(find: PlaceFind): string {
  const text = foundAt(find)
    .replace(/\bthere\b/, "here")
    .replace(/, (\S+(?: \d+%)?) chance$/, " with a chance of $1");
  if (/^(?:container|body)$/.test(find.kind))
    return `${/^\d/.test(text) ? text.replace(/^(\d+(?: to \d+)?) /, "$1 lie ") : `Lies ${lower(text)}`}.`;
  return `${text
    .replace(/^Carried by (.+?)(?= with a chance|$)/, "$1 carries it")
    .replace(/^Dropped by (.+?)(?= with a chance|$)/, "$1 drops it")
    .replace(/^(Pickpocket or kill .+)$/, "$1 to get it")}.`;
}

/** What a source gives and what a player has to do for it. */
export function getHere(source: Source): string[] {
  const { kind, from, count, chance, conditions, page } = source;
  const { many, value } = valueOf(source);
  const isSure = chance.kind === "certain";
  const { from: least, to: most } = source.amount;
  const all = isSure ? (many ?? "it") : most > 1 ? (least === most ? `${most}` : `${least} to ${most}`) : "it"; // prettier-ignore
  const canRob = conditions.some(({ short }) => short === "Pickpocket or kill");
  /** With luck, or for several together. */
  const by = (does: string) =>
    isSure
      ? `Always ${does} ${all}.`
      : count > 1
        ? `There's a ${value} chance that at least one of the ${count} ${does} it.`
        : `${does.charAt(0).toUpperCase()}${does.slice(1)} ${all} with a ${value} chance.`;
  const lies = (does: string) =>
    isSure
      ? many
        ? `${many} ${does.toLowerCase()} here.`
        : `${does}s here.`
      : `${does}s here with a ${value} chance.`;
  const how = {
    lying: lies("Lie"),
    plant: lies("Grow"),
    container: by("holds"),
    body: by("has"),
    creature: by("drops"),
    minko: by("drops"),
    shop: `Sells it for ${value} ${money}.`,
    person: `${by("carries").replace("Always carries", "Carries")} ${canRob ? "Pickpocket or kill them to get it." : "You can take it from their body."}`,
    gift: from === null ? "You get it here." : `You get ${all} from ${from}.`,
    reward: from === null ? "You get it as a reward." : `Reward of the quest "${from}".`,
    recipe: "You make it here.",
    start: "You start with it.",
  }[kind];
  return [how, ...needs(conditions, page)].filter((line) => !isPlain(line));
}

/** An hour as a player reads it. */
export const clock = (hour: number) => (hour % 24 === 0 ? "midnight" : `${hour}:00`);

/** When a merchant stands behind the goods. Nothing when that is all day, or when nobody knows. */
export function openAt(page: CastLink | null): string[] {
  const parts = page?.kind === "person" ? (people.get(page.address)?.day?.parts ?? []) : [];
  const open = parts.filter(({ doing }) => doing === "Keeps the shop");
  if (open.length === 0 || open.reduce((sum, { from, to }) => sum + to - from, 0) >= 24) return [];
  return [`Open from ${and(open.map(({ from, to }) => `${clock(from)} to ${clock(to)}`))}.`];
}

/** Everyone who sleeps at home, with the spot of their bed and the place of it. */
const homes = [...people.values()].flatMap(({ name, day }) =>
  (day?.parts ?? []).flatMap(({ doing, spot, place }) =>
    doing === "Sleeps at home" && spot ? [{ name, spot, address: place?.address }] : [],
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
