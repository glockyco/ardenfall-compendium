import type {
  CastLink,
  Link,
  LoreAnswersDocument,
  LoreDocument,
  LoreOverviewDocument,
  LorePageDocument,
  LoreQuestionDocument,
  LoreSaidDocument,
  LoreText,
  LoreVoiceDocument,
  PersonDocument,
} from "../publish/document.ts";
import type { Published } from "../publish/site.ts";
import { slug } from "../publish/text.ts";
import type { CheckedGuides } from "./check.ts";
import { holds, plain } from "./facts.ts";
import {
  type LoreAnswers,
  type LoreQuestionText,
  type LoreSentence,
  type LoreVoiceText,
  parseLore,
  parseLoreList,
  spokenIn,
} from "./lore-text.ts";
import { LIST } from "./lists.ts";
import { parseLoreOverview } from "./lore-overview.ts";
import { type LorePageText, type LoreQuoteText, parseLorePage } from "./lore-pages.ts";
import { GuideError } from "./parse.ts";
import type { GuideSources } from "./sources.ts";

/**
 * Compares every quotation and every sentence about the lore with the export. A line that changed, or that somebody
 * else says, stops the publication, because a page would put words into the mouth of the wrong person.
 */
export function checkLore(
  texts: Readonly<Record<string, string>>,
  pages: Readonly<Record<string, string>>,
  site: Published,
  sources: GuideSources,
): Pick<CheckedGuides, "problems" | "byHand"> & { readonly lore: LoreDocument | null } {
  const { [LIST]: list, [OVERVIEW]: overview, ...files } = texts;
  if (list === undefined && Object.keys({ ...files, ...pages }).length === 0)
    return { lore: null, problems: [], byHand: [] };
  const checker = new LoreChecker(
    site,
    sources,
    new Set(Object.keys(files).map(addressOf)),
    new Set(Object.keys(pages).map(addressOf)),
  );
  const questions = Object.entries(files).flatMap(([file, text]) => checker.question(file, text));
  const stories = Object.entries(pages).flatMap(([file, text]) => checker.page(file, text));
  const lore = checker.list(list, overview, questions, stories);
  return { lore, problems: checker.problems, byHand: checker.byHand };
}

const OVERVIEW = "overview.md";
const addressOf = (file: string) => file.replace(/\.md$/, "");

class LoreChecker {
  readonly problems: string[] = [];
  readonly byHand: string[] = [];
  readonly #people: ReadonlyMap<string, PersonDocument>;
  readonly #books: ReadonlyMap<string, Link>;

  constructor(
    private readonly site: Published,
    private readonly sources: GuideSources,
    private readonly known: ReadonlySet<string>,
    private readonly stories: ReadonlySet<string>,
  ) {
    this.#people = new Map(site.cast.people.map((one) => [`/people/${one.address}`, one]));
    this.#books = new Map(site.items.documents.map(({ name, address }) => [`/items/${address}`, { name, address }])); // prettier-ignore
  }

  #try<T>(at: string, line: number, read: () => T): T | undefined {
    try {
      return read();
    } catch (error) {
      const words = error instanceof Error ? error.message : String(error);
      this.problems.push(error instanceof GuideError ? words : `${at}, line ${line}: ${words}`);
      return undefined;
    }
  }

  question(file: string, text: string): LoreQuestionDocument[] {
    const at = `lore/${file}`;
    const read = this.#try(at, 1, () => parseLore(at, text));
    if (read === undefined) return [];
    this.#facts(at, read);
    this.byHand.push(...read.byHand.map((one) => `${at}, line ${one.line}: ${one.text}`));
    const { title, settings, next } = read;
    const pages = (settings.get("shown") ?? "").split(", ").filter((page) => page !== "");
    for (const page of pages) this.#page(at, 1, `/${page}`);
    this.#picture(at, 1, settings.get("picture")!);
    for (const one of next) this.#question(at, one);
    const spoilers = read.spoilers.map((one) => {
      this.#try(at, one.line, () => {
        if (!this.site.quests.documents.some(({ name }) => name === one.quest))
          throw new Error(`there is no page of the quest "${one.quest}"`);
      });
      return { title: one.title, quest: one.quest, ...this.#answers(at, one) };
    });
    const intro = read.intro.length === 0 ? null : this.#text(at, read.intro);
    const [[first]] = read.exchanges as [[LoreVoiceText]];
    return [
      {
        address: addressOf(file),
        title,
        intro,
        description:
          settings.get("description") ?? intro?.text ?? `${first.name}: "${first.quote}"`,
        search: settings.get("search") ?? "",
        picture: settings.get("picture")!,
        focus: this.#try(at, 1, () => focusOf(settings.get("focus"))) ?? null,
        pages: pages.map((page) => `/${page}`),
        ...this.#answers(at, read),
        spoilers,
        next: next.map((one) => one.text),
      },
    ];
  }

  #answers(at: string, { exchanges, post }: LoreAnswers): LoreAnswersDocument {
    return {
      exchanges: exchanges.map((voices) => voices.flatMap((voice) => this.#voice(at, voice) ?? [])),
      post,
    };
  }

  #voice(at: string, voice: LoreVoiceText): LoreVoiceDocument | undefined {
    const { line, name, href, who, note } = voice;
    if ((this.#people.get(href) ?? this.#books.get(href))?.name !== name) {
      this.problems.push(`${at}, line ${line}: "${name}" is no name of ${href}`);
      return undefined;
    }
    return {
      ...this.#said(at, voice),
      who: this.#text(at, [who!]),
      note: note === null ? null : this.#text(at, [note]),
    };
  }

  /** The words of someone whose page exists, which has to hold them. */
  #said(
    at: string,
    voice: Pick<LoreVoiceText, "line" | "name" | "href" | "quote" | "where" | "during">,
  ): LoreSaidDocument {
    // prettier-ignore
    const { line, name, href, quote, during } = voice;
    const person = this.#people.get(href);
    const book = this.#books.get(href);
    this.#try(at, line, () => {
      if (!this.#isSaid(voice.where, spokenIn(quote)))
        throw new Error(`${name} doesn't say this in ${voice.where}: ${quote}`);
      if (person !== undefined) this.#ownWords(person, voice);
    });
    if (during !== null) this.#page(at, line, `/${during}`);
    const link: CastLink | null = person === undefined ? null : { kind: "person", name, address: person.address }; // prettier-ignore
    return {
      person: link,
      book: book ?? null,
      quote,
      answer: person === undefined ? null : answerOf(person, quote),
    };
  }

  /** The words belong to the person, and not to somebody else with a conversation of their own. */
  #ownWords(
    person: PersonDocument,
    { name, where, quote, during }: Pick<LoreVoiceText, "name" | "where" | "quote" | "during">,
  ): void {
    const speakers = this.sources.speakersOf(where);
    if (!speakers.includes(name))
      throw new Error(`${speakers.join(" and ") || "nobody"} says ${where}, not ${name}`);
    const all = plain(textsIn(person.talks).join(" "));
    const isThere = sentencesOf(quote).every((sentence) => all.includes(sentence));
    if (!isThere && during === null)
      throw new Error(`the page of ${name} doesn't hold these words, so say with \`during\` where they are heard: ${quote}`); // prettier-ignore
  }

  /** The parts of a shortened quotation in their order. Several nodes of one conversation can hold them. */
  #isSaid(where: string, parts: readonly string[]): boolean {
    const [, start, numbers = ""] = /^(talk \S+)((?: #\d+)+)$/.exec(where) ?? [];
    const spots = start === undefined ? [where] : numbers.trim().split(" ").map((number) => `${start} ${number}`); // prettier-ignore
    const text = plain(spots.flatMap((spot) => this.sources.at(spot, "")).join(" "));
    let from = 0;
    for (const part of parts.map(plain)) {
      const found = text.indexOf(part, from);
      if (found < 0 || !holds(text.slice(found), part)) return false;
      from = found + part.length;
    }
    return true;
  }

  #facts(at: string, { facts }: Pick<LoreQuestionText, "facts">): void {
    for (const { line, where, value } of facts)
      this.#try(at, line, () => {
        if (!this.#isSaid(where, spokenIn(value)))
          throw new Error(`expected ${value} in ${where}, which says something else`);
      });
  }

  /** The site knows whether there is a picture, also one of its gallery. A third part names a view of its own. */
  #picture(at: string, line: number, picture: string): void {
    if (!picture.startsWith("gallery/")) this.#page(at, line, `/${picture.split("/").slice(0, 2).join("/")}`); // prettier-ignore
  }

  #page(at: string, line: number, href: string): void {
    this.#try(at, line, () => {
      const [, word] = /^\/words(?:#word-(.+))?$/.exec(href) ?? [];
      if (word !== undefined) {
        if (!this.site.words.some(({ name }) => slug(name) === word)) throw new Error(`there is no word ${href}`); // prettier-ignore
      } else if (href.startsWith("/lore/")) {
        const address = href.slice("/lore/".length);
        if (!this.known.has(address) && !this.stories.has(address)) throw new Error(`there is no question ${href}`); // prettier-ignore
      } else this.sources.at(`page ${href.slice(1)}`, "");
    });
  }

  #question(at: string, { line, text }: LoreSentence): void {
    if (!this.known.has(text)) this.problems.push(`${at}, line ${line}: there is no question ${text}`); // prettier-ignore
  }

  /** Sentences with their links, which stand in them as `[name](/address)`. */
  #text(at: string, sentences: readonly LoreSentence[]): LoreText {
    const LINK = /\[([^\]]+)\]\(([^)]+)\)/g;
    const links = sentences.flatMap(({ line, text }) =>
      [...text.matchAll(LINK)].map(([, name, href]) => {
        this.#page(at, line, href!);
        return { text: name!, href: href! };
      }),
    );
    return { text: sentences.map(({ text }) => text.replace(LINK, "$1")).join(" "), links };
  }

  /** A question says below a quotation when nobody can get its book, and a sentence of ours can't say that. */
  #canBeRead(where: string): void {
    const address = /^page items\/(\S+)$/.exec(where)?.[1];
    if (this.site.items.documents.some((one) => one.address === address && !one.obtainable))
      throw new Error(`no player can get ${where}`);
  }

  /** What a page tells about its own subject. Every book in it can be read in the game. */
  page(file: string, text: string): LorePageDocument[] {
    const at = `lore-pages/${file}`;
    const read = this.#try(at, 1, () => parseLorePage(at, text));
    if (read === undefined) return [];
    this.#facts(at, read);
    const { title, settings, intro } = read;
    const page = read.page ?? `lore/${addressOf(file)}`;
    if (read.page !== null) this.#page(at, 1, `/${page}`);
    else if (this.known.has(addressOf(file)))
      this.problems.push(`${at}: a question has the same address`);
    this.byHand.push(...read.byHand.map((one) => `${at}, line ${one.line}: ${one.text}`));
    for (const { line, where } of read.facts) this.#try(at, line, () => this.#canBeRead(where));
    return [
      {
        page: `/${page}`,
        head: read.page === null ? this.#head(at, { title, settings, intro }) : null,
        sections: read.sections.map(({ title, blocks }) => ({
          title,
          blocks: blocks.flatMap((block) => {
            const nothing = { text: null, said: null, post: null };
            if (block.kind === "text") return { ...nothing, text: this.#text(at, [block.text]) };
            if (block.kind === "post") return { ...nothing, post: block.post };
            const said = this.#quoted(at, block.quote);
            return said === undefined ? [] : { ...nothing, said };
          }),
        })),
        books: read.books.flatMap(({ line, page, about }) => {
          const book = this.#books.get(`/${page}`);
          if (book === undefined) this.problems.push(`${at}, line ${line}: there is no page ${page}`); // prettier-ignore
          this.#try(at, line, () => this.#canBeRead(`page ${page}`));
          return book === undefined ? [] : { book, line: about };
        }),
      },
    ];
  }

  #head(
    at: string,
    { title, settings, intro }: Pick<LorePageText, "title" | "settings" | "intro">,
  ): LorePageDocument["head"] {
    // prettier-ignore
    const picture = settings.get("picture")!;
    this.#picture(at, 1, picture);
    const pages = (settings.get("shown") ?? "").split(", ").filter((page) => page !== "");
    for (const page of pages) this.#page(at, 1, `/${page}`);
    return {
      title,
      intro: this.#text(at, intro),
      search: settings.get("search") ?? "",
      picture,
      focus: this.#try(at, 1, () => focusOf(settings.get("focus"))) ?? null,
      pages: pages.map((page) => `/${page}`),
    };
  }

  #quoted(at: string, { line, by, ...words }: LoreQuoteText): LoreSaidDocument | undefined {
    const name = (this.#people.get(`/${by}`) ?? this.#books.get(`/${by}`))?.name;
    if (name === undefined) {
      this.problems.push(`${at}, line ${line}: there is no page ${by}`);
      return undefined;
    }
    this.#try(at, line, () => this.#canBeRead(words.where));
    return this.#said(at, { line, name, href: `/${by}`, ...words });
  }

  overview(text: string | undefined): LoreOverviewDocument | undefined {
    const at = `lore/${OVERVIEW}`;
    const read = this.#try(at, 1, () => {
      if (text === undefined) throw new Error("the page of the lore has no overview");
      return parseLoreOverview(at, text);
    });
    if (read === undefined) return undefined;
    this.#facts(at, read);
    for (const { line, where } of read.facts) this.#try(at, line, () => this.#canBeRead(where));
    this.byHand.push(...read.byHand.map((one) => `${at}, line ${one.line}: ${one.text}`));
    const { head, powers, history, subjects } = read;
    type Entry = typeof head;
    const pictureOf = ({ line, settings }: Entry): string => {
      const picture = settings.get("picture")!;
      this.#picture(at, line, picture);
      return picture;
    };
    const rulesOf = ({ line, settings }: Entry): string[] => {
      const regions = (settings.get("rules") ?? "").split(", ").filter((one) => one !== "");
      for (const region of regions) this.#page(at, line, `/${region}`);
      return regions.map((region) => `/${region}`);
    };
    const textOf = ({ text: own }: Entry) => this.#text(at, own);
    for (const { line, href } of [...powers.all, ...subjects.all])
      if (href !== null) this.#page(at, line, href);
    return {
      picture: pictureOf(head),
      intro: head.text.map((one) => this.#text(at, [one])),
      post: head.post,
      powers: {
        title: powers.name,
        text: powers.text.length === 0 ? null : textOf(powers),
        post: powers.post,
        all: powers.all.map((one) => ({ name: one.name, href: one.href, rules: rulesOf(one), text: textOf(one), post: one.post })), // prettier-ignore
      },
      history: {
        title: history.name,
        post: history.post,
        lines: history.lines.map(({ name: title, events }) => ({
          title,
          events: events.map((one) => ({ name: one.name, when: one.settings.get("when")!, picture: pictureOf(one), text: textOf(one) })), // prettier-ignore
        })),
      },
      subjects: {
        title: subjects.name,
        all: subjects.all.map(({ name, href, about }) => ({ name, href, line: about })),
      },
    };
  }

  list(
    text: string | undefined,
    about: string | undefined,
    questions: readonly LoreQuestionDocument[],
    pages: readonly LorePageDocument[],
  ): LoreDocument | null {
    const at = `lore/${LIST}`;
    const read = this.#try(at, 1, () => {
      if (text === undefined) throw new Error("the page of the lore has no list");
      return parseLoreList(at, text);
    });
    const overview = this.overview(about);
    if (read === undefined || overview === undefined) return null;
    const { description, groups } = read;
    const listed = groups.flatMap((group) => group.questions);
    for (const one of listed) this.#question(at, one);
    for (const address of this.known) {
      const times = listed.filter((one) => one.text === address).length;
      if (times !== 1) this.problems.push(`${at}: the question ${address} stands there ${times} times`); // prettier-ignore
    }
    const books = read.books.map(({ line, addresses, text: about }) => ({
      text: about,
      books: addresses.flatMap((address) => {
        const book = this.#books.get(`/items/${address}`);
        if (book === undefined) this.problems.push(`${at}, line ${line}: there is no page items/${address}`); // prettier-ignore
        return book ?? [];
      }),
    }));
    return {
      overview,
      description,
      groups: groups.map(({ title, questions: own }) => ({ title, questions: own.map((one) => one.text) })), // prettier-ignore
      books,
      questions: [...questions],
      pages,
    };
  }
}

/** From 0 for the upper edge to 100 for the lower one. */
function focusOf(written: string | undefined): number | null {
  if (written === undefined) return null;
  const focus = Number(written);
  if (!(focus >= 0 && focus <= 100)) throw new Error(`"${written}" is no focus from 0 to 100`);
  return focus;
}

const textsIn = (value: unknown): string[] =>
  typeof value === "string" ? [value] : typeof value === "object" && value !== null ? Object.values(value).flatMap(textsIn) : []; // prettier-ignore
/** The sentences of a quotation, because a page shows the paragraphs and what someone does apart from each other. */
const sentencesOf = (quote: string): string[] =>
  spokenIn(quote)
    .flatMap((part) => part.split(/(?<=[.!?]) |\*[^*]*\*/))
    .map(plain)
    .filter((sentence) => sentence !== "");

/** The question on the page of the person under which most of the quotation stands. */
function answerOf({ talks }: PersonDocument, quote: string): LoreVoiceDocument["answer"] {
  const sentences = sentencesOf(quote);
  const all = talks.flatMap(({ topics }, talk) =>
    topics.map(({ asks, beats }) => {
      const text = plain(textsIn(beats).join(" "));
      return { talk, ask: asks[0]!.text, held: sentences.filter((one) => text.includes(one)).length }; // prettier-ignore
    }),
  );
  const [best] = all.toSorted((a, b) => b.held - a.held);
  return best === undefined || best.held === 0 ? null : { talk: best.talk, ask: best.ask };
}
