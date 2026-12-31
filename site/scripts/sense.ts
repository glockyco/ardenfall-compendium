// Finds sentences on a finished page that can't both be true or that broke when a name or a number went in. Each sentence
// of a page is right by itself, so only the page as a whole shows these.

import { isRole } from "../../pipeline/src/publish/roles.ts";
import { type Text, textsOf } from "./texts.ts";

/** A page as a reader sees it: its name, and its parts with the sentences and rows between two headings. */
interface Page {
  readonly name: string;
  /** Nothing stands on it besides its name. */
  readonly isBare: boolean;
  /** Everything on it, with a bar between two elements. */
  readonly text: string;
  /** The same with the words of the game. */
  readonly quoted: string;
  /** The ids of its elements, in their order. */
  readonly ids: readonly string[];
  readonly parts: readonly {
    readonly heading: string;
    /** Nothing stands between it and the next heading of its level or above. */
    readonly isEmpty: boolean;
    readonly sentences: readonly string[];
    readonly rows: readonly string[];
  }[];
}

/** How the page of something begins that nobody can get. */
const GONE = "You can't get this";
const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'" };
const wordsOf = (html: string) =>
  html
    .replace(/<\/?(?:a|b|i|em|strong)\b[^>]*>/g, "")
    // Two cells of a row are two statements.
    .replace(/<[^>]*>/g, " | ")
    .replace(/&(amp|lt|gt|quot|#39);/g, (_, name: string) => ENTITIES[name]!)
    .replace(/\s+/g, " ")
    .replace(/(?:\| )+/g, "| ")
    .replace(/^[| ]+|[| ]+$/g, "");

function read(html: string): Page {
  const whole = (/<main\b[\s\S]*<\/main>/.exec(html)?.[0] ?? "")
    .replace(/<(script|style|svg)\b[\s\S]*?<\/\1>/g, "")
    .replace(/<!--[\s\S]*?-->/g, "");
  // The words of the game are none of ours, but something stands there.
  const main = whole.replace(/<blockquote\b[\s\S]*?<\/blockquote>/g, "<q></q>");
  const levels = [0, ...[...main.matchAll(/<h([1-6])\b/g)].map(([, level]) => Number(level))];
  const parts = main.split(/<h[1-6]\b/).map((part, at) => {
    const rows = [...part.matchAll(/<li\b[^>]*>((?:(?!<li\b)[\s\S])*?)<\/li>/g)];
    const rest = rows.reduce((text, [row]) => text.replace(row, " "), part);
    const below = part.replace(/^[^>]*>[\s\S]*?<\/h[1-6]>/, "");
    const isLast = (levels[at + 1] ?? 0) <= levels[at]!;
    return {
      isEmpty: at > 0 && levels[at]! > 1 && isLast && wordsOf(below) === "" && !/<(?:img|canvas|input|q)\b/.test(below), // prettier-ignore
      heading: wordsOf(/^[^>]*>([\s\S]*?)<\/h[1-6]>/.exec(part)?.[1] ?? ""),
      rows: rows.map(([, row]) => wordsOf(row!)),
      sentences: [...rest.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/g)].map(([, text]) => wordsOf(text!)),
    };
  });
  const below = main.replace(/<h1\b[^>]*>[\s\S]*?<\/h1>/, "");
  return {
    name: wordsOf(/<h1\b[^>]*>([\s\S]*?)<\/h1>/.exec(main)?.[1] ?? ""),
    isBare: /<h1\b/.test(main) && wordsOf(below) === "" && !/<(?:img|canvas|input|q)\b/.test(below),
    text: wordsOf(main),
    quoted: wordsOf(whole),
    ids: [...main.matchAll(/<[a-z][^>]*?\sid="([^"]+)"/g)].map(([, id]) => id!),
    parts,
  };
}

// A new character has the reputation that a merchant asks for until they lose it, and who buys a stolen thing says
// nothing about where a player gets it.
const CONDITION =
  /(?:^|[|.] )(?:Only (?!here|sells to you if your reputation |[^.|]* buys? it if )|Appears? (?:after|once) |Once |During |After |There on |From some |For sale (?:once|after) )/;
const isAlways = (text: string) => /\bAlways\b(?! have\b)/.test(text);
/** An "Always" at the edge is about the thing before it, and any other about the whole row. */
const promisesTooMuch = (row: string) => {
  const cells = row.split(" | ").filter((cell) => cell !== "Theft");
  return cells.some((cell, at) =>
    cell === "Always" ? CONDITION.test(cells[at - 1] ?? "") : isAlways(cell) && CONDITION.test(row),
  );
};

/** A mark behind a space, where a word is gone. The writers of the game put one before a full stop here and there. */
const LEFT_OUT =
  /[^|]*(?:[\p{L}'] [,!?]|, [.!?]|, - |\b(?:an?|the|of|for|to|with|by|my|your|you're) \.)(?=\s|$)[^|]*/gu;

type Check = (page: Page, path: string) => string[];
const checks: Record<string, Check> = {
  /** The rows of a list have their ids as keys, and in the browser two equal keys take the whole page away. */
  "has an id twice": ({ ids }) => ids.filter((id, at) => ids.indexOf(id) !== at),

  /** "NaN Damage per hit", where a script counted with words. */
  "has a number that is none": ({ text }) => text.match(/[^|]*\b(?:NaN|undefined)\b[^|]*/g) ?? [],

  /** "Always in stock" in a shop that opens during a quest, or "Always" on a thing that only some leave. */
  "says always beside a condition": ({ parts }) =>
    parts.flatMap(({ sentences, rows }) => [
      ...rows.filter(promisesTooMuch),
      ...(sentences.some((text) => CONDITION.test(text)) ? sentences.filter(isAlways) : []),
    ]),

  /** Something that nobody can get has no price and no chance. */
  "can't be had and names a source": ({ parts }, path) =>
    /^(?:items|spells)\//.test(path) &&
    parts.some(({ sentences }) => sentences.some((text) => text.startsWith(GONE))) &&
    parts.some(({ rows }) => rows.some((row) => /\d Diyuul\b|% chance\b/.test(row)))
      ? [GONE]
      : [],

  /** "Text" above a book of which the game has no text. */
  "has a heading with nothing below it": ({ parts }, path) =>
    // Elsewhere a heading can be the name on a card or stand above the game's own words.
    (path.startsWith("items/") ? parts : [])
      .filter(({ isEmpty }) => isEmpty)
      .map(({ heading }) => heading),

  /** A list whose things have no pages yet. */
  "holds nothing": ({ name, isBare }) => (isBare ? [name] : []),

  /** "What asks for Light Weapon". Only people ask. */
  "lets a thing ask for something": ({ parts }) =>
    parts
      .flatMap(({ heading, sentences, rows }) => [heading, ...sentences, ...rows])
      .filter((text) =>
        /\b(?:what|which|that|items?|slates?|weapons?|armor|skill) asks? for\b/i.test(text),
      ),

  /** A line of the game that only makes sense beside another one, such as "Raggy Clothing:". */
  "leaves a line unfinished": ({ parts }) =>
    parts
      .flatMap(({ sentences, rows }) => [...sentences, ...rows])
      .filter((text) => /:\.(?: |$)/.test(text)),

  /** "Greetings, !", where the game puts in a word that depends on the player. */
  "leaves out a word": ({ quoted }) => quoted.match(LEFT_OUT) ?? [],

  /** A name such as "North of X", one of something or two equal names went into a sentence for others. */
  "breaks a sentence": ({ parts }) =>
    parts
      .flatMap(({ sentences, rows }) => [...sentences, ...rows])
      .flatMap(
        (text) =>
          text.match(
            /\b[Ii]n (?:(?:North|South|East|West)(?:east|west)?(?: and \w+)? of|Near|Floating island) [^|.]*|\b(?<!\d[.,]?)1 (?:days|hours|points|times|chests|barrels|crates)\b|(?<!\p{Lu}[\p{L}']* )\b(\p{Lu}[\p{L}' ]+) (?:and|or) \1(?![\p{L}'])/gu,
          ) ?? [],
      ),
};

/** What stands in quotation marks is a name or a line of the game, which has its own spelling. */
const ownWords = (text: string) => text.replace(/"[^"]*"/g, "");
const has =
  (pattern: RegExp, ...kinds: Text["kind"][]) =>
  ({ text, kind }: Text) =>
    (kinds.length === 0 || kinds.includes(kind)) && pattern.test(ownWords(text));

/** Words that nobody says. `.omp/skills/site-text` has the reason and a better sentence for each. */
const unsaid: Record<string, (text: Text) => boolean> = {
  /** "Midnight to midnight". */
  "names a time that is no time": has(/\b(midnight|\d{1,2}:\d\d) to \1\b|(?<!\d)0:00\b/i),
  /** "Show Near the start of the game on the map": the name of a row fits into no sentence. */
  "puts the name of a row into a sentence": has(/^Show (?!\d).* on the map$/, "name"),
  /** "Chest. Only at night" beside "Chest. Only at night." */
  "ends without a full stop": ({ text, kind }) =>
    kind === "seen" && /\p{Ll}{2}\. \p{Lu}\p{Ll}+ .*[\p{L}\d]$/u.test(ownWords(text)),
  /** "After you kill the first group." */
  "has half a sentence": has(/(?:^|[.!] )(?:After(?! this)|Once|Until) [^,.]*\.(?: |$)/),
  /** "Back after 1 day. Back after 1 day." */
  "says a sentence twice": ({ text }) => {
    const sentences = text.split(/(?<=[.!?]) /).filter((one) => / .* /.test(one));
    return new Set(sentences).size < sentences.length;
  },
  /** "2000 Diyuul". */
  "has a large number without a comma": has(/(?<![\d.,#:/-])[1-9]\d{3,}(?= \p{L})(?! \w+ 20\d\d)/u),
  /** "the Yugen's Contract". */
  "has an article before a name that has none": ({ text }) =>
    [...ownWords(text).matchAll(/\b(?:you|him|her|them) the (\p{Lu}[\p{L}-]*)'s \p{Lu}/gu)].some(([, owner]) => !isRole(owner!)), // prettier-ignore
  /** What the game quotes with other marks is marked as a quotation. */
  "has curly quotes": has(/[“”‘]/),
  /** "The studio" could be anyone. */
  "calls the developers the studio": has(/\b[Tt]he studio\b/),
  /** "It changes 1 more thing." */
  "counts what it leaves out": has(/\b\d+ more things?\b/),
  /** "Aktu-Aktu's Invitation (Note)." */
  "says nothing about the page": has(/^[^.]*\([^)]*\)\.?$/, "description"),
};

/** Everything on one page that a reader can't make sense of, with the sentence. */
export function senseless(path: string, html: string): string[] {
  const page = read(html);
  const texts = textsOf(html);
  return [
    ...Object.entries(checks).map(([fault, check]) => [fault, check(page, path)] as const),
    ...Object.entries(unsaid).map(
      ([fault, isWrong]) => [fault, texts.filter(isWrong).map(({ text }) => text)] as const,
    ),
  ].flatMap(([fault, found]) =>
    [...new Set(found)].map((text) => `${fault}: ${text.slice(0, 200)}`),
  );
}
