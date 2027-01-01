import { unobtainable } from "./named.server.ts";
import type {
  LoreAnswersDocument,
  LoreQuestionDocument,
  LoreSaidDocument,
  LoreText,
  LoreVoiceDocument,
} from "../../../../pipeline/src/publish/document.ts";
import { plain } from "../../../../pipeline/src/guides/facts.ts";
import type { CardItem } from "./cards.ts";
import { faceOf, lookOf, pictureOf } from "./cast.server.ts";
import { items, lore, questUrl } from "./documents.server.ts";
import { type Named, type Piece, typeset } from "./links.ts";
import type {
  LoreAnswersView,
  LoreLink,
  LoreStoryView,
  LoreSubjectView,
  LoreView,
  LoreVoiceView,
} from "./lore.ts";
import { slug } from "./marks.ts";
import { namedPhoto, photosOf } from "./photos.server.ts";
import type { Photo } from "./photos.ts";
import { paragraphsOf } from "./reading.ts";
import { askId } from "./talk.ts";

export const lorePath = "/lore";
export const loreUrl = (address: string) => `${lorePath}/${address}`;
/** The questions by their address. Empty for a game whose documents hold none. */
export const questions = new Map(lore.questions.map((one) => [one.address, one]));
const questionAt = (address: string): LoreQuestionDocument => {
  const question = questions.get(address);
  if (!question) throw new Error(`there is no question ${address}`);
  return question;
};

const KINDS = { places: "place", people: "person", factions: "faction", creatures: "creature", gallery: "gallery" } as Record<string, "place" | "person" | "faction" | "creature" | "gallery">; // prettier-ignore
/** The scene of a place, a person, a faction or a creature, a picture of the gallery, or a view of its own such as `places/westford/fog`. */
export function pictureFor({ picture }: Pick<LoreQuestionDocument, "picture">): Photo {
  const [kind, address = "", own] = picture.split("/");
  const scene = own ? namedPhoto(picture) : photosOf(KINDS[kind!]!, address).scene; // prettier-ignore
  if (!scene) throw new Error(`there is no picture ${picture}`);
  return scene;
}

export function piecesOf({ text, links }: LoreText): Piece[] {
  const pieces: Piece[] = [];
  let rest = text;
  for (const link of links) {
    const at = rest.indexOf(link.text);
    pieces.push({ text: rest.slice(0, at) }, link);
    rest = rest.slice(at + link.text.length);
  }
  return [...pieces, { text: rest }].filter((piece) => piece.text !== "");
}
/** A quotation, with what someone does while they speak and our own words apart from what they say. */
const quoteOf = (quote: string): LoreVoiceView["quote"] =>
  quote
    .split(/(\*[^*]+\*|\[[^\].]+\])/)
    .filter((part) => part !== "")
    .map((part) => {
      if (/^\*.+\*$/.test(part)) return { text: part.slice(1, -1), kind: "act" };
      return { text: part, kind: /^\[[^\].]+\]$/.test(part) ? "ours" : "said" };
    });
const pageOf = ({ person, book }: LoreSaidDocument): string =>
  person ? `/people/${person.address}` : `/items/${book!.address}`;

function voiceOf(voice: LoreSaidDocument & Partial<LoreVoiceDocument>): LoreVoiceView {
  const { person, book, who, quote, note, answer } = voice;
  const { name } = (person ?? book)!;
  const figure = person ? faceOf("person", person.address) : pictureOf(book!.address);
  const isLost = book !== null && !items.get(book.address!)!.obtainable;
  return {
    name,
    href: `${pageOf(voice)}${answer ? `#${askId(answer.talk, answer.ask)}` : ""}`,
    ...(figure ? { figure } : {}),
    isBook: book !== null,
    who: who ? piecesOf(who) : [],
    quote: typeset(quoteOf(quote)),
    notes: [...(note ? [piecesOf(note)] : []), ...(isLost ? [[{ text: LOST }]] : [])],
  };
}
/** Below the words of a book that nobody can get. */
const LOST = unobtainable("this book", "Its text is only in the game's files.");
const answersOf = ({ exchanges, post }: LoreAnswersDocument): LoreAnswersView => ({
  exchanges: exchanges.map((voices) => voices.map(voiceOf)),
  post,
});

/** A question alone, because its picture and its title already fill a card. */
export function cardOf(address: string): CardItem {
  const question = questionAt(address);
  return { name: question.title, href: loreUrl(address), picture: pictureFor(question), kind: "places" }; // prettier-ignore
}

/** The part of the list that has a question. */
function aboutOf(address: string): Named {
  const { title } = lore.groups.find((one) => one.questions.includes(address))!;
  return { name: title.replace(/^The\b/, "the"), href: `${lorePath}#${slug(title)}` };
}

/** The height of the part of a picture that stays in view, in percent. */
const focusOf = (one: Pick<LoreQuestionDocument, "picture"> & { readonly focus: number | null }) =>
  one.focus ?? 50 + 100 * (pictureFor(one).sky ?? 0);

export function loreAt(address: string): LoreView {
  const question = questionAt(address);
  const { title, intro, description, spoilers, next } = question;
  return {
    ...answersOf(question),
    address,
    title,
    about: aboutOf(address),
    intro: intro ? piecesOf(intro) : [],
    description,
    picture: pictureFor(question),
    focus: focusOf(question),
    spoilers: spoilers.map((one) => ({
      ...answersOf(one),
      title: one.title,
      quest: { name: one.quest, href: questUrl(one.quest)! },
    })),
    next: next.map(cardOf),
  };
}

/** Whose words answer a question, by their page. What a quest reveals leads nobody there. */
const voices = [...questions.values()].flatMap((question) =>
  question.exchanges.flat().map((voice) => ({ question, voice, page: pageOf(voice) })),
);
export function linkOf(
  { address, title, exchanges }: LoreQuestionDocument,
  own?: string,
): LoreLink {
  const people = new Map(exchanges.flat().flatMap(({ person }) => (person && `/people/${person.address}` !== own ? [[person.address, person.name] as const] : []))); // prettier-ignore
  const faces = [...people].flatMap(([one, name]) => {
    const face = faceOf("person", one);
    return face ? [{ name, face }] : [];
  });
  const shown = faces.slice(0, 3);
  return { title, href: loreUrl(address), faces: shown, more: people.size - shown.length };
}
/** The subjects without another page, by their address. */
export const subjects = new Map(lore.pages.flatMap(({ page, head }) => (head ? [[page.slice(loreUrl("").length), head] as const] : []))); // prettier-ignore
/** What the page of a subject begins with, as one line. */
export const lineOf = ({ intro }: { readonly intro: LoreText }): string =>
  /^.+?[.!?](?= |$)/.exec(intro.text)![0];
/** Whoever speaks first on the page of a subject gives the links to it a face. */
function faceIn(address: string): LoreLink["faces"] {
  const said = stories.get(loreUrl(address))!.sections.flatMap(({ blocks }) => blocks.flatMap((block) => block.said?.person ?? [])); // prettier-ignore
  return said.slice(0, 1).flatMap(({ name, address: one }) => {
    const face = faceOf("person", one);
    return face ? [{ name, face }] : [];
  });
}
/** The subjects and the questions about a place, a faction or a word. */
export const loreOf = (page: string): LoreLink[] => [
  ...[...subjects]
    .filter(([, { pages }]) => pages.includes(page))
    .map(([address, one]) => ({ title: one.title, href: loreUrl(address), line: lineOf(one), faces: faceIn(address), more: 0 })), // prettier-ignore
  ...[...questions.values()].filter(({ pages }) => pages.includes(page)).map((one) => linkOf(one)),
];
export function subjectAt(address: string): LoreSubjectView {
  const head = subjects.get(address)!;
  return {
    title: head.title,
    address,
    intro: piecesOf(head.intro),
    picture: pictureFor(head),
    focus: focusOf(head),
    story: storyOf(loreUrl(address))!,
    questions: loreOf(loreUrl(address)),
  };
}

const stories = new Map(lore.pages.map((one) => [one.page, one]));
/** What a page tells about its own subject. Null for one without a text. */
export function storyOf(page: string): LoreStoryView | null {
  const story = stories.get(page);
  if (!story) return null;
  return {
    sections: story.sections.map(({ title, blocks }) => ({
      title,
      blocks: blocks.map(({ text, said, post }) => ({ text: text && piecesOf(text), said: said && voiceOf(said), post })), // prettier-ignore
    })),
    books: story.books.map(({ book: { name, address }, line }) => ({ name, href: `/items/${address}`, look: lookOf(address!), line })), // prettier-ignore
  };
}

/** The question that each answer of a person belongs to, by the part of the page that holds the answer. */
export function loreSaid(address: string): ReadonlyMap<string, LoreLink> {
  const page = `/people/${address}`;
  return new Map(voices.flatMap(({ question, voice, page: own }) => (own === page && voice.answer ? [[askId(voice.answer.talk, voice.answer.ask), linkOf(question, page)] as const] : []))); // prettier-ignore
}

/** The questions beside a paragraph of a book, by the number of its page and of its paragraph. */
export function loreRead(address: string, pages: readonly string[]): Record<string, LoreLink> {
  const found: Record<string, LoreLink> = {};
  for (const { question, voice, page } of voices) {
    if (page !== `/items/${address}`) continue;
    const words = quoteOf(voice.quote).filter(({ kind }) => kind === "said").flatMap(({ text }) => text.split("[...]")).map((text) => text.trim()).find(Boolean)!; // prettier-ignore
    for (const [at, text] of pages.entries())
      for (const [number, one] of paragraphsOf(text).entries())
        if (plain(one).includes(plain(words))) found[`${at}-${number}`] = linkOf(question, page); // prettier-ignore
  }
  return found;
}
