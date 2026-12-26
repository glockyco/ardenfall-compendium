// The first words that players type, against the search of the finished public site. `bun run build` makes it.
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { expect, test } from "bun:test";
import { searcher, type SearchIndex } from "../src/lib/full/search.ts";
import { demoPath, guidePath, rulesPath } from "../src/lib/site.ts";

const file = join(import.meta.dirname, "../build/search.json");
const find = searcher(JSON.parse(await readFile(file, "utf8")) as SearchIndex);

/** What a player types, and the address that has to come first. */
const searches: [query: string, first: string][] = [
  ["weapon", "/items/kinds/weapons"],
  ["armor", "/items/kinds/armor"],
  ["bag", "/items/kinds/clothes"],
  ["food", "/items/kinds/food"],
  ["potion", "/items/kinds/potions"],
  ["staff", "/items/kinds/magic"],
  ["ring", "/items/kinds/jewelry"],
  ["magic", "/spells"],
  ["spell", "/spells"],
  ["monster", "/creatures"],
  ["map", "/map"],
  ["faction", "/factions"],
  ["reputation", "/factions"],
  ["sell", "/people?show=trade"],
  ["trader", "/people?show=trade"],
  ["money", "/items/diyuul"],
  ["heal", "/people/zoa"],
  ["how do I heal", "/people/zoa"],
  ["bed", "/people/chasa"],
  ["sleep", "/people/chasa"],
  ["rest", "/people/chasa"],
  ["quest", "/quests"],
  ["crushing end", guidePath],
  ["lantern", "/quests/a-lantern-for-the-sea"],
  ["jellyfish", "/quests/a-lantern-for-the-sea"],
  ["start", "/places/katsowa-coastal-cavern"],
  ["beginner", "/places/katsowa-coastal-cavern"],
  ["island", `${demoPath}#islands`],
  ["floating island", `${demoPath}#islands`],
  ["fly", `${demoPath}#islands`],
  ["vent", `${demoPath}#islands`],
  ["achievement", `${demoPath}#achievements`],
  ["boss", "/creatures"],
  ["cave entrance", "/places"],
  ["bounty", `${rulesPath}#bounty`],
  ["jail", `${rulesPath}#bounty`],
  ["guard", `${rulesPath}#bounty`],
  ["stolen", `${rulesPath}#stolen`],
  ["xp", `${rulesPath}#levels`],
  ["levels", `${rulesPath}#levels`],
  ["level up", `${rulesPath}#levels`],
  ["inventory", `${rulesPath}#levels`],
  ["skill", `${rulesPath}#skills`],
  ["repair", `${rulesPath}#durability`],
  ["money fast", `${rulesPath}#money`],
  // Typos still find a name when nothing fits as it was typed.
  ["kimshi", "/creatures/kimashi"],
  ["bisava", "/places/bisawa"],
  ["lykin", "/creatures/lyken"],
  // A whole name wins against the words.
  ["shell ring", "/items/shell-ring"],
  ["food store key", "/items/food-store-key"],
  ["kimashi", "/creatures/kimashi"],
  ["alchemy", "/character/alchemy"],
  ["character", "/character"],
];
test.each(searches)("%s leads to %s", (query, first) => {
  expect(find(query)[0]?.url).toBe(first);
});

test("a similar spelling is no result beside a word that fits", () => {
  const names = (query: string) => find(query).map(({ name }) => name);
  expect(names("sell")).toEqual(["Merchants"]);
  const healing = names("heal");
  expect(healing.slice(0, 2)).toEqual(["Zoa", "Potion of Restore Health"]);
  // Food that restores health may follow, but no head and no heart.
  expect(healing.filter((name) => /\b(?:Head|Heart|Helmet)\b/.test(name))).toEqual([]);
});
