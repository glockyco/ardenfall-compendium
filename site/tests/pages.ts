// The finished pages as text, for the tests that need no browser.
import { readdirSync, readFileSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";

/** Every document in a folder. */
export const documentsIn = <T>(folder: string): T[] =>
  readdirSync(folder).map((file) => JSON.parse(readFileSync(join(folder, file), "utf8")) as T);

/** The text of each page of a finished site by its address. */
export async function pagesOf(build: string): Promise<Map<string, string>> {
  const files = (await readdir(build, { recursive: true })).filter((file) =>
    file.endsWith(".html"),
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
