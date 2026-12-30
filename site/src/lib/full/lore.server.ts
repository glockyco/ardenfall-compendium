import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parseLore, type LorePost, type LoreQuestion, type LoreSection, type LoreVoice } from "../../../../pipeline/src/guides/lore.ts"; // prettier-ignore
import type { TalkTopic } from "../../../../pipeline/src/publish/document.ts";
import { faceOf, pictureOf } from "./cast.server.ts";
import type { CardItem } from "./cards.ts";
import { items, people, quests, words } from "./documents.server.ts";
import { wordUrl } from "./glossary.server.ts";
import { linked, type Named, type Piece } from "./links.ts";
import type { LoreLink, LorePostView, LoreSideView, LoreView, LoreVoiceView } from "./lore.ts";
import { namedPhoto, photosOf } from "./photos.server.ts";
import type { Photo } from "./photos.ts";
import { askId } from "./talk.ts";

export const lorePath = "/lore";
const folder = join(process.cwd(), "../pipeline/guides-full");

/** The questions by their address. */
export const questions = new Map<string, LoreQuestion>(
  readdirSync(join(folder, "lore")).sort().map((file) => [file.replace(/\.md$/, ""), parseLore(file, readFileSync(join(folder, "lore", file), "utf8"))]), // prettier-ignore
);
export const loreUrl = (address: string) => `${lorePath}/${address}`;

/** The scene of a place or a person, or a view of its own such as `places/akaga/fog`. */
function photoAt(name: string): Photo {
  const [kind, address = "", own] = name.split("/");
  const scene = own ? namedPhoto(name) : photosOf(kind === "people" ? "person" : "place", address).scene; // prettier-ignore
  if (!scene) throw new Error(`there is no picture ${name}`);
  return scene;
}
export const pictureFor = ({ settings }: LoreQuestion): Photo => photoAt(settings.picture!);

/** The links of a sentence, which stand in it as `[name](/address)`. */
function piecesOf(text: string): Piece[] {
  return text.split(/(\[[^\]]+\]\([^)]+\))/).filter(Boolean).map((part) => {
    const [, name, href] = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part) ?? [];
    return name && href ? { text: name, href } : { text: part };
  }); // prettier-ignore
}

/** The words of the world, which few readers know when they come from a search. */
const terms: readonly Named[] = words.flatMap(({ name, others }) => [name, ...others].map((one) => ({ name: one, href: wordUrl(name) }))); // prettier-ignore

/** "Lord Ishgana" is a man, and the village is named after him. */
const asPerson = (piece: Piece, at: number, all: readonly Piece[]): Piece => (/(?:Lord|wizard,) $/.test(all[at - 1]?.text ?? "") ? { text: piece.text } : piece); // prettier-ignore

/** The first question whose answer on the page of the person holds the words. */
function askFor(address: string, quote: string): TalkTopic | undefined {
  const words = quote
    .split(/\[\.\.\.\]|\*/)[0]!
    .split(/(?<=[.!?]) /)[0]!
    .trim();
  return people.get(address)?.talk?.topics.find(({ beats }) => JSON.stringify(beats).replace(/\\"/g, '"').includes(words)); // prettier-ignore
}

function voiceOf({ name, href, who, quote, heard, during }: LoreVoice): LoreVoiceView {
  const [, kind, address = ""] = href.split("/");
  const isBook = kind === "items";
  const face = isBook ? pictureOf(address) : faceOf("person", address);
  const topic = isBook || during ? undefined : askFor(address, quote);
  // A quarrel in a place stands on no page, so only its words say when it takes place.
  const to = during ? (during.startsWith("quests/") ? `/${during}` : undefined) : topic ? `${href}#${askId(topic.asks[0]!.text)}` : `${href}#dialogue`; // prettier-ignore
  const isLost = isBook && items.get(address)!.versions.every(({ withoutSource }) => withoutSource === "No known source."); // prettier-ignore
  return {
    name,
    href,
    ...(face ? { face } : {}),
    isBook,
    who: piecesOf(who),
    quote: quote.split(/(\*[^*]+\*)/).filter(Boolean).map((part) => part.startsWith("*") ? { pieces: [{ text: part.slice(1, -1) }], isAct: true } : { pieces: linked(part, terms).map(asPerson), isAct: false }), // prettier-ignore
    heard: heard ? { name: heard, ...(to ? { href: to } : {}) } : isLost ? { name: "The text is in the game's files. We haven't found the book in the game yet." } : null, // prettier-ignore
  };
}
const sideOf = ({ title, voices }: LoreSection): LoreSideView => ({ title, voices: voices.map(voiceOf) }); // prettier-ignore
export const postOf = ({ quote, href, title, site, date }: LorePost): LorePostView => ({ quote, href, title, when: `${site}, ${date}` }); // prettier-ignore

const cardOf = (address: string): CardItem | undefined => {
  const question = questions.get(address);
  return question && { name: question.title, href: loreUrl(address), picture: pictureFor(question), kind: "places" }; // prettier-ignore
};

export function loreAt(address: string): LoreView {
  const question = questions.get(address);
  if (!question) throw new Error(`there is no question ${address}`);
  const open = question.sections.filter(({ after }) => after === null);
  const later = [...Map.groupBy(question.sections.filter(({ after }) => after !== null), ({ after }) => after!)]; // prettier-ignore
  const postIn = (some: LoreSection[]) => some.flatMap(({ post }) => post ?? []).map(postOf)[0] ?? null; // prettier-ignore
  const sidesIn = (some: LoreSection[]) => some.filter(({ voices }) => voices.length > 0).map(sideOf); // prettier-ignore
  return {
    address,
    title: question.title,
    intro: piecesOf(question.intro),
    picture: pictureFor(question),
    sides: sidesIn(open),
    clues: open.flatMap(({ points }) => points.map(piecesOf)),
    post: postIn(open),
    after: later.map(([name, some]) => {
      const quest = [...quests.values()].find((one) => one.name === name);
      if (!quest) throw new Error(`there is no quest ${name}`);
      return { quest: { name, href: `/quests/${quest.address}` }, sides: sidesIn(some), clues: some.flatMap(({ points }) => points.map(piecesOf)), post: postIn(some) }; // prettier-ignore
    }),
    next: question.next.flatMap((next) => cardOf(next) ?? sampleCards.get(next) ?? []),
  };
}

const list = readFileSync(join(folder, "lore.md"), "utf8");
/** The questions of the entry page that have no page yet, only for the samples. */
const sampleCards = new Map<string, CardItem>(
  [...list.matchAll(/^ {2}- (\S+) \| (\S+) \| (.+?) \| (.+?) \| (.+?) \| /gm)].map(([, address, picture, name, quote, by]) => [address!, { name: name!, href: `${lorePath}#${address}`, id: address!, picture: photoAt(picture!), line: `"${quote}" ${by}`, when: "No page in this sample", kind: "places" }]), // prettier-ignore
);
/** What the entry page shows of a question: one line that someone says. */
const withLine = (address: string): CardItem => {
  const [, by, quote] = /^(.+?): (.+)$/.exec(questions.get(address)!.settings.card!)!;
  return { ...cardOf(address)!, line: `"${quote}" ${by}` };
};

export function loreList() {
  const groups: { title: string; cards: CardItem[] }[] = [];
  for (const [, title, address] of list.matchAll(/^- ([^|\n]+)$|^ {2}- ([\w-]+)/gm))
    if (title) groups.push({ title, cards: [] });
    else groups.at(-1)!.cards.push(questions.has(address!) ? withLine(address!) : sampleCards.get(address!)!); // prettier-ignore
  const [, intro = ""] = /^<!-- description: (.+?) -->$/m.exec(list) ?? [];
  const [, quote = "", post = ""] = /^> (.+?) <!-- post: (.+?) -->/m.exec(list) ?? [];
  const [href = "", by = "", site = "", date = ""] = post.split(" | ");
  const books = [...list.matchAll(/^- ([\w-]+(?:, [\w-]+)+) \| ?(.*)$/gm)].map(([, addresses = "", line = ""]) => ({ line, books: addresses.split(", ").map(bookCard) })); // prettier-ignore
  return { intro, quote: { quote, by, href, when: `${site}, ${date}` }, groups, books };
}
function bookCard(address: string) {
  const { name } = items.get(address)!;
  const look = pictureOf(address);
  return { name, href: `/items/${address}`, ...(look ? { look } : {}) };
}

/** Whoever answers a question, and the places that it is about. */
const linksBy = new Map<string, { address: string; voice: LoreVoice | null; isLate: boolean }[]>();
for (const [address, { sections, settings }] of questions) {
  const add = (page: string, voice: LoreVoice | null, isLate: boolean) => linksBy.set(page, [...(linksBy.get(page) ?? []), { address, voice, isLate }]); // prettier-ignore
  for (const page of (settings.shown ?? "").split(", ").filter(Boolean)) add(`/${page}`, null, false); // prettier-ignore
  for (const { voices, after } of sections)
    for (const voice of voices) add(voice.href, voice, after !== null);
}
const linkOf = (address: string, own: string): LoreLink => {
  const question = questions.get(address)!;
  const faces = question.sections
    .filter(({ after }) => after === null)
    .flatMap(({ voices }) => voices)
    .filter(({ href }) => href !== own && href.startsWith("/people/"))
    .flatMap(({ name, href }) => {
      // prettier-ignore
      const face = faceOf("person", href.slice("/people/".length));
      return face ? [{ name, face }] : [];
    });
  return { title: question.title, href: loreUrl(address), picture: pictureFor(question), faces: faces.slice(0, 3), more: Math.max(0, faces.length - 3) }; // prettier-ignore
};
/** The questions of a place. */
export const loreOf = (page: string): LoreLink[] =>
  (linksBy.get(page) ?? []).filter(({ voice }) => voice === null).map(({ address }) => linkOf(address, page)); // prettier-ignore

/** The questions that the answers of a person belong to, by the part of the page that holds the answer. */
export function loreSaid(address: string): Record<string, LoreLink> {
  const page = `/people/${address}`;
  const found: Record<string, LoreLink> = {};
  for (const { address: question, voice, isLate } of linksBy.get(page) ?? []) {
    if (!voice || isLate || voice.during) continue;
    const topic = askFor(address, voice.quote);
    if (topic) found[askId(topic.asks[0]!.text)] = linkOf(question, page);
  }
  return found;
}

/** The questions beside a paragraph of a book, by the number of its page and of its paragraph. */
export function loreRead(address: string, pages: readonly string[]): Record<string, LoreLink> {
  const page = `/items/${address}`;
  const found: Record<string, LoreLink> = {};
  for (const { address: question, voice } of linksBy.get(page) ?? []) {
    const words = voice?.quote.split("[...]")[0]!.trim();
    for (const [at, text] of pages.entries())
      for (const [line, one] of text.split("\n").entries())
        if (words && one.replace(/[\u2018\u2019]/g, "'").includes(words)) found[`${at}-${line}`] = linkOf(question, page); // prettier-ignore
  }
  return found;
}
/** The other volume of a book. */
export function volumesOf(address: string): { before?: Named; after?: Named } {
  const row = loreList().books.find(({ books }) => books.some(({ href }) => href === `/items/${address}`)); // prettier-ignore
  if (!row) return {};
  const at = row.books.findIndex(({ href }) => href === `/items/${address}`);
  const [before, after] = [row.books[at - 1], row.books[at + 1]];
  return { ...(before ? { before } : {}), ...(after ? { after } : {}) };
}
