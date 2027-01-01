// The finished pages as text, for the tests that need no browser.
import { readdirSync, readFileSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { addressOf } from "../scripts/files.ts";
import { isCard } from "../src/lib/guess.ts";

/** Every document in a folder. */
export const documentsIn = <T>(folder: string): T[] =>
  readdirSync(folder).map((file) => JSON.parse(readFileSync(join(folder, file), "utf8")) as T);

/** The text of each page of a finished site by its address, without the cards for a round of the game. */
export async function pagesOf(build: string): Promise<Map<string, string>> {
  const files = (await readdir(build, { recursive: true })).filter(
    (file) => file.endsWith(".html") && !isCard(addressOf(`/${file}`)),
  );
  const read = async (file: string) =>
    [
      `/${file.replace(/(^|\/)index\.html$/, "").replace(/\.html$/, "")}`,
      await readFile(join(build, file), "utf8"),
    ] as const;
  return new Map(await Promise.all(files.map(read)));
}

/** What a page says, with a bar between its parts. */
export const saidIn = (html: string) =>
  html
    .replace(/<(script|style)[\s>].*?<\/\1>|<!--.*?-->/gs, "")
    .replace(/<[^>]*>/g, "|")
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\u00a0/g, " ")
    .replace(/\s*(?:\|\s*)+/g, "|");

/** A part of a page. Its id stays when its heading changes, because links from outside lead there. */
export function partOf(html: string, id: string): string {
  const [, ...parts] = html.split("</main>")[0]!.split('<section class="h2');
  const own = parts.find((part) => part.split(">")[0]!.includes(`"${id}"`));
  if (own === undefined) throw new Error(`the page has no part ${id}`);
  return own.slice(own.indexOf(">") + 1);
}

/** The rows that a test needs, or an error that says what the documents lack. */
export function some<T>(what: string, rows: readonly T[]): readonly T[] {
  if (rows.length === 0) throw new Error(`the documents hold no ${what}`);
  return rows;
}
