// The words of the world that the game explains itself, by what they are about.
import type { WordDocument } from "../../../../pipeline/src/publish/document.ts";
import { castUrl, faceOf } from "./cast.server.ts";
import { factions, people, placeDocuments, words } from "./documents.server.ts";
import { factionUrl } from "./factionlinks.server.ts";
import type { MenuArt } from "../menu.ts";
import { linked, type Named, type Piece } from "./links.ts";
import type { LoreLink } from "./lore.ts";
import { loreOf, questions } from "./lore.server.ts";
import { slug } from "./marks.ts";
import { photosOf } from "./photos.server.ts";
import type { Photo } from "./photos.ts";
import { iconUrl } from "./pictures.ts";
import { lower } from "./words.ts";

export const wordsPath = "/words";
export const wordUrl = (name: string) => `${wordsPath}#${wordId(name)}`;
export const wordId = (name: string) => `word-${slug(name)}`;

/** A language with the colour that its words have on the page. */
interface Language {
  name: string;
  tone: string;
}
/** A line in which someone says a word, with links to the other words in it. */
interface Quote {
  text: Piece[];
  by: { name: string; href: string };
  face?: Photo;
}
interface WordView {
  id: string;
  name: string;
  /** The page of what bears the name. */
  href?: string;
  language: Language | null;
  meaning: string;
  /** A view of the place, or the emblem of the faction. */
  scene?: Photo;
  emblem?: string;
  quotes: Quote[];
  lore: LoreLink[];
}
/** A whole line of known words, for the head of the page: each with what it means. */
export interface Greeting {
  words: { text: string; meaning: string | null; href?: string }[];
  by: { name: string; href: string };
  figure?: Photo;
  /** Where a player meets them. */
  scene?: Photo;
}

/** The page of a place or a faction with this name. A place comes before the people who live there. */
export function pageNamed(name: string): string | undefined {
  const place = placeNamed(name);
  const faction = factionNamed(name);
  return place ? `/places/${place.address}` : faction && factionUrl(faction.address);
}
const placeNamed = (name: string) =>
  [...placeDocuments.values()].find((one) => one.name === name && one.addition === null);
const factionNamed = (name: string) => [...factions.values()].find((one) => one.name === name);

/** The first colour is that of the most common language. */
const TONES = ["--tone-plant", "--tone-vine", "--tone-blossom", "--tone-flower"];
const languages = new Map(
  [...Map.groupBy(words, ({ language }) => language)]
    .filter(([name]) => name !== null)
    .toSorted(([, a], [, b]) => b.length - a.length)
    .map(([name, _], at): [string | null, Language] => [name, { name: name!.replace(/ (?:Language|Dialect)$/, ""), tone: TONES[at] ?? TONES.at(-1)! }]), // prettier-ignore
);

/** Every way to write a word, also within a sentence, with its entry. */
const spellings = words.flatMap(({ name, others }): Named[] =>
  [name, ...others].flatMap((one) =>
    [...new Set([one, lower(one)])].map((written) => ({ name: written, href: wordUrl(name) })),
  ),
);
/** Makes a link of the first of each word that has no page of its own, so that a reader of any text can look it up. */
export function withWords(pieces: readonly Piece[]): Piece[] {
  const seen = new Set<string>();
  // In small letters some are plain English, such as "den".
  const names = spellings.filter(
    ({ name }) => /^\p{Lu}/u.test(name) && pageNamed(name) === undefined,
  );
  return pieces.flatMap((piece) => {
    if (piece.href || piece.secret) return [piece];
    const found = linked(
      piece.text,
      names.filter(({ href }) => !seen.has(href)),
    );
    for (const { href } of found) if (href) seen.add(href);
    return found;
  });
}
const byUrl = new Map(words.map((word) => [wordUrl(word.name), word]));

/** The first one who says it, else the first book. A line without a page of either stays out. */
function sayer({ people: said, books }: WordDocument["quotes"][number]) {
  const [person] = said.flatMap((one) => castUrl(one) ? [{ name: one.name, href: castUrl(one)!, face: faceOf(one.kind, one.address), address: one.address }] : []); // prettier-ignore
  const [book] = books;
  return person ?? (book ? { name: book.name, href: `/items/${book.address}`, face: undefined, address: null } : undefined); // prettier-ignore
}

function viewOf({ name, meanings, language, quotes }: WordDocument): WordView {
  const href = pageNamed(name);
  const place = placeNamed(name);
  const scene = place && photosOf("place", place.address).scene;
  const icon = place ? undefined : factionNamed(name)?.icon;
  return {
    id: wordId(name),
    name,
    ...(href ? { href } : {}),
    language: languages.get(language) ?? null,
    meaning: meanings.join(" "),
    ...(scene ? { scene } : {}),
    ...(icon ? { emblem: iconUrl(icon) } : {}),
    lore: loreOf(wordUrl(name)),
    quotes: quotes.flatMap((quote): Quote[] => {
      const by = sayer(quote);
      if (!by) return [];
      // Its own name stays text, also where it holds another word.
      const text = linked(quote.text, spellings).map((one) => (one.href === wordUrl(name) ? { text: one.text } : one)); // prettier-ignore
      return [{ text, by: { name: by.name, href: by.href }, ...(by.face ? { face: by.face } : {}) }]; // prettier-ignore
    }),
  };
}

/** The first line that has nothing but words of the page, so that a reader understands all of it. */
function greetingOf(): Greeting | undefined {
  for (const quote of words.flatMap(({ quotes }) => quotes)) {
    const pieces = linked(quote.text, spellings);
    const known = pieces.filter(({ href }) => href);
    const isWhole = pieces.every(({ text, href }) => href ?? !/\p{L}/u.test(text));
    const by = sayer(quote);
    if (known.length < 2 || !isWhole || !by?.address) continue;
    const scenes = (people.get(by.address)?.places ?? []).flatMap(({ place }) => photosOf("place", place.address).scene ?? []); // prettier-ignore
    return {
      words: pieces.map(({ text, href }) => ({
        text,
        meaning: href ? byUrl.get(href)!.meanings[0]! : null,
        ...(href ? { href } : {}),
      })),
      by: { name: by.name, href: by.href },
      ...(by.face ? { figure: by.face } : {}),
      ...(scenes[0] ? { scene: scenes[0] } : {}),
    };
  }
  return undefined;
}

export const greeting = greetingOf();
/** What stands for each group: a view of one of its places, or someone who says a word of it and stands for no other. */
function artsOf(groups: readonly (readonly WordView[])[]): (MenuArt | undefined)[] {
  const seen = new Set<string>();
  return groups.map((own) => {
    const scene = own.find((word) => word.scene)?.scene;
    if (scene) return { scene };
    const faces = own.flatMap(({ quotes }) => quotes.flatMap(({ face }) => face ?? []));
    const cutout = faces.find(({ src }) => !seen.has(src)) ?? faces[0];
    if (!cutout) return undefined;
    seen.add(cutout.src);
    return { cutout, sun: "person", isStanding: true };
  });
}
/** The words that a question of the lore is about, for the page that lists the questions. */
export const loreWords = () =>
  words
    .filter(({ name }) => loreOf(wordUrl(name)).length > 0)
    .map(({ name, meanings }) => ({ name, href: wordUrl(name), meaning: meanings.join(" ") }));
/** The groups in the order of the written list. Words without one stand together. */
export function glossary() {
  const groups = [...Map.groupBy(words, ({ group }) => group?.id ?? "words")].map(([id, own]) => ({
    id,
    title: own[0]!.group?.title ?? "Words",
    words: own.map(viewOf),
  }));
  const arts = artsOf(groups.map((group) => group.words));
  return {
    /** Whether another page of the site leads here. */
    isInLore: questions.size > 0,
    greeting,
    groups: groups.map((group, at) => ({ ...group, ...(arts[at] ? { art: arts[at] } : {}) })),
  };
}
export type Glossary = ReturnType<typeof glossary>;
