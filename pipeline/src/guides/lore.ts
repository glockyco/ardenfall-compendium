/** A quotation, a person or a book that says it, and what the game has to say for it to be true. */
export interface LoreFact {
  line: number;
  /** Such as `talk 7755 #1` or `page items/some-book`. */
  where: string;
  value: string;
}
export interface LoreVoice {
  name: string;
  href: string;
  /** Who they are, and why they could see it like that. */
  who: string;
  quote: string;
  /** When a player hears it. */
  heard: string | null;
  /** The page of the quest or the place that leads to the line, when the page of the speaker leaves it out. */
  during: string | null;
  where: string;
  line: number;
}
export interface LorePost {
  quote: string;
  href: string;
  title: string;
  site: string;
  date: string;
}
export interface LoreSection {
  title: string;
  /** The quest after which a reader may know it. */
  after: string | null;
  voices: LoreVoice[];
  /** Sentences with their links as `[name](/address)`. */
  points: string[];
  post: LorePost | null;
}
export interface LoreQuestion {
  title: string;
  intro: string;
  settings: Record<string, string>;
  sections: LoreSection[];
  next: string[];
  facts: LoreFact[];
  /** `none of factions/x: fog|mist`: nobody there says one of these words. */
  silences: { line: number; page: string; except: string[]; words: string }[];
}

const COMMENT = /<!--\s*(.*?)\s*-->/g;
const MORE = "More questions";

/** Reads a question of the lore, as `pipeline/guides-full/lore/*.md` holds it. */
export function parseLore(file: string, text: string): LoreQuestion {
  const found: LoreQuestion = { title: "", intro: "", settings: {}, sections: [], next: [], facts: [], silences: [] }; // prettier-ignore
  let section: LoreSection | undefined;
  let voice: LoreVoice | undefined;
  for (const [index, raw] of text.split("\n").entries()) {
    const line = index + 1;
    const fail = (why: string): never => {
      throw new Error(`${file}, line ${line}: ${why}`);
    };
    const notes = [...raw.matchAll(COMMENT)].map(([, note]) => note!);
    const said = raw.replace(COMMENT, "").replace(/\s+/g, " ").trim();
    const sources: string[] = [];
    for (const note of notes) {
      const [, kind = "", rest = ""] = /^(\w+)(?::? (.*))?$/.exec(note) ?? fail(`nobody knows what "${note}" is`); // prettier-ignore
      const [, where, value] = /^(.+?): (.+)$/.exec(note) ?? [];
      if (kind === "none") {
        const [, page = "", words = ""] = /^of (\S+(?: except [\w, -]+)?): (.+)$/.exec(rest) ?? fail("needs a page and words"); // prettier-ignore
        const [at = "", others = ""] = page.split(" except ");
        found.silences.push({ line, page: at, except: others.split(", ").filter(Boolean), words });
      } else if (kind === "talk" || kind === "page" || kind === "word") {
        if (said.startsWith(">")) sources.push(note);
        else if (where && value) found.facts.push({ line, where, value });
        else fail(`${note} names no words to look for`);
      } else if (kind === "after" && section) section.after = rest;
      else if (kind === "heard" && voice) voice.heard = rest;
      else if (kind === "during" && voice) voice.during = rest;
      else if (kind === "post") {
        const [href = "", title = "", site = "", date = ""] = rest.split(" | ");
        const post = { quote: said.replace(/^> /, ""), href, title, site, date };
        if (!date) fail("a post needs its address, its title, its site and its date");
        if (!section) fail("a post belongs below a heading");
        else section.post = post;
      } else if (!said && !section) found.settings[kind] = rest;
      else fail(`${kind} has no place here`);
    }
    if (said === "") continue;
    if (said.startsWith("# ")) found.title = said.slice(2);
    else if (said.startsWith("## ")) {
      section = { title: said.slice(3), after: null, voices: [], points: [], post: null };
      voice = undefined;
      if (section.title !== MORE) found.sections.push(section);
    } else if (said.startsWith("### ")) {
      const [, name = "", href = ""] = /^### \[([^\]]+)\]\((\S+)\)$/.exec(said) ?? fail("a voice is a link to its page"); // prettier-ignore
      voice = { name, href, who: "", quote: "", heard: null, during: null, where: "", line };
      (section ?? fail("a voice belongs below an answer")).voices.push(voice);
    } else if (said.startsWith("> ")) {
      if (!voice) continue;
      if (sources.length !== 1) fail("a quotation has one source");
      // Prettier writes what someone does while they speak between underscores, and the game between asterisks.
      [voice.quote, voice.where, voice.line] = [said.slice(2).replace(/_([^_]+)_/g, "*$1*"), sources[0]!, line]; // prettier-ignore
    } else if (said.startsWith("- "))
      (section?.title === MORE ? found.next : (section ?? fail("a list belongs below a heading")).points).push(said.slice(2)); // prettier-ignore
    else if (voice) voice.who = said;
    else if (!section) found.intro = [found.intro, said].filter(Boolean).join(" ");
    else fail("this line belongs to nothing");
  }
  for (const { voices } of found.sections)
    for (const { name, quote, who, line } of voices)
      if (!quote || !who) throw new Error(`${file}, line ${line}: ${name} needs a line about them and a quotation`); // prettier-ignore
  return found;
}
