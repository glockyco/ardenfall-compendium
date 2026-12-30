import { BY_HAND, GuideError } from "./parse.ts";

// The files of `lore` hold one question each, with everyone in the game who answers it. A voice is a heading that leads
// to a person or a book, a few words about them, a quotation and, if a reader needs it, a sentence of ours below it.
// `---` begins a new exchange, and two voices without it between them answer each other.

/** What a sentence of ours rests on, such as `talk 7755 #1` and the words that stand there. */
export interface LoreFact {
  readonly line: number;
  readonly where: string;
  readonly value: string;
}
/** A sentence of ours with its links as `[name](/address)`. */
export interface LoreSentence {
  readonly line: number;
  readonly text: string;
}
export interface LoreVoiceText {
  readonly line: number;
  readonly name: string;
  readonly href: string;
  /** Who they are, in a few words. */
  who: LoreSentence | null;
  /** `[...]` marks a cut, other words in brackets are ours, and what stands between underscores is what they do. */
  quote: string;
  where: string;
  note: LoreSentence | null;
  /** The page of the quest or the place that leads to the words, when the page of the speaker leaves them out. */
  during: string | null;
}
/** What the developers wrote outside the game. Nobody but a person can compare it with its source. */
export interface LorePostText {
  readonly quote: string;
  readonly href: string;
  readonly title: string;
  readonly site: string;
  readonly date: string;
}
export interface LoreAnswers {
  readonly exchanges: LoreVoiceText[][];
  post: LorePostText | null;
}
export interface LoreQuestionText extends LoreAnswers {
  title: string;
  readonly intro: LoreSentence[];
  readonly settings: ReadonlyMap<string, string>;
  /** What only a player who has done the quest should read, below a question that gives nothing away. */
  readonly spoilers: (LoreAnswers & { readonly title: string; readonly line: number; quest: string })[]; // prettier-ignore
  readonly next: LoreSentence[];
  readonly facts: LoreFact[];
  /** What only a person can look up, with the letter that says where. */
  readonly byHand: LoreSentence[];
}

const COMMENT = /<!-- (.+?) -->/g;
/** What a comment above the first heading of a voice can set. */
const SETTINGS = ["picture", "search", "shown", "description"];
/** The headings that a page has besides those of its spoilers. */
const DEVELOPERS = "From the developers";
const MORE = "More questions";
const SOURCE = /^(?:talk|page|word) /;

const LINK = /^\[([^\]]+)\]\((\/\S+)\)$/;
const answers = (): LoreAnswers => ({ exchanges: [], post: null });

/** `address | title | site | date` behind the words of a post. */
export function postOf(file: string, line: number, quote: string, source: string): LorePostText {
  const [href = "", title = "", site = "", date = ""] = source.split(" | ");
  if (!href.startsWith("https://") || date === "")
    throw new GuideError(file, line, "a post needs its address, its title, its site and its date");
  return { quote, href, title, site, date };
}

export function parseLore(file: string, text: string): LoreQuestionText {
  const settings = new Map<string, string>();
  const found: LoreQuestionText = { ...answers(), title: "", intro: [], settings, spoilers: [], next: [], facts: [], byHand: [] }; // prettier-ignore
  let part: LoreAnswers = found;
  let heading: string | null = null;
  let voice: LoreVoiceText | null = null;
  let isApart = true;
  for (const [index, raw] of text.split("\n").entries()) {
    const line = index + 1;
    const fail = (problem: string): never => {
      throw new GuideError(file, line, problem);
    };
    const comments = [...raw.matchAll(COMMENT)].map(([, comment]) => comment!);
    const said = raw.replace(COMMENT, "").replace(/\s+/g, " ").trim();
    const isQuote = said.startsWith("> ");
    const sources: string[] = [];
    let post: LorePostText | null = null;
    for (const comment of comments) {
      const [, kind = "", rest = ""] = /^(\w+):? (.+)$/.exec(comment) ?? [];
      if (SOURCE.test(comment)) {
        const [, where, value] = /^(.+?): (.+)$/.exec(comment) ?? [];
        if (isQuote) sources.push(comment);
        else if (where !== undefined && value !== undefined)
          found.facts.push({ line, where, value }); // prettier-ignore
        else fail(`"${comment}" names no words to look for`);
      } else if (BY_HAND.test(comment) && !isQuote) found.byHand.push({ line, text: comment });
      else if (kind === "post" && isQuote) post = postOf(file, line, said.slice(2), rest);
      else if (kind === "during" && voice !== null) voice.during = rest;
      else if (kind === "after" && found.spoilers.at(-1)?.title === heading)
        found.spoilers.at(-1)!.quest = rest;
      else if (SETTINGS.includes(kind) && said === "" && heading === null && voice === null)
        settings.set(kind, rest);
      else fail(`nobody knows what "${comment}" is for here`);
    }
    if (said === "") continue;
    if (post !== null) part.post = post;
    else if (said.startsWith("# ")) found.title = said.slice(2);
    else if (said.startsWith("## ")) {
      heading = said.slice(3);
      voice = null;
      isApart = true;
      if (heading !== DEVELOPERS && heading !== MORE)
        found.spoilers.push({ ...answers(), title: heading, line, quest: "" });
      part = found.spoilers.at(-1) ?? found;
    } else if (said === "---") isApart = true;
    else if (said.startsWith("### ")) {
      const [, name = "", href = ""] = LINK.exec(said.slice(4)) ?? fail("a voice is a link to its page"); // prettier-ignore
      voice = { line, name, href, who: null, quote: "", where: "", note: null, during: null };
      if (isApart) part.exchanges.push([]);
      isApart = false;
      if (part.exchanges.at(-1)!.push(voice) > 2) fail("only two can answer each other");
    } else if (isQuote) {
      if (voice === null || voice.quote !== "") return fail("a quotation needs its own speaker");
      if (sources.length !== 1) fail("a quotation has one source");
      // Prettier writes what someone does while they speak between underscores, and the game between asterisks.
      [voice.quote, voice.where] = [said.slice(2), sources[0]!];
    } else if (heading === MORE && said.startsWith("- "))
      found.next.push({ line, text: said.slice(2) });
    else if (voice !== null && voice.quote === "" && voice.who === null)
      voice.who = { line, text: said }; // prettier-ignore
    else if (voice !== null && voice.quote !== "" && voice.note === null)
      voice.note = { line, text: said }; // prettier-ignore
    else if (heading === null && voice === null) found.intro.push({ line, text: said });
    else fail("this line belongs to nothing");
  }
  for (const { name, quote, who, line } of voicesIn(found))
    if (quote === "" || who === null)
      throw new GuideError(file, line, `${name} needs a few words about them and a quotation`);
  for (const { title, quest, line } of found.spoilers)
    if (quest === "") throw new GuideError(file, line, `"${title}" doesn't say after which quest`);
  if (found.title === "" || found.exchanges.length === 0 || !settings.has("picture"))
    throw new GuideError(file, 1, "a question needs a title, a picture and somebody who answers");
  return found;
}

export const voicesIn = ({ exchanges, spoilers }: LoreQuestionText): LoreVoiceText[] =>
  [...exchanges, ...spoilers.flatMap((one) => one.exchanges)].flat();

/** A quotation with what isn't said in it: the words of ours between brackets, and what someone does. */
export function quotePartsOf(
  quote: string,
): { readonly text: string; readonly kind: "said" | "act" | "ours" }[] {
  // prettier-ignore
  return quote
    .split(/(_[^_]+_|\[[^\].]+\])/)
    .filter((text) => text !== "")
    .map((text) =>
      /^_.+_$/.test(text)
        ? { text: text.slice(1, -1), kind: "act" }
        : { text, kind: /^\[[^\].]+\]$/.test(text) ? "ours" : "said" },
    );
}
/** The words of the game in it, between its cuts, in their order. */
export const spokenIn = (quote: string): string[] =>
  quote
    .split("[...]")
    .map((part) =>
      part
        .replace(/ ?\[[^\]]+\]/g, "")
        .replace(/_([^_]+)_/g, "*$1*")
        .trim(),
    )
    .filter((part) => part !== "");

/** The page `/lore`: a post at its head, the questions in groups, and the books that belong together. */
export interface LoreListText {
  readonly description: string;
  readonly post: LorePostText;
  readonly groups: { readonly title: string; readonly questions: LoreSentence[] }[];
  readonly books: { readonly line: number; readonly addresses: readonly string[]; readonly text: string }[]; // prettier-ignore
}
export function parseLoreList(file: string, text: string): LoreListText {
  let description = "";
  let post: LorePostText | null = null;
  const groups: LoreListText["groups"] = [];
  const books: LoreListText["books"] = [];
  for (const [index, raw] of text.split("\n").entries()) {
    const line = index + 1;
    const [, comment = ""] = /<!-- (.+?) -->/.exec(raw) ?? [];
    const said = raw.replace(COMMENT, "").trimEnd();
    if (comment.startsWith("description: ")) description = comment.slice("description: ".length);
    else if (said.startsWith("> "))
      post = postOf(file, line, said.slice(2), comment.replace(/^post: /, "")); // prettier-ignore
    else if (/^ {2}- \S+$/.test(said) && groups.length > 0)
      groups.at(-1)!.questions.push({ line, text: said.trim().slice(2) });
    else if (said.startsWith("- ")) {
      const [name = "", about] = said.slice(2).split(" | ");
      if (about === undefined) groups.push({ title: name, questions: [] });
      else books.push({ line, addresses: name.split(", "), text: about });
    } else if (said !== "" && !said.startsWith("#"))
      throw new GuideError(file, line, "this line belongs to nothing");
  }
  if (description === "" || post === null)
    throw new GuideError(file, 1, "the page of the lore needs a description and a post");
  return { description, post, groups, books };
}
