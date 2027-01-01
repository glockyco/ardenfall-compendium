import { type LoreFact, type LorePostText, type LoreSentence, postOf } from "./lore-text.ts";
import { BY_HAND, GuideError } from "./parse.ts";

// The files of `lore-pages` hold what the page of a place, a faction or a creature tells about it. `##` begins a
// section of paragraphs, quotations and posts of the developers, and "Read more" lists the books behind them.

/** The words of a person or a book, by their page. */
export interface LoreQuoteText {
  readonly line: number;
  readonly quote: string;
  readonly by: string;
  readonly where: string;
  readonly during: string | null;
}
export type LoreBlockText =
  | { readonly kind: "text"; readonly text: LoreSentence }
  | { readonly kind: "quote"; readonly quote: LoreQuoteText }
  | { readonly kind: "post"; readonly post: LorePostText };
export interface LorePageText {
  readonly page: string;
  readonly sections: { readonly line: number; readonly title: string; readonly blocks: LoreBlockText[] }[]; // prettier-ignore
  readonly books: { readonly line: number; readonly page: string; readonly about: string }[];
  readonly facts: LoreFact[];
  readonly byHand: LoreSentence[];
}

const MORE = "Read more";

export function parseLorePage(file: string, text: string): LorePageText {
  let page = "";
  const sections: LorePageText["sections"] = [];
  const books: LorePageText["books"] = [];
  const facts: LoreFact[] = [];
  const byHand: LoreSentence[] = [];
  let isMore = false;
  for (const [index, raw] of text.split("\n").entries()) {
    const line = index + 1;
    const fail = (problem: string): never => {
      throw new GuideError(file, line, problem);
    };
    const said = raw.replace(/<!-- .+? -->/g, "").trim();
    const quote = said.startsWith("> ") ? said.slice(2) : null;
    const about = new Map<string, string>();
    for (const [, comment = ""] of raw.matchAll(/<!-- (.+?) -->/g)) {
      const [, kind = "", rest = ""] = /^(\w+): (.+)$/.exec(comment) ?? [];
      const [, where, value] = /^((?:talk|page|word) .+?): (.+)$/.exec(comment) ?? [];
      if (said === "" && kind === "page") page = rest;
      else if (quote !== null && ["by", "during", "post"].includes(kind)) about.set(kind, rest);
      else if (quote !== null && /^(?:talk|page) /.test(comment)) about.set("where", comment);
      else if (where !== undefined && value !== undefined) facts.push({ line, where, value });
      else if (BY_HAND.test(comment)) byHand.push({ line, text: comment });
      else fail(`nobody knows what "${comment}" is for here`);
    }
    if (said === "" || said.startsWith("# ")) continue;
    if (said.startsWith("## ")) {
      isMore = said === `## ${MORE}`;
      if (!isMore) sections.push({ line, title: said.slice(3), blocks: [] });
      continue;
    }
    if (isMore) {
      const [, book, words] = /^- (items\/\S+) \| (.+)$/.exec(said) ?? [];
      if (book === undefined || words === undefined) return fail("a book is its page and what it is about"); // prettier-ignore
      books.push({ line, page: book, about: words });
      continue;
    }
    const { blocks } = sections.at(-1) ?? fail("a text needs a heading");
    const post = about.get("post");
    if (quote === null) blocks.push({ kind: "text", text: { line, text: said } });
    else if (post !== undefined)
      blocks.push({ kind: "post", post: postOf(file, line, quote, post) }); // prettier-ignore
    else {
      const [by, where] = [about.get("by"), about.get("where")];
      if (by === undefined || where === undefined) return fail("a quotation needs its speaker and its source"); // prettier-ignore
      blocks.push({ kind: "quote", quote: { line, quote: quote.replace(/_([^_]+)_/g, "*$1*"), by, where, during: about.get("during") ?? null } }); // prettier-ignore
    }
  }
  if (page === "" || sections.length === 0)
    throw new GuideError(file, 1, "it needs the page that it belongs to and a section");
  for (const { line, title, blocks } of sections)
    if (blocks.length === 0) throw new GuideError(file, line, `"${title}" needs a text`);
  return { page, sections, books, facts, byHand };
}
