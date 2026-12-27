import type {
  CastLink,
  Condition,
  Source,
  Version,
} from "../../../../pipeline/src/publish/document.ts";
import { isDemo } from "#lib/build.ts";
import { rulesPath } from "#lib/site.ts";
import { people } from "./documents.server.ts";
import { questUrl } from "./quests.server.ts";
import { factionNamed } from "./factionlinks.server.ts";
import { namedIn } from "./named.server.ts";
import { linksOf, wayOf } from "./ways.server.ts";
import { castUrl, countOf, faceOf, whoOf } from "./cast.server.ts";
import { spotsAt } from "./insides.server.ts";
import type { SourceRow } from "./itemsources.ts";
import { linked, type Piece } from "./links.ts";
import type { RowSpot } from "./rows.ts";
import { conditionsOf, giver, markOf, told, valueOf, worth } from "./sources.ts";
import { isPlaceName, splitPlace, spotName } from "./words.ts";
import { placePath } from "./placelinks.ts";

/** Without what the map doesn't need, because an item can have hundreds of spots. */
const plainSpot = ({ x, y, z, inside, who }: RowSpot): RowSpot => ({
  x,
  y,
  z,
  ...(inside ? { inside } : {}),
  ...(who ? { who } : {}),
});
const sentence = (text: string) => (/[.!?]$/.test(text) ? text : `${text}.`);

/** Where the page about the rules explains what a kill costs. */
const NONE: { name: string; href: string }[] = [];
const BOUNTY = isDemo ? [{ name: "bounty", href: `${rulesPath}#bounty` }] : [];

/** A sentence with links to what it names, and to the keys and items that it is about without naming them. */
function piecesOf(text: string, items: Condition["items"], named = NONE, others = NONE): Piece[] {
  const things = [...linksOf(items), ...others];
  const pieces = linked(sentence(text), [...things, ...named]);
  const unsaid = things.filter(({ href }) => !pieces.some((piece) => piece.href === href));
  return [...pieces, ...unsaid.flatMap(({ name, href }) => [{ text: " " }, { text: name, href }])];
}
/** Sentences one after the other. The link of a key can end one without a full stop. */
export const joined = (sentences: readonly Piece[][]) =>
  sentences.flatMap((pieces, at) => {
    const before = sentences[at - 1]?.at(-1);
    return before ? [{ text: /[.!?]$/.test(before.text) ? " " : ". " }, ...pieces] : pieces;
  });
/** What a player needs or risks. */
export const toldOf = (condition: Condition, isFolded: boolean) =>
  wayOf([condition]) ??
  piecesOf(
    condition.kind === "unconfirmed"
      ? `${isFolded ? "" : "Unconfirmed. "}${condition.text}`
      : told(condition),
    condition.items,
    namedIn(condition),
    condition.kind === "bounty" ? BOUNTY : NONE,
  );
/** How to read the value of a row, as a sentence. */
export function noteOf(source: Source): string | null {
  const { note } = worth(source);
  return note && sentence(note.charAt(0).toUpperCase() + note.slice(1));
}
/** What a row has to say itself, one sentence at a time. A theft has a tag. */
/** Who wears or carries it, for the texts that speak of `them`. Several on one row stay `they`. */
function takenFrom({ from, count, page, spots }: Source, text: string): string {
  if (!/^(?:Worn, so you|You) only get it (?:by killing them|from the body)/.test(text))
    return text;
  const person = page?.kind === "person" && count === 1 && spots.length <= 1 ? people.get(page.address) : undefined; // prettier-ignore
  if (!person || !from)
    return text
      .replace("Worn, so", "They wear it, so")
      .replace("killing them", "killing one of them")
      .replace("from the body", "from their bodies");
  // Several can share a name, and one of them needs an article.
  const wearer = countOf(person) > 1 ? `${/^[AEIOU]/.test(from) ? "An" : "A"} ${from}` : from;
  const [him, his, they] = person.gender === "Male" ? ["him", "his", "he doesn't"] : person.gender === "Female" ? ["her", "her", "she doesn't"] : ["them", "their", "they don't"]; // prettier-ignore
  return text
    .replace("Worn, so", `${wearer} wears it, so`)
    .replace("killing them", `killing ${him}`)
    .replace("from the body", `from ${his} body`)
    .replace("they don't", they!);
}
const sayable = (source: Source): Condition[] =>
  conditionsOf(source)
    .filter(({ kind }) => kind !== "theft")
    .flatMap(
      (condition) =>
      // The chance of a day differs from place to place, and what to do about it doesn't.
      condition.kind === "appears"
        ? condition.text.split(/(?<=\.) /).map((text) => ({ ...condition, text }))
        : // Above a list or beside a map, nobody would know who moves.
          [{ ...condition, text: takenFrom(source, condition.text).replace(/^Moves here/, `${source.from} moves here`) }], // prettier-ignore
    );
/** What all rows of a list ask for, so that it stands once above them. A single row says it itself. */
export function commonOf(sources: readonly Source[]): Condition[] {
  const [first, ...others] = sources;
  if (first === undefined || others.length === 0) return [];
  return sayable(first).filter(({ text }) =>
    others.every((other) => sayable(other).some((each) => each.text === text)),
  );
}

/** Whoever has a name stands first. A chest is only known by its place. */
export const isSomeone = ({ kind, from }: Source) =>
  from !== null && /^(?:shop|person|minko|creature|gift|reward)$/.test(kind);

/** Nobody knows the name of a stranger, but whom they belong to. */
const strangerUrl = (from: string) =>
  factionNamed(/^Stranger \((.+)\)$/.exec(from)?.[1] ?? "")?.href;
const faceUrl = (page: CastLink | null) =>
  page ? faceOf(page.kind, page.address)?.srcset.split(" ")[0] : undefined;

/** The ways into an interior, the one in a town first. */
function entrancesOf({ place }: Source): Piece[] {
  const ways = (place?.entrances ?? []).toSorted(
    (a, b) => Number(isPlaceName(b.place)) - Number(isPlaceName(a.place)),
  );
  if (ways.length === 0) return [];
  const named = ways.flatMap(({ place: name, address }, at) => [
    { text: `${at === 0 ? `The entrance${ways.length > 1 ? "s are" : " is"} ` : at === ways.length - 1 ? " and " : ", "}${splitPlace(name)[0]}` }, // prettier-ignore
    { text: spotName(name), href: placePath({ name, address }) },
  ]);
  return [...named, { text: "." }];
}

/** One source as a row. `said` holds the texts that stand above its list, and in a fold of doubts the word stands there. */
export function rowOf(
  source: Source,
  id: string,
  { said, isFolded }: { readonly said: ReadonlySet<string>; readonly isFolded: boolean },
): SourceRow {
  const { place, page, from, kind, count, chance } = source;
  const first = place && { text: place.name, href: placePath(place) };
  const ways = entrancesOf(source);
  const someone = isSomeone(source);
  const name = someone ? from! : (first?.text ?? giver(source));
  const quest = kind === "reward" && from !== null ? questUrl(from) : undefined;
  const href = quest ?? (someone ? (castUrl(page) ?? strangerUrl(from!)) : first?.href);
  const face = faceUrl(page);
  const note = noteOf(source);
  /** What the heading of the group doesn't say already. */
  // Nobody gives what lies ready for a quest, and the condition names the quest.
  const what = kind === "gift" ? (from === null ? "" : "Gift") : kind === "reward" ? "Reward" : /^(?:lying|plant)$/.test(kind) ? "" : giver(source); // prettier-ignore
  const beside = [
    ...(someone ? [[{ text: what }]].filter(() => /^(?:gift|reward)$/.test(kind)) : what && place ? [[{ text: what }]] : []), // prettier-ignore
    ...(someone && first ? [[first]] : []),
    ...(ways.length > 0 ? [ways] : []),
  ].flatMap((pieces, at) => (at > 0 ? [{ text: ". " }, ...pieces] : pieces));
  const details = joined([
    ...(note && !said.has(note) ? [[{ text: note }]] : []),
    ...sayable(source)
      .filter(({ text }) => !said.has(text))
      .map((condition) => toldOf(condition, isFolded)),
  ]);
  const { value, unit, many } = valueOf(source);
  const doubt = source.conditions.find(({ kind: about }) => about === "unconfirmed");
  return {
    id,
    name,
    ...(place && place.name !== name ? { label: place.name } : {}),
    ...(href ? { href } : {}),
    // How many people or creatures give it. Of chests, the second line says so.
    ...(many && !(what && many === `${count}`)
      ? { many }
      : someone && count > 1 && chance.kind !== "certain"
        ? { many: `${count}` }
        : {}),
    ...(value ? { value } : {}),
    ...(unit ? { unit } : {}),
    lines: [beside, details].filter(({ length }) => length > 0),
    ...(source.conditions.some(({ kind: about }) => about === "theft") ? { isTheft: true } : {}),
    kind: markOf[kind],
    ...(face ? { face } : {}),
    ...(doubt ? { unconfirmed: doubt.text } : {}),
    spots: spotsAt(source.spots.map((spot) => ({ ...spot, ...whoOf(source.page) })), place?.address ?? "").map(plainSpot), // prettier-ignore
  };
}

/** The recipes that make a version, with how a player learns them. */
export const recipesOf = ({ sources }: Pick<Version, "sources">) =>
  sources.flatMap(({ recipe, conditions }) => {
    if (!recipe) return [];
    // The recipe itself says at which skill each strength comes out.
    const others = conditions.filter(({ kind }) => kind !== "skill");
    const learned = joined(others.map((each) => piecesOf(each.text, each.items, namedIn(each))));
    return [{ facts: recipe, learned }];
  });
