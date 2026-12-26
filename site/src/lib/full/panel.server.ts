// What the panel of a mark says. Nothing else on the map explains it, so each line is a sentence of its own.
import type {
  CastLink,
  Condition,
  PersonDocument,
  PlaceFind,
  Source,
} from "../../../../pipeline/src/publish/document.ts";
import { people } from "./documents.server.ts";
import { foundAt } from "./found.ts";
import { money, valueOf } from "./sources.ts";
import { lower } from "./words.ts";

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
  const asked = conditions.find(({ kind }) => kind === "quest" || kind === "later");
  if (!asked) return null;
  const { text } = asked;
  if (/^(?:During|Once) /.test(text)) return `Only here ${lower(text)}`;
  if (text.startsWith("Moves here ")) {
    const who = page?.kind === "person" ? people.get(page.address) : undefined;
    const they = who && pronoun(who);
    return they ? `${they} ${lower(text)}` : text;
  }
  return text.replace(/^Not there /, "Not here ");
}

/** The one condition that a player has to know at the spot. The pages say the rest. */
export const needs = (conditions: readonly Condition[], page: CastLink | null = null): string[] =>
  [conditions.find(({ kind }) => kind === "locked")?.text ?? whenHere(conditions, page)].filter(
    (line) => line !== null,
  );

/** How a player gets something that lies or grows here, or that someone here has. */
export function foundHere(find: PlaceFind): string {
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
  const has = (about: Condition["kind"]) => conditions.some((each) => each.kind === about);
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
    person: `${by("carries").replace("Always carries", "Carries")} ${canRob ? "Pickpocket or kill them to get it." : "You only get it by killing them."}`,
    gift: from === null ? "You get it here." : `You get ${all} from ${from}.`,
    reward: from === null ? "You get it as a reward." : `Reward of the quest "${from}".`,
    recipe: "You make it here.",
    start: "You start with it.",
  }[kind];
  return [how, ...(has("theft") ? ["Taking it is theft."] : []), ...needs(conditions, page)];
}
