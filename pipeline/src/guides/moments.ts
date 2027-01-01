import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { Wording } from "../publish/wording.ts";
import { LIST } from "./lists.ts";
import { parseGuide } from "./parse.ts";

/** Reads what a player says for the steps of quests. The pages need it before anything else is written. */
export async function wordingOf(folder: string): Promise<Wording> {
  const at = `moments/${LIST}`;
  const file = join(folder, at);
  return existsSync(file) ? wordingIn(at, await readFile(file, "utf8")) : new Wording(new Map());
}

/** Each point has the words of a player and, as its source, every clause for which they stand. */
export function wordingIn(at: string, text: string): Wording {
  const items = parseGuide(at, text).list?.items ?? [];
  const wordsFor = (kind: string) =>
    new Map(
      items.flatMap(({ title, facts }) =>
        facts.flatMap(({ where, value }) =>
          where === kind && title !== null ? [[value, title] as const] : [],
        ),
      ),
    );
  return new Wording(wordsFor("moment"), wordsFor("deed"), wordsFor("spot"));
}
