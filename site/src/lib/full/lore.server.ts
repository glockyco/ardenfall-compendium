import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parseLore, partsOf, type LoreFact, type LorePost, type LoreQuestion, type LoreTexts, type LoreVoice } from "../../../../pipeline/src/guides/lore.ts"; // prettier-ignore
import type { TalkTopic } from "../../../../pipeline/src/publish/document.ts";
import { countOf, faceOf, pictureOf } from "./cast.server.ts";
import type { CardItem } from "./cards.ts";
import { items, people, quests } from "./documents.server.ts";
import { type Named, type Piece, textOf } from "./links.ts";
import type { LoreLink, LorePostView, LoreTextsView, LoreView, LoreVoiceView } from "./lore.ts";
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

/** The first question whose answer on the page of the person holds the words. */
function askFor(address: string, quote: string): TalkTopic | undefined {
  const [first = ""] = partsOf(quote)[0]!
    .replace(/^\*[^*]+\* ?/, "")
    .split(/(?<=[.!?]) |\*/);
  return people.get(address)?.talk?.topics.find(({ beats }) => JSON.stringify(beats).replace(/\\"/g, '"').includes(first.trim())); // prettier-ignore
}

function voiceOf({ name, href, who, quote, during }: LoreVoice): LoreVoiceView {
  const [, kind, address = ""] = href.split("/");
  const isBook = kind === "items";
  // A page about several people has the picture of one of them, who can be somebody else than the speaker.
  const isOne = !isBook && countOf(people.get(address)!) === 1;
  const figure = isBook ? pictureOf(address) : isOne ? faceOf("person", address) : undefined;
  const topic = isBook || during ? undefined : askFor(address, quote);
  const isLost = isBook && items.get(address)!.versions.every(({ withoutSource }) => withoutSource !== null); // prettier-ignore
  return {
    name,
    href: topic ? `${href}#${askId(topic.asks[0]!.text)}` : href,
    ...(figure ? { figure } : {}),
    isBook,
    who: piecesOf(who),
    quote: quote.split(/(\*[^*]+\*|\[[^\].]+\])/).filter(Boolean).map((text) => text.startsWith("*") ? { text: text.slice(1, -1), kind: "act" } : { text, kind: /^\[[^\].]+\]$/.test(text) ? "ours" : "said" }), // prettier-ignore
    ...(isLost ? { note: "This text is in the game's files, but we haven't found it in the game yet." } : {}), // prettier-ignore
  };
}
export const postOf = ({ quote, href, title, site, date }: LorePost): LorePostView => ({ quote, href, title, when: `${site}, ${date}` }); // prettier-ignore
/** A clue, whose links to people open the answer that it comes from. */
function clueOf(text: string, facts: readonly LoreFact[]): Piece[] {
  return piecesOf(text).map((piece) => {
    const [, address] = /^\/people\/(.+)$/.exec(piece.href ?? "") ?? [];
    if (!address) return piece;
    const topic = facts.filter(({ where }) => where.startsWith("talk")).map(({ value }) => askFor(address, value)).find(Boolean);
    return topic ? { ...piece, href: `${piece.href}#${askId(topic.asks[0]!.text)}` } : piece;
  }); // prettier-ignore
}
const textsOf = ({ exchanges, clues, post }: LoreTexts, facts: readonly LoreFact[]): LoreTextsView => ({ exchanges: exchanges.map((voices) => voices.map(voiceOf)), clues: clues.map(({ text, line }) => clueOf(text, facts.filter((one) => one.line === line))), post: post && postOf(post) }); // prettier-ignore

/** A question alone, because its picture and its title already fill a card. */
const cardOf = (address: string): CardItem => {
  const question = questions.get(address);
  if (!question) throw new Error(`there is no question ${address}`);
  return { name: question.title, href: loreUrl(address), picture: pictureFor(question), kind: "places" }; // prettier-ignore
};

export function loreAt(address: string): LoreView {
  const question = questions.get(address);
  if (!question) throw new Error(`there is no question ${address}`);
  const [[first]] = question.exchanges as [[LoreVoice]];
  return {
    ...textsOf(question, question.facts),
    address,
    title: question.title,
    intro: piecesOf(question.intro),
    description:
      question.settings.description ??
      (textOf(piecesOf(question.intro)) || `${first.name}: "${first.quote}"`),
    picture: pictureFor(question),
    spoilers: question.spoilers.map((one) => {
      const quest = [...quests.values()].find(({ name }) => name === one.quest);
      if (!quest) throw new Error(`there is no quest ${one.quest}`);
      return { ...textsOf(one, question.facts), title: one.title, quest: { name: quest.name, href: `/quests/${quest.address}` } }; // prettier-ignore
    }),
    next: question.next.map(cardOf),
  };
}

const list = readFileSync(join(folder, "lore.md"), "utf8");
export function loreList() {
  const groups: { title: string; cards: CardItem[] }[] = [];
  for (const [, title, address] of list.matchAll(/^- ([^|\n]+)$|^ {2}- ([\w-]+)/gm))
    if (title) groups.push({ title, cards: [] });
    else groups.at(-1)!.cards.push(cardOf(address!));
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
for (const [address, { exchanges, spoilers, settings }] of questions) {
  const add = (page: string, voice: LoreVoice | null, isLate: boolean) => linksBy.set(page, [...(linksBy.get(page) ?? []), { address, voice, isLate }]); // prettier-ignore
  for (const page of (settings.shown ?? "").split(", ").filter(Boolean)) add(`/${page}`, null, false); // prettier-ignore
  for (const voice of exchanges.flat()) add(voice.href, voice, false);
  for (const voice of spoilers.flatMap((one) => one.exchanges.flat())) add(voice.href, voice, true);
}
const linkOf = (address: string, own: string): LoreLink => {
  const { title, exchanges } = questions.get(address)!;
  const others = new Map(exchanges.flat().filter(({ href }) => href !== own && href.startsWith("/people/")).map(({ name, href }) => [name, href])); // prettier-ignore
  const faces = [...others].flatMap(([name, href]) => {
    const face = faceOf("person", href.slice("/people/".length));
    return face ? [{ name, face }] : [];
  });
  return { title, href: loreUrl(address), faces: faces.slice(0, 3), more: Math.max(0, faces.length - 3) }; // prettier-ignore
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
    const words =
      voice &&
      partsOf(voice.quote)
        .find((one) => one.trim())!
        .trim();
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
