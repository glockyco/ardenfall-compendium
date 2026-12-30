/** What the game has to say for a sentence to be true. */
export interface LoreFact {
  line: number;
  /** Such as `talk 7755 #1` or `page items/some-book`. */
  where: string;
  value: string;
}
/** Someone or a book, with what they say. */
export interface LoreVoice {
  name: string;
  href: string;
  /** Who they are, in a few words. */
  who: string;
  quote: string;
  /** The page of the quest or the place that leads to the line, when the page of the speaker leaves it out. */
  during: string | null;
  where: string;
  line: number;
}
/** What the developers wrote about it outside the game. */
export interface LorePost {
  quote: string;
  href: string;
  title: string;
  site: string;
  date: string;
}
export interface LoreTexts {
  /** One voice alone, or two that answer each other. */
  exchanges: LoreVoice[][];
  /** Sentences with their links as `[name](/address)`. */
  clues: { text: string; line: number }[];
  post: LorePost | null;
}
export interface LoreQuestion extends LoreTexts {
  title: string;
  intro: string;
  settings: Record<string, string>;
  /** What only a player who has done the quest should read, below a question that gives nothing away. */
  spoilers: (LoreTexts & { title: string; quest: string })[];
  next: string[];
  facts: LoreFact[];
  /** `none of people/x: fog|mist`: nobody there says one of these words. */
  silences: { line: number; page: string; except: string[]; words: string }[];
}

const COMMENT = /<!--\s*(.*?)\s*-->/g;
/** The headings that a page has besides those of its spoilers. */
const CLUES = "Clues";
const DEVELOPERS = "From the developers";
const MORE = "More questions";

const texts = (): LoreTexts => ({ exchanges: [], clues: [], post: null });

/** Reads a question of the lore, as `pipeline/guides-full/lore/*.md` holds it. */
export function parseLore(file: string, text: string): LoreQuestion {
  const found: LoreQuestion = { ...texts(), title: "", intro: "", settings: {}, spoilers: [], next: [], facts: [], silences: [] }; // prettier-ignore
  let part: LoreTexts = found;
  let heading = "";
  let voice: LoreVoice | undefined;
  let isApart = true;
  for (const [index, raw] of text.split("\n").entries()) {
    const line = index + 1;
    const fail = (why: string): never => {
      throw new Error(`${file}, line ${line}: ${why}`);
    };
    const notes = [...raw.matchAll(COMMENT)].map(([, note]) => note!);
    const said = raw.replace(COMMENT, "").replace(/\s+/g, " ").trim();
    const isQuote = said.startsWith("> ");
    const sources: string[] = [];
    let post: LorePost | null = null;
    for (const note of notes) {
      const [, kind = "", rest = ""] = /^(\w+)(?::? (.*))?$/.exec(note) ?? fail(`nobody knows what "${note}" is`); // prettier-ignore
      const [, where, value] = /^(.+?): (.+)$/.exec(note) ?? [];
      if (kind === "none") {
        const [, page = "", words = ""] = /^of (\S+(?: except [\w, -]+)?): (.+)$/.exec(rest) ?? fail("needs a page and words"); // prettier-ignore
        const [at = "", others = ""] = page.split(" except ");
        found.silences.push({ line, page: at, except: others.split(", ").filter(Boolean), words });
      } else if (kind === "talk" || kind === "page" || kind === "word") {
        if (isQuote) sources.push(note);
        else if (where && value) found.facts.push({ line, where, value });
        else fail(`${note} names no words to look for`);
      } else if (kind === "after") {
        if (![CLUES, DEVELOPERS, MORE, ""].includes(heading)) found.spoilers.at(-1)!.quest = rest;
        else fail("only spoilers come after a quest");
      } else if (kind === "during" && voice) voice.during = rest;
      else if (kind === "post") {
        const [href = "", title = "", site = "", date = ""] = rest.split(" | ");
        if (!date) fail("a post needs its address, its title, its site and its date");
        post = { quote: said.slice(2), href, title, site, date };
      } else if (!said && !heading && !voice) found.settings[kind] = rest;
      else fail(`${kind} has no place here`);
    }
    if (said === "") continue;
    if (post) part.post = post;
    else if (said.startsWith("# ")) found.title = said.slice(2);
    else if (said.startsWith("## ")) {
      heading = said.slice(3);
      voice = undefined;
      isApart = true;
      if (![CLUES, DEVELOPERS, MORE].includes(heading)) found.spoilers.push({ ...texts(), title: heading, quest: "" }); // prettier-ignore
      part = found.spoilers.at(-1) ?? found;
    } else if (said === "---") isApart = true;
    else if (said.startsWith("### ")) {
      const [, name = "", href = ""] = /^### \[([^\]]+)\]\((\S+)\)$/.exec(said) ?? fail("a voice is a link to its page"); // prettier-ignore
      voice = { name, href, who: "", quote: "", during: null, where: "", line };
      if (isApart) part.exchanges.push([]);
      isApart = false;
      if (part.exchanges.at(-1)!.push(voice) > 2) fail("only two can answer each other");
    } else if (isQuote) {
      const speaker = voice ?? fail("a quotation needs its speaker");
      if (sources.length !== 1) fail("a quotation has one source");
      // Prettier writes what someone does while they speak between underscores, and the game between asterisks.
      speaker.quote = said.slice(2).replace(/_([^_]+)_/g, "*$1*");
      [speaker.where, speaker.line] = [sources[0]!, line];
    } else if (said.startsWith("- ")) {
      if (heading === MORE) found.next.push(said.slice(2));
      else part.clues.push({ text: said.slice(2), line });
    } else if (voice) voice.who = said;
    else if (heading === "") found.intro = [found.intro, said].filter(Boolean).join(" ");
    else fail("this line belongs to nothing");
  }
  for (const { name, quote, who, line } of voicesOf(found))
    if (!quote || !who) throw new Error(`${file}, line ${line}: ${name} needs a line about them and a quotation`); // prettier-ignore
  for (const { title, quest } of found.spoilers)
    if (!quest) throw new Error(`${file}: "${title}" doesn't say after which quest`);
  return found;
}

export const voicesOf = ({ exchanges, spoilers }: LoreQuestion): LoreVoice[] =>
  [...exchanges, ...spoilers.flatMap((one) => one.exchanges)].flat();
/** The words of the game in a quotation, without what explains a word between brackets, in the order in which they stand. */
export const partsOf = (quote: string): string[] =>
  quote.split("[...]").map((part) => part.replace(/ ?\[[^\]]+\]/g, ""));
