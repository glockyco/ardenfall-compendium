// The words that players type, against the search of the finished public site. `bun run build` makes it.
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { expect, test } from "bun:test";
import { searcher, type SearchIndex } from "../src/lib/full/search.ts";
import { pageWords } from "../src/lib/full/searchlists.ts";
import { demoPath, guidePath, rulesPath } from "../src/lib/site.ts";
import { islandsPath } from "../src/lib/guide/islands.ts";

const build = join(import.meta.dirname, "../build");
const index = JSON.parse(await readFile(join(build, "search.json"), "utf8")) as SearchIndex;
const find = searcher(index);

const lantern = "/quests/a-lantern-for-the-sea";
/** What a player types, and the address that has to come first. */
const searches: [query: string, first: string][] = [
  // Lists of things.
  ["weapon", "/items/kinds/weapons"],
  ["better weapon", "/items/kinds/weapons"],
  ["best weapon", "/items/kinds/weapons"],
  ["sword", "/items/kinds/weapons"],
  ["bow", "/items/kinds/weapons"],
  ["armor", "/items/kinds/armor"],
  ["bag", "/items/kinds/clothes"],
  ["food", "/items/kinds/food"],
  ["potion", "/items/kinds/potions"],
  ["poison", "/items/kinds/potions"],
  ["staff", "/items/kinds/magic"],
  ["ring", "/items/kinds/jewelry"],
  ["magic", "/spells"],
  ["spell", "/spells"],
  ["damage spell", "/spells"],
  ["monster", "/creatures"],
  ["boss", "/creatures"],
  ["cave entrance", "/places"],
  ["map", "/map"],
  ["faction", "/factions"],
  ["reputation", "/factions"],
  ["quest", "/quests"],
  // Healing, sleep, trade and money.
  ["heal", "/people/zoa"],
  ["how to heal", "/people/zoa"],
  ["how do I heal", "/people/zoa"],
  ["bed", "/people/chasa"],
  ["sleep", "/people/chasa"],
  ["rest", "/people/chasa"],
  ["wait", "/people/chasa"],
  ["sell", `${rulesPath}#money`],
  ["shop", "/people?show=trade"],
  ["merchant", "/people?show=trade"],
  ["trader", "/people?show=trade"],
  ["sell stolen", `${rulesPath}#stolen`],
  ["gold", "/items/diyuul"],
  ["money", `${demoPath}#money`],
  ["money fast", `${demoPath}#money`],
  ["make money", `${demoPath}#money`],
  ["earn money", `${demoPath}#money`],
  // The guide to the Demo.
  ["stuck", demoPath],
  ["start", "/places/katsowa-coastal-cavern"],
  ["beginner", "/places/katsowa-coastal-cavern"],
  ["beach", `${demoPath}#beach`],
  ["gekki's cache", `${demoPath}#beach`],
  ["blue vines", `${demoPath}#blue-vines`],
  ["frost vines", `${demoPath}#blue-vines`],
  ["quick slot", `${demoPath}#slate-and-lockpicks`],
  ["hotkey", `${demoPath}#slate-and-lockpicks`],
  ["equip slate", `${demoPath}#slate-and-lockpicks`],
  ["storage", `${demoPath}#bisawa`],
  ["public storage chest", `${demoPath}#bisawa`],
  ["stash", `${demoPath}#bisawa`],
  ["chest", `${demoPath}#bisawa`],
  ["island", islandsPath],
  ["floating island", islandsPath],
  ["sky island", islandsPath],
  ["fly", islandsPath],
  ["vent", islandsPath],
  ["akaga", `${demoPath}#end`],
  ["early access", "/about#game"],
  ["release date", "/about#game"],
  // Achievements.
  ["achievement", "/achievements"],
  ["island hopper", "/achievements/island-hopper"],
  ["rule breaker", "/achievements/rule-breaker"],
  ["swim", "/achievements/rule-breaker"],
  ["well trained", "/achievements/well-trained"],
  ["civilization at last", `${demoPath}#cave`],
  ["thief", "/achievements/thief"],
  ["a salty snack", `${lantern}#a-salty-snack`],
  ["a gift to the sea", `${lantern}#a-gift-to-the-sea`],
  // Quests with their steps, folds and endings.
  ["lantern", lantern],
  ["jellyfish", lantern],
  ["boat", lantern],
  ["glowing jellyfish", "/items/glowing-cave-jellyfish"],
  ["a crushing end", `${guidePath}#crushing-end`],
  ["crushing end", `${guidePath}#crushing-end`],
  ["endings", guidePath],
  ["all endings", guidePath],
  ["blocked vent", `${guidePath}#vent`],
  ["breath", `${guidePath}#dive-into-the-cave`],
  ["trapdoor", `${guidePath}#store`],
  ["support beam", `${guidePath}#break-the-beam`],
  ["yogek dead", `${guidePath}#hermit-dead`],
  ["end of demo", `${guidePath}#end-of-the-demo`],
  // The rules.
  ["bounty", `${rulesPath}#bounty`],
  ["jail", `${rulesPath}#bounty`],
  ["guard", `${rulesPath}#bounty`],
  ["stolen", `${rulesPath}#stolen`],
  ["pickpocket", `${rulesPath}#pickpocketing`],
  ["xp", `${rulesPath}#levels`],
  ["experience", `${rulesPath}#levels`],
  ["levels", `${rulesPath}#levels`],
  ["level up", `${rulesPath}#levels`],
  ["inventory", `${rulesPath}#levels`],
  ["carry weight", `${rulesPath}#levels`],
  ["skill", "/character"],
  ["spells", "/spells"],
  ["skill too low", `${rulesPath}#skills`],
  ["repair", `${rulesPath}#durability`],
  ["stealth attack", `${rulesPath}#fighting`],
  ["sneak attack", `${rulesPath}#fighting`],
  ["heavy attack", `${rulesPath}#fighting`],
  ["headshot", `${rulesPath}#fighting`],
  ["block", `${rulesPath}#blocking`],
  ["parry", `${rulesPath}#blocking`],
  ["dodge", `${rulesPath}#dodging`],
  ["bleeding", `${rulesPath}#bleeding`],
  ["stun", `${rulesPath}#bleeding`],
  ["red mist", `${rulesPath}#healing`],
  ["healing", `${rulesPath}#healing`],
  ["lockpicking", `${rulesPath}#lockpicking`],
  ["lockpick chance", `${rulesPath}#lockpicking`],
  ["brew", "/items/kinds/ingredients"],
  ["crafting", "/items/kinds/ingredients"],
  ["prices", `${rulesPath}#money`],
  ["trading", `${rulesPath}#money`],
  ["controls", `${rulesPath}#controls`],
  ["keybinds", `${rulesPath}#controls`],
  ["controller", `${rulesPath}#controls`],
  ["save", `${rulesPath}#controls`],
  ["save game", `${rulesPath}#controls`],
  ["quicksave", `${rulesPath}#controls`],
  ["third person", `${rulesPath}#third-person`],
  ["fast travel", `${rulesPath}#fast-travel`],
  // The character.
  ["character", "/character"],
  ["build", "/character"],
  ["mage build", "/character"],
  ["skill points", "/character"],
  ["attribute points", "/character"],
  ["character creation", "/character"],
  ["major skills", "/character"],
  ["race", "/character#race"],
  ["races", "/character#race"],
  ["alchemy", "/character/alchemy"],
  ["speech", "/character/speech"],
  ["persuasion", "/character/speech"],
  ["sneak", "/character/stealth"],
  ["which trait", "/character#traits"],
  ["capitalist", "/character#capitalist"],
  ["vagabond", "/character#vagabond"],
  // Single things.
  ["lockpick", "/items/lockpick"],
  ["torch", "/items/torch"],
  ["dark", "/items/torch"],
  ["night vision", "/items/torch"],
  ["summon", "/spells/summon-javak"],
  ["companion", "/spells/summon-javak"],
  ["stamina", `${rulesPath}#stamina`],
  ["stamina potion", "/items/potion-of-restore-stamina"],
  ["levitation", "/items/potion-of-levitation"],
  ["speed potion", "/items/potion-of-speed"],
  ["vines", "/items/vine-of-chaos"],
  ["kimashi", "/creatures/kimashi"],
  ["how to beat kimashi", "/creatures/kimashi"],
  ["kill kimashi", "/creatures/kimashi"],
  ["wet", "/creatures/red-ogobi"],
  ["treasured ogobi", "/creatures/treasured-ogobi"],
  ["mimic", "/creatures/treasured-ogobi"],
  ["wounded looter", "/people/wounded-looter"],
  ["yogek", "/people/hermit-yogek"],
  ["hermit", "/people/hermit-yogek"],
  ["zoa", "/people/zoa"],
  ["mirk", "/people/mirk"],
  ["delver nisa", "/people/delver-nisa"],
  ["underground preservium", "/places/underground-preservium"],
  // This site.
  ["about", "/about"],
  ["kofi", "/about"],
  ["report a mistake", "/about"],
  // Typos still find a name when nothing fits as it was typed.
  ["kimshi", "/creatures/kimashi"],
  ["how to beat kimshi", "/creatures/kimashi"],
  ["kimashi hart", "/items/kimashi-heart"],
  ["bisava", "/places/bisawa"],
  ["lykin", "/creatures/lyken"],
  // A whole name wins against the words.
  ["shell ring", "/items/shell-ring"],
  ["food store key", "/items/food-store-key"],
];
test.each(searches)("%s leads to %s", (query, first) => {
  expect(find(query)[0]?.url).toBe(first);
});

/** What nothing on the site answers. The window then offers other ways, so no result may pretend to. */
const unanswered = ["respawn", "difficulty", "crash"]; // prettier-ignore
test.each(unanswered)("%s has no result", (query) => {
  expect(find(query)).toEqual([]);
});

test("every address of the search is a page, and every part of one stands on it", async () => {
  const urls = index.entries.flatMap(([url, , , , , others]) =>
    url === null
      ? []
      : [
          url,
          ...others.flatMap(([, part]) => (part ? [`${url.replace(/#.*$/, "")}#${part}`] : [])),
        ],
  );
  const parts = Map.groupBy(
    new Set(urls).values().map((url) => new URL(url, "https://example.org")),
    ({ pathname }) => pathname,
  );
  const missing: string[] = [];
  for (const [path, all] of parts) {
    const html = await readFile(join(build, path === "/" ? "index.html" : `${path}.html`), "utf8");
    for (const { hash } of all)
      if (hash && !html.includes(`id="${hash.slice(1)}"`)) missing.push(path + hash);
  }
  expect(missing).toEqual([]);
});

test("every page that has words of its own is still there", () => {
  const known = new Set(index.entries.flatMap(([url, , , , , others]) => [url, ...others.map(([, part]) => `${url?.replace(/#.*$/, "")}#${part}`)])); // prettier-ignore
  expect(Object.keys(pageWords).filter((url) => !known.has(url))).toEqual([]);
});

test("a word that the site knows is no typo of another one", () => {
  const names = (query: string) => find(query).map(({ name }) => name);
  expect(names("boat").filter((name) => /Bolt|Boots|Bottle/.test(name))).toEqual([]);
  expect(names("dark")).toEqual(["Torch"]);
});

test("a similar spelling is no result beside a word that fits", () => {
  const names = (query: string) => find(query).map(({ name }) => name);
  expect(names("sell")).toEqual(["Trading", "Merchants", "Stolen items"]);
  const healing = names("heal");
  expect(healing.slice(0, 2)).toEqual(["Zoa", "Potion of Lesser Restore Health"]);
  // Food that restores health may follow, but no head and no heart.
  expect(healing.filter((name) => /\b(?:Head|Heart|Helmet)\b/.test(name))).toEqual([]);
});
