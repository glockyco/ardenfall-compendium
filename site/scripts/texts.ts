// The texts of a finished page as a reader meets them: seen, read aloud or found by a search engine.

export interface Text {
  readonly text: string;
  /** `seen` on the page, `name` of a button or a picture for screen readers, or the `description` for search engines. */
  readonly kind: "seen" | "name" | "description";
}

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'", nbsp: " " }; // prettier-ignore
const plain = (text: string) =>
  text
    .replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (_, name: string) => ENTITIES[name]!)
    .replace(/\s+/g, " ")
    .trim();
/** Stands within a line and doesn't end it. */
const INLINE = /<\/?(?:a|abbr|b|em|i|strong|time)\b[^>]*>/g;

/** Without the words of the game, which the pages mark as a quotation. */
export function textsOf(html: string): Text[] {
  const page = html
    .replace(/<(script|style|svg|blockquote)\b[\s\S]*?<\/\1>/g, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    // A tag such as "Theft" stands apart from the line before it.
    .replace(/<(a|span)\b[^>]*\sclass="tag\b[^>]*>([\s\S]*?)<\/\1>/g, "<p>$2</p>");
  const attributes = (pattern: RegExp, kind: Text["kind"]) =>
    [...page.matchAll(pattern)].map(([, text]): Text => ({ text: plain(text!), kind }));
  return [
    ...attributes(/<meta name="description" content="([^"]*)"/g, "description"),
    ...attributes(/\s(?:aria-label|title|placeholder)="([^"]*)"/g, "name"),
    ...page
      .replace(/<head\b[\s\S]*?<\/head>/, "")
      .replace(INLINE, "")
      .split(/<[^>]*>/)
      .map((text): Text => ({ text: plain(text), kind: "seen" })),
  ].filter(({ text }) => text !== "");
}

/** A text with its names, numbers and quotations left open, such as `X sells X for # X in X.` */
export const patternOf = (text: string): string =>
  text
    .replace(/"[^"]*"/g, '"…"')
    // A word with a capital that begins no sentence belongs to a name, with the small words within it.
    .replace(
      /(?<![.!?:] |^)\p{Lu}[\p{L}'’-]*(?:(?: (?:of|the|and|with|in))* \p{Lu}[\p{L}'’-]*)*/gu,
      "X",
    )
    .replace(/^(?:\p{Lu}[\p{L}'’-]*(?: (?:of|the))* )+(?=X\b)/u, "")
    .replace(/\d[\d,.:]*(?<=\d)%?/g, "#")
    .replace(/#(?: (?:to|or) #)+/g, "#")
    .replace(/X(?:, X)*,? (?:and|or) X/g, "X");
