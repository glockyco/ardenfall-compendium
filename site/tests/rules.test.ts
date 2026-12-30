// The page about the rules in the full site from invented documents. `bun run build:test` makes it.
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { expect, test } from "bun:test";
import type { RulesDocument } from "../../pipeline/src/publish/document.ts";
import { fullBuild } from "../playwright.config.ts";
import { searcher, type SearchIndex } from "../src/lib/full/search.ts";
import { ruleWords } from "../src/lib/guide/rulewords.ts";
import { rulesRoute } from "../src/lib/site.ts";

const build = join(import.meta.dirname, "..", fullBuild);
const find = searcher(JSON.parse(await readFile(join(build, "search.json"), "utf8")) as SearchIndex); // prettier-ignore
const html = await readFile(join(build, `${rulesRoute}.html`), "utf8");

/** What people typed who didn't know how the game works. Nothing else on the site answers it. */
const searches: [query: string, id: string][] = [
  ["how to save", "saving"],
  ["die", "saving"],
  ["death", "saving"],
  ["respec", "respec"],
  ["reset skills", "respec"],
  ["level up", "levels"],
  ["dangerous", "enemy-levels"],
  ["locked chest", "lockpicking"],
  ["enchantment", "enchantments"],
  ["bounty", "bounty"],
  ["jail", "bounty"],
  ["guard", "bounty"],
  ["damage formula", "fighting"],
  ["brew", "brewing"],
  ["alchemy table", "brewing"],
  ["craft", "brewing"],
  ["repair", "durability"],
  ["heal", "healing"],
  ["fast travel", "travel"],
];
test.each(searches)("%s leads to the rules about %s", (query, id) => {
  expect(find(query, 4).map(({ url }) => url)).toContain(`${rulesRoute}#${id}`);
});

test("everything that has search words of its own stands on the page", () => {
  const ids = Object.keys(ruleWords).map((url) => url.replace(/.*#/, ""));
  expect(ids.filter((id) => !html.includes(`id="${id}"`))).toEqual([]);
});

test("the page tells the numbers of its own game and not those of the Demo", async () => {
  const rules = JSON.parse(await readFile(join(import.meta.dirname, "full/documents/basics.json"), "utf8")) as RulesDocument; // prettier-ignore
  const text = html.replace(/<(script|style)[\s\S]*?<\/\1>|<[^>]+>/g, "").replace(/\s+/g, " ");
  const { saving, bounties, blocking, moving, growth } = rules;
  for (const said of [
    `within ${saving.enemies} m of you`,
    `The highest level is ${growth.lastLevel}`,
    `${bounties.kill} Killing someone`,
    `less than ${blocking.parrySeconds} seconds before the hit`,
    `You can fall ${moving.fall.free} m`,
  ])
    expect(text).toContain(said);
});
