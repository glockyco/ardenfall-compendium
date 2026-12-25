// Finds sentences on a finished page that can't both be true, that every row repeats or that broke when a name or
// a number went in. Each sentence of a page is right by itself, so only the page as a whole shows these.

/** A page as a reader sees it: its name, and its parts with the sentences and rows between two headings. */
interface Page {
  readonly name: string;
  readonly parts: readonly {
    readonly sentences: readonly string[];
    readonly rows: readonly string[];
  }[];
}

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
  const main = (/<main\b[\s\S]*<\/main>/.exec(html)?.[0] ?? "")
    .replace(/<(script|style|svg|blockquote)\b[\s\S]*?<\/\1>/g, "")
    .replace(/<!--[\s\S]*?-->/g, "");
  const parts = main.split(/<h[1-6]\b/).map((part) => {
    const rows = [...part.matchAll(/<li\b[^>]*>((?:(?!<li\b)[\s\S])*?)<\/li>/g)];
    const rest = rows.reduce((text, [row]) => text.replace(row, " "), part);
    return {
      rows: rows.map(([, row]) => wordsOf(row!)),
      sentences: [...rest.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/g)].map(([, text]) => wordsOf(text!)),
    };
  });
  return { name: wordsOf(/<h1\b[^>]*>([\s\S]*?)<\/h1>/.exec(main)?.[1] ?? ""), parts };
}

const CONDITION =
  /(?:^|[|.] )(?:Only (?!here)|Not there |Once |During |After |There on |From some |For sale (?:once|after) )/;
const isAlways = (text: string) => /\bAlways\b(?! have\b)/.test(text);

type Check = (page: Page, path: string) => string[];
export const checks: Record<string, Check> = {
  /** "Always in stock" in a shop that opens during a quest, or "Always" on a thing that only some leave. */
  "says always beside a condition": ({ parts }) =>
    parts.flatMap(({ sentences, rows }) => [
      ...rows.filter((row) => isAlways(row) && CONDITION.test(row)),
      ...(sentences.some((text) => CONDITION.test(text)) ? sentences.filter(isAlways) : []),
    ]),

  /** Nobody can talk to someone who isn't there until one has talked to them. */
  "makes someone the condition of their own page": ({ name, parts }, path) =>
    path.startsWith("people/")
      ? parts
          .flatMap(({ sentences, rows }) => [...sentences, ...rows])
          .filter((text) => /\bnot (?:there )?until\b/i.test(text) && text.includes(`talked to ${name}`)) // prettier-ignore
      : [],

  /** What every row says belongs above them. */
  "repeats a sentence on every row": ({ parts }, path) =>
    path.startsWith("items/")
      ? parts.flatMap(
          ({ rows: [first = "", ...others] }) =>
          others.length < 2
            ? []
            : first
                .split(/(?<=\.) | \| /)
                .filter((text) => /^\p{Lu}.* .*\.$/u.test(text) && others.every((row) => row.includes(text))), // prettier-ignore
        )
      : [],

  /** The doubt of one way is said about all of them. */
  "knows no source and names one": ({ parts }, path) =>
    path.startsWith("spells/") &&
    parts.some(({ sentences }) => sentences.some((text) => text.includes("No known source."))) &&
    parts.some(({ rows }) => rows.some((row) => /\d Diyuul\b|% chance\b/.test(row)))
      ? ["No known source."]
      : [],

  /** A name such as "North of X", one of something or two equal names went into a sentence for others. */
  "breaks a sentence": ({ parts }) =>
    parts
      .flatMap(({ sentences, rows }) => [...sentences, ...rows])
      .flatMap(
        (text) =>
          text.match(
            /\b[Ii]n (?:(?:North|South|East|West)(?:east|west)? of|Near|High above) [^|.]*|\b(?<!\d[.,]?)1 (?:days|hours|points|times|chests|barrels|crates)\b|\b(\p{Lu}[\p{L}' ]+) (?:and|or) \1(?![\p{L}'])/gu,
          ) ?? [],
      ),
};

/** Everything on one page that a reader can't make sense of, with the sentence. */
export function senseless(path: string, html: string): string[] {
  const page = read(html);
  return Object.entries(checks).flatMap(([fault, check]) =>
    [...new Set(check(page, path))].map((text) => `${fault}: ${text.slice(0, 200)}`),
  );
}
