import type { Condition, PlaceLink, Version } from "../../../../pipeline/src/publish/document.ts";
import { castUrl } from "./cast.server.ts";
import { creatures, people } from "./documents.server.ts";
import { factionNamed } from "./factionlinks.server.ts";
import { linked, type Piece } from "./links.ts";
import { questUrl } from "./quests.server.ts";
import { confirmed, easiest, told } from "./sources.ts";
import { linksOf } from "./ways.server.ts";
import { spotName } from "./words.ts";
import { placePath } from "./placelinks.ts";

// The data says what a sentence names, so nothing here looks for names in a text. Many of them are ordinary words.

export interface Named {
  name: string;
  href: string;
}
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

/** The quests, people and factions that the text of a condition names. */
export const namedIn = ({ quests, people: who, factions }: Condition): Named[] => [
  ...quests.flatMap(questNamed),
  ...peopleNamed(who),
  ...factions.flatMap((name) => factionNamed(name) ?? []),
];

/** A condition with links to everything that it names. `text` is what stands on the page for it. */
export const conditionText = (condition: Condition, text = told(condition)): Piece[] =>
  linked(text, [...linksOf(condition.items), ...namedIn(condition)]);

/** The way to a version in a few words, as the lists say it, with links to who has it and where. */
export function wayTo({ sources: all }: Pick<Version, "sources">): Piece[] {
  const sources = confirmed(all);
  const [source] = sources;
  if (!source) return [{ text: all.length > 0 ? "Unconfirmed" : "No known source" }];
  return linked(easiest(sources), [
    ...(source.from ? to(source.from, castUrl(source.page)) : []),
    ...(source.place ? placeNamed(source.place) : []),
  ]);
}

/** Leaves each page a link only where it stands first. `seen` holds those that are links already. */
export const onlyFirst = (pieces: readonly Piece[], seen: Set<string>): Piece[] =>
  pieces.map(({ text, href }) => {
    if (href === undefined || seen.has(href)) return { text };
    seen.add(href);
    return { text, href };
  });
