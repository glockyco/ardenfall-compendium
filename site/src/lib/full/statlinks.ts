import { getContext, onDestroy, setContext } from "svelte";
import { character } from "#lib/build.ts";
import { rulesRoute, unconfirmedPath } from "#lib/site.ts";
import type { Named, Piece } from "./links.ts";

const names = character.stats.map(({ name }) => name).toSorted((a, b) => b.length - a.length);
const hrefs = new Map(character.stats.map(({ name, address }) => [name, `/character/${address}`]));
/** Whether a label is nothing but the name of an attribute or a skill. */
export const isStat = (label: string) => hrefs.has(label);

/** A part of the page about the rules by its id. */
export const ruleUrl = (id: string): string => `${rulesRoute}#${id}`;
/** A text that leads there. */
export const ruleLink = (text: string, id: string): Piece => ({ text, href: ruleUrl(id) });
/** A name that leads there wherever a text says it. */
export const ruleNamed = (name: string, id: string): Named => ({ name, href: ruleUrl(id) });

/** The topic of the rules behind a skill, by its id, with the words that lead there. */
export const skillRules: Readonly<Record<string, readonly [topic: string, text: string]>> = {
  alchemy: ["potions", "How potions work"],
  alteration_magic: ["spells", "How spells work"],
  athletics: ["moving", "How moving works"],
  conjuring_magic: ["spells", "How spells work"],
  elemental_magic: ["spells", "How spells work"],
  heavy_armor: ["armor", "How armor works"],
  heavy_weapon: ["weapons", "Weapon kinds"],
  light_armor: ["armor", "How armor works"],
  light_weapon: ["weapons", "Weapon kinds"],
  mage_armor: ["armor", "How armor works"],
  marksman: ["bows", "How bows work"],
  psychic_magic: ["spells", "How spells work"],
  speech: ["money", "How trading works"],
  thievery: ["lockpicking", "How lockpicking works"],
};

/** Where a player reads how to open a lock. */
export const locksPath = ruleUrl("lockpicking");
/** The words for a lock that a text can hold, with the page that explains them. */
export const lockNamed = (level: string): Named[] =>
  [`lockpick (${level})`, `Locked (${level})`, `locked (${level})`, `locked door (${level})`].map(
    (name) => ({
      name,
      href: locksPath,
    }),
  );

/**
 * An attribute or a skill with the value that is asked of it, such as `Speech 5`. Inside another name, such as
 * "Potion of Enhance Strength" or "Fortify Agility", it is no skill.
 */
const mention = new RegExp(
  `(?<!\\p{L})(?<!(?:Enhance|Fortify|of) )(${names.join("|")})(?: \\d+(?![\\d%.,]*\\d|%))?(?!\\p{L}| \\p{Lu})`,
  "gu",
);

/** Makes a link of each attribute and skill that `isFirst` takes, where it stands first. A link stays as it is. */
export function withStats(pieces: readonly Piece[], isFirst: (href: string) => boolean): Piece[] {
  const seen = new Set(pieces.flatMap(({ href }) => href ?? []));
  return pieces.flatMap((piece): Piece[] => {
    const { text, href } = piece;
    if (href) return [piece];
    const parts: Piece[] = [];
    let at = 0;
    for (const { 0: found, 1: name, index } of text.matchAll(mention)) {
      const page = hrefs.get(name!)!;
      if (seen.has(page) || !isFirst(page)) continue;
      seen.add(page);
      if (index > at) parts.push({ text: text.slice(at, index) });
      parts.push({ text: found, href: page });
      at = index + found.length;
    }
    return at === 0 ? [piece] : at < text.length ? [...parts, { text: text.slice(at) }] : parts;
  });
}

/** Makes a link of the word "Unconfirmed" at the start of a text, because on a phone nobody can point at it. */
export function withDoubt(pieces: readonly Piece[], isFirst: (href: string) => boolean): Piece[] {
  const word = "Unconfirmed";
  return pieces.flatMap((piece): Piece[] =>
    piece.href || !/(?:^|\. )Unconfirmed(?:\.|$)/.test(piece.text) || !isFirst(unconfirmedPath)
      ? [piece]
      : [
          { text: piece.text.slice(0, piece.text.indexOf(word)) },
          { text: word, href: unconfirmedPath },
          { text: piece.text.slice(piece.text.indexOf(word) + word.length) },
        ].filter(({ text }) => text !== ""),
  );
}

const PART = Symbol("the links of a part");
type Taken = Map<string, object>;
/** Below this component each attribute and skill is a link only once. */
export const linkOnce = () => void setContext<Taken>(PART, new Map());

/** For a text of the part: whether it is the one that links to an address. */
export function firstInPart(): (href: string) => boolean {
  const taken = getContext<Taken | undefined>(PART);
  if (!taken) return () => true;
  const own = {};
  onDestroy(() => {
    for (const [href, by] of taken) if (by === own) taken.delete(href);
  });
  return (href) => {
    if (!taken.has(href)) taken.set(href, own);
    return taken.get(href) === own;
  };
}
