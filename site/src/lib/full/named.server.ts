import { gameVersion } from "#lib/build.ts";
import type {
  Condition,
  ItemDocument,
  PlaceLink,
  Version,
} from "../../../../pipeline/src/publish/document.ts";
import { castUrl } from "./cast.server.ts";
import { creatures, people, placeDocuments, questUrl, obtainable } from "./documents.server.ts";
import { factionNamed } from "./factionlinks.server.ts";
import { behind, linked, type Named, type Piece } from "./links.ts";
import { lockNamed } from "./statlinks.ts";
import { easiest, easiestLabel, easiestVersion, secretIn, type Source, told } from "./sources.ts";
import { linksOf } from "./ways.server.ts";
import { capitalized, spotName } from "./words.ts";
import { placePath } from "./placelinks.ts";

// The data says what a sentence names, so nothing here looks for names in a text. Many of them are ordinary words.

const to = (name: string, href: string | undefined): Named[] => (href ? [{ name, href }] : []);

/** Whoever has a page, by the name. A person comes before a creature, as in the pipeline. */
const someone = new Map(
  [...creatures.values(), ...people.values()].flatMap(({ kind, name, address }) =>
    to(name, castUrl({ kind, name, address })).map(({ href }) => [name, href] as const),
  ),
);
export const peopleNamed = (names: readonly string[]): Named[] =>
  names.flatMap((name) => to(name, someone.get(name)));
export const questNamed = (name: string): Named[] => to(name, questUrl(name));
/** The name of a spot, at the start of a sentence and within one. */
export const placeNamed = ({ name, address }: Pick<PlaceLink, "name" | "address">): Named[] =>
  [...new Set([name, spotName(name)])].map((each) => ({
    name: each,
    href: placePath({ name, address }),
  }));

/** The places whose name no other one has, so that a text can link them. */
export const onlyPlaces: readonly Named[] = [...Map.groupBy(placeDocuments.values(), ({ name }) => name).values()].flatMap((same) => (same.length === 1 ? [{ name: same[0]!.name, href: placePath(same[0]!) }] : [])); // prettier-ignore

/** Stands once where the damage of bows stands beside that of other weapons. */
const shot = obtainable.items.flatMap(({ versions }) => versions.flatMap(({ facts }) => facts.shot ?? []))[0]; // prettier-ignore
export const bowNote: Piece[] | null = shot ? [{ text: "Bow damage includes a " }, { text: shot.arrow.name, href: `/items/${shot.arrow.address}` }, { text: "." }] : null; // prettier-ignore

/** The quests, people, factions and locks that the text of a condition names. */
export const namedIn = (condition: Condition): Named[] => [
  ...condition.quests.flatMap(questNamed),
  ...peopleNamed(condition.people),
  ...condition.factions.flatMap((name) => factionNamed(name) ?? []),
  ...(condition.kind === "locked" && condition.level !== null ? lockNamed(condition.level) : []),
];

/** The choice or the step that a condition keeps to itself, for the end of its text. */
export function secretsOf(condition: Condition, title = "Show which one"): Piece[] {
  const secret = secretIn(condition);
  if (secret === null) return [];
  return [behind(title, linked(`${capitalized(secret)}.`, namedIn(condition)))];
}
/** A condition with links to everything that it names. `text` is what stands on the page for it. */
export const conditionText = (condition: Condition, text = told(condition)): Piece[] => [
  ...linked(text, [...linksOf(condition.items), ...namedIn(condition)]),
  ...secretsOf(condition),
];

/**
 * The first of some sources in a few words, as `easiest` says it, with links to who has it and where. `isBrief` is for
 * a row of a long list.
 */
export function wayBy(
  sources: readonly Source[],
  version: string | null = null,
  isBrief = false,
): Piece[] {
  const text = easiest(sources, version, false, isBrief);
  const [source] = sources;
  if (!source) return [{ text }];
  return linked(text, [
    ...(source.from ? (source.kind === "reward" ? questNamed(source.from) : to(source.from, castUrl(source.page))) : []), // prettier-ignore
    ...(source.place ? placeNamed(source.place) : []),
    ...source.conditions.flatMap((one) =>
      one.kind === "locked"
        ? namedIn(one)
        : one.kind === "way"
          ? linksOf(one.items)
          : one.quests.flatMap(questNamed),
    ),
  ]);
}
/** The way to a version. Empty for one that nobody can get, because its page says that first. */
export const wayTo = ({ sources }: Pick<Version, "sources">): Piece[] =>
  sources.length === 0 ? [] : wayBy(sources);
/** The first thing on the page of something that only the files of the game have. `why` is a sentence that helps. */
export const unobtainable = (what: string, why: string | null = null): string =>
  `You can't get ${what} in version ${gameVersion}.${why === null ? "" : ` ${why}`}`;
/** How many more only the files have, beside those that a player can get. `one` and `many` are what they are called. */
export const onlyInFiles = (count: number, one: string, many: string): string | null =>
  count === 0
    ? null
    : `The game's files have ${count === 1 ? `one more ${one}` : `${count} more ${many}`} that you can't get.`;
/** The easiest way to an item, as `easiestOf` says it. Null when nobody can get it. */
export function wayToItem(item: ItemDocument): Piece[] | null {
  const version = easiestVersion(item);
  return version ? wayBy(version.sources, easiestLabel(item, version)) : null;
}

/** Leaves each page a link only where it stands first. `seen` holds those that are links already. */
export const onlyFirst = (pieces: readonly Piece[], seen: Set<string>): Piece[] =>
  pieces.map((piece) => {
    const { text, href } = piece;
    if (piece.secret) return piece;
    if (href === undefined || seen.has(href)) return { text };
    seen.add(href);
    return { text, href };
  });
