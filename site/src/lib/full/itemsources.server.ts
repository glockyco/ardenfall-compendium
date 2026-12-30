import { chanceEachDay, tryAgain } from "../../../../pipeline/src/publish/daily.ts";
import { factionOfStranger } from "../../../../pipeline/src/publish/nameless.ts";
import type {
  CastLink,
  Condition,
  Source,
  Version,
} from "../../../../pipeline/src/publish/document.ts";
import { ruleNamed } from "./statlinks.ts";
import { questUrl } from "./documents.server.ts";
import { factionNamed } from "./factionlinks.server.ts";
import { namedIn, secretsOf } from "./named.server.ts";
import { isFlight, linksOf, toFly, wayOf } from "./ways.server.ts";
import { insideOf } from "./houses.server.ts";
import { castUrl, faceOf, whoOf } from "./cast.server.ts";
import { spotsAt } from "./insides.server.ts";
import type { SourceRow } from "./itemsources.ts";
import { valueBehind } from "./values.server.ts";
import { joined, linked, type Piece } from "./links.ts";
import type { RowSpot } from "./rows.ts";
import {
  sinceIn,
  conditionsOf,
  isSame,
  giver,
  eachValueOf,
  isSomeone,
  isTaking,
  markOf,
  odds,
  told,
  togetherOf,
  worth,
} from "./sources.ts";
import { capitalized, isPlaceName, splitPlace, spotName } from "./words.ts";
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

const NONE: { name: string; href: string }[] = [];
/** Where the page about the rules explains what a kill costs. */
const BOUNTY = [ruleNamed("bounty", "bounty")];

/** A sentence with links to what it names, and to the keys and items that it is about without naming them. */
function piecesOf(
  text: string,
  items: Condition["items"],
  named: { name: string; href: string }[],
  others = NONE,
): Piece[] {
  const things = [...linksOf(items), ...others];
  const pieces = linked(sentence(text), [...things, ...named]);
  const unsaid = things.filter(({ href }) => !pieces.some((piece) => piece.href === href));
  return [...pieces, ...unsaid.flatMap(({ name, href }) => [{ text: " " }, { text: name, href }])];
}
/** What a player needs or risks. The page says once how to fly to the islands. */
export const toldOf = (condition: Condition, isFolded: boolean) =>
  (isFlight(condition) ? toFly : wayOf([condition])) ?? [
    ...piecesOf(
      condition.kind === "unconfirmed"
        ? `${isFolded ? "" : "Unconfirmed. "}${condition.text}`
        : told(condition),
      condition.items,
      namedIn(condition),
      condition.kind === "bounty" ? BOUNTY : NONE,
    ),
    ...secretsOf(condition),
  ];
/** The same way below another one of the same person. */
export const alsoOf = (condition: Condition): Condition =>
  isTaking(condition) ? { ...condition, text: condition.also } : condition;
/** How to read the value of a row, as a sentence. */
export function noteOf(source: Source): string | null {
  const { note } = worth(source);
  return note && sentence(capitalized(note));
}
/** What a row has to say itself, one sentence at a time. A theft has a tag. */
const sayable = (source: Source): Condition[] =>
  conditionsOf(source)
    .filter(({ kind }) => kind !== "theft")
    .flatMap((condition) => sentencesOf(condition, source).map((text) => ({ ...condition, text })));
function sentencesOf(condition: Condition, source: Source): string[] {
  // The chance of a day differs from place to place, and what to do about it doesn't.
  if (condition.kind === "appears" && condition.share !== null)
    return [chanceEachDay(condition.share), tryAgain(source.kind === "creature")];
  // A row that names the house needs no words for its locked door.
  if (condition.kind === "locked" && condition.of === "door" && condition.opens && insideOf(source))
    return [condition.opens];
  const move = sinceIn(condition, "after");
  // Above a list or beside a map, nobody would know who moves.
  return [move === undefined ? condition.text : `${source.from} moves here ${move}.`];
}
/** What all rows of a list ask for, so that it stands once above them. A single row says it itself. */
export function commonOf(sources: readonly Source[]): Condition[] {
  const [first, ...others] = sources;
  if (first === undefined || others.length === 0) return [];
  // Above a list, nobody would know where to fly.
  return sayable(first).filter(
    (condition) =>
      !isFlight(condition) &&
      others.every((other) => sayable(other).some((each) => isSame(each, condition))),
  );
}

/** Nobody knows the name of a stranger, but whom they belong to. */
const strangerUrl = (from: string) => factionNamed(factionOfStranger(from) ?? "")?.href;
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
  const thing = kind === "gift" ? (from === null ? "" : "Gift") : kind === "reward" ? "Reward" : someone || /^(?:lying|plant)$/.test(kind) ? "" : giver(source); // prettier-ignore
  const house = someone ? null : insideOf(source);
  /** Someone gives it to a player at a place, which makes one sentence. */
  const isGiven = thing === "Gift" && someone && !house && first !== undefined && place !== null;
  const what = house ? capitalized(`${thing} ${house}`.trim()) : isGiven ? "" : thing;
  const own = sayable(source).filter(({ text }) => !said.has(text));
  const linesFor = (conditions: readonly Condition[]) => {
    const line = joined([
      ...(note && !said.has(note) ? [[{ text: note }]] : []),
      ...conditions.map((condition) => toldOf(condition, isFolded)),
    ]);
    return line.length > 0 ? [line] : [];
  };
  const { value, unit, many } = eachValueOf(source);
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
    ...valueBehind(source),
    ...(unit ? { unit } : {}),
    // A row that is named after what holds it doesn't repeat it.
    ...(what && (someone || place) ? { what } : {}),
    ...(someone && first
      ? {
          at: isGiven
            ? [
                { text: `Gives it to you ${splitPlace(place.name)[0]}` },
                { ...first, text: spotName(first.text) },
              ]
            : [first],
        }
      : {}),
    // Two guards who come and go together bring no better chance than one of them.
    ...(count > 1 &&
    chance.kind === "chance" &&
    kind !== "shop" &&
    odds(chance.any) !== odds(chance.each.to)
      ? { together: togetherOf(chance.any) }
      : {}),
    ways,
    lines: linesFor(own),
    ...(thing === "Gift" || own.some(isTaking)
      ? { also: { ...(what ? { what } : {}), lines: linesFor(own.map(alsoOf)) } }
      : {}), // prettier-ignore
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
