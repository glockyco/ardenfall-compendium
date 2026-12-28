// The words that players type, against the search of the finished public site. `bun run build` makes it.
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { expect, test } from "bun:test";
import type { CreationDocument } from "../../pipeline/src/publish/document.ts";
import { searcher, type SearchIndex } from "../src/lib/full/search.ts";
import { pageWords } from "../src/lib/full/searchlists.ts";
import { demoRoute, guidePath, rulesRoute } from "../src/lib/site.ts";
import { cavernPath, islandsPath } from "../src/lib/guide/islands.ts";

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
  ["poison", `${rulesRoute}#poison`],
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
  ["sell", `${rulesRoute}#money`],
  ["shop", "/people?show=trade"],
  ["merchant", "/people?show=trade"],
  ["trader", "/people?show=trade"],
  ["sell stolen", `${rulesRoute}#stolen`],
  ["gold", "/items/diyuul"],
  ["money", `${demoRoute}#money`],
  ["money fast", `${demoRoute}#money`],
  ["make money", `${demoRoute}#money`],
  ["earn money", `${demoRoute}#money`],
  // The guide to the Demo.
  ["stuck", demoRoute],
  ["start", "/places/katsowa-coastal-cavern"],
  ["beginner", "/places/katsowa-coastal-cavern"],
  ["beach", `${demoRoute}#beach`],
  ["gekki's cache", `${demoRoute}#beach`],
  ["blue vines", `${demoRoute}#blue-vines`],
  ["frost vines", `${demoRoute}#blue-vines`],
  ["quick slot", `${demoRoute}#slate-and-lockpicks`],
  ["hotkey", `${demoRoute}#slate-and-lockpicks`],
  ["equip slate", `${demoRoute}#slate-and-lockpicks`],
  ["storage", `${demoRoute}#bisawa`],
  ["public storage chest", `${demoRoute}#bisawa`],
  ["stash", `${demoRoute}#bisawa`],
  ["chest", `${demoRoute}#bisawa`],
  ["island", islandsPath],
  ["strange cavern", cavernPath],
  ["hidden cave", cavernPath],
  ["floating island", islandsPath],
  ["sky island", islandsPath],
  ["fly", islandsPath],
  ["vent", islandsPath],
  ["akaga", `${demoRoute}#end`],
  ["early access", "/about#game"],
  ["release date", "/about#game"],
  // Achievements.
  ["achievement", "/achievements"],
  ["island hopper", "/achievements/island-hopper"],
  ["rule breaker", "/achievements/rule-breaker"],
  ["swim", "/achievements/rule-breaker"],
  ["well trained", "/achievements/well-trained"],
  ["civilization at last", `${demoRoute}#cave`],
  ["thief", "/achievements/thief"],
  ["a salty snack", `${lantern}#a-salty-snack`],
  ["a gift to the sea", `${lantern}#a-gift-to-the-sea`],
  // Quests with their steps, folds and endings.
  ["lantern", lantern],
  ["jellyfish", lantern],
  ["boat", lantern],
  ["glowing jellyfish", "/items/glowing-cave-jellyfish"],
  ["big monster blocking road", "/creatures/giant-creature"],
  ["blocking", "/game-mechanics#blocking"],
  ["invisible", "/spells/invisibility"],
  ["arrows", "/items/shell-arrow"],
  ["key bindings", "/game-mechanics#controls"],
  ["mana regen", "/game-mechanics#mana"],
  ["a crushing end", `${guidePath}#crushing-end`],
  ["crushing end", `${guidePath}#crushing-end`],
  ["endings", guidePath],
  ["all endings", guidePath],
  ["blocked vent", `${guidePath}#vent`],
  ["breath", `${rulesRoute}#breath`],
  ["drowning", `${rulesRoute}#breath`],
  ["fall damage", `${rulesRoute}#falling`],
  ["sprint", `${rulesRoute}#moving`],
  ["whirlpool", `${rulesRoute}#whirlpools`],
  ["weapon types", `${rulesRoute}#weapons`],
  ["attack speed", `${rulesRoute}#weapons`],
  ["dash", `${rulesRoute}#daggers`],
  ["dialogue xp", `${rulesRoute}#replies`],
  ["trapdoor", `${guidePath}#store`],
  ["support beam", `${guidePath}#break-the-beam`],
  ["yogek dead", `${guidePath}#hermit-dead`],
  ["end of demo", `${guidePath}#end-of-the-demo`],
  // What players call things on the Discord.
  ["catfish", "/creatures/giant-creature"],
  ["wooden guy", "/creatures/kimashi"],
  ["angry anemone", "/creatures/coratiba"],
  ["turret mushrooms", "/creatures/hollow-horn"],
  ["mimic crab", "/creatures/treasured-ogobi"],
  ["coral forest", "/places/sinang-hollow"],
  ["enemies", "/creatures"],
  ["hotbar", `${demoRoute}#slate-and-lockpicks`],
  ["community chest", `${demoRoute}#bisawa`],
  ["invisible wall", `${demoRoute}#end`],
  ["key", "/items/kinds/keys"],
  // The rules.
  ["rest", `${rulesRoute}#resting`],
  ["wait", `${rulesRoute}#resting`],
  ["too dark", `${rulesRoute}#night`],
  ["brightness", `${rulesRoute}#brightness`],
  ["respawn", `${rulesRoute}#respawning`],
  ["do enemies respawn", `${rulesRoute}#respawning`],
  ["what happens when i die", `${rulesRoute}#controls`],
  ["keep my save", `${rulesRoute}#saves`],
  ["sneaking up on enemies", `${rulesRoute}#sneaking`],
  ["moon door", `${rulesRoute}#moon`],
  ["bounty", `${rulesRoute}#bounty`],
  ["jail", `${rulesRoute}#bounty`],
  ["guard", `${rulesRoute}#bounty`],
  ["stolen", `${rulesRoute}#stolen`],
  ["pickpocket", `${rulesRoute}#pickpocketing`],
  ["xp", `${rulesRoute}#levels`],
  ["experience", `${rulesRoute}#levels`],
  ["levels", `${rulesRoute}#levels`],
  ["level up", `${rulesRoute}#levels`],
  ["inventory", `${rulesRoute}#levels`],
  ["carry weight", `${rulesRoute}#levels`],
  ["skill", "/character"],
  ["spells", "/spells"],
  ["skill too low", `${rulesRoute}#skills`],
  ["repair", `${rulesRoute}#durability`],
  ["stealth attack", `${rulesRoute}#unnoticed`],
  ["sneak attack", `${rulesRoute}#unnoticed`],
  ["heavy attack", `${rulesRoute}#fighting`],
  ["headshot", `${rulesRoute}#fighting`],
  ["block", `${rulesRoute}#blocking`],
  ["parry", `${rulesRoute}#blocking`],
  ["dodge", `${rulesRoute}#dodging`],
  ["bleeding", `${rulesRoute}#bleeding`],
  ["stun", `${rulesRoute}#stunned`],
  ["dirty", `${rulesRoute}#dirty`],
  ["slow", `${rulesRoute}#overburdened`],
  ["exhausted", `${rulesRoute}#exhausted`],
  ["status effects", `${rulesRoute}#effects`],
  ["red mist", `${rulesRoute}#healing`],
  ["healing", `${rulesRoute}#healing`],
  ["lockpicking", `${rulesRoute}#lockpicking`],
  ["lockpick chance", `${rulesRoute}#lockpicking`],
  ["brew", "/items/kinds/ingredients"],
  ["crafting", "/items/kinds/ingredients"],
  ["prices", `${rulesRoute}#money`],
  ["trading", `${rulesRoute}#money`],
  ["controls", `${rulesRoute}#controls`],
  ["keybinds", `${rulesRoute}#controls`],
  ["controller", `${rulesRoute}#controls`],
  ["save", `${rulesRoute}#controls`],
  ["save game", `${rulesRoute}#controls`],
  ["quicksave", `${rulesRoute}#controls`],
  ["third person", `${rulesRoute}#third-person`],
  ["fast travel", `${rulesRoute}#fast-travel`],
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
  ["dark", `${rulesRoute}#night`],
  ["night vision", `${rulesRoute}#night-eye`],
  ["summon", "/spells/summon-javak"],
  ["companion", "/spells/summon-javak"],
  ["stamina", `${rulesRoute}#stamina`],
  ["stamina potion", "/items/potion-of-restore-stamina"],
  ["levitation", "/items/potion-of-levitation"],
  ["speed potion", "/items/potion-of-speed"],
  ["vines", "/items/vine-of-chaos"],
  ["kimashi", "/creatures/kimashi"],
  ["how to beat kimashi", "/creatures/kimashi"],
  ["kill kimashi", "/creatures/kimashi"],
  ["wet", `${rulesRoute}#wet`],
  ["treasured ogobi", "/creatures/treasured-ogobi"],
  ["mimic", "/creatures/treasured-ogobi"],
  ["enforced treasured ogobi", "/creatures/treasured-ogobi"],
  ["burning dunokuno", "/creatures/dunokuno"],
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
  // What the game calls otherwise, or what stands only in a text.
  ["class", "/character"],
  ["archer", "/character/marksman"],
  ["spear", "/items/kinds/weapons"],
  ["critical", "/items/kinds/weapons"],
  ["cook", "/items/kinds/food"],
  ["recipe", "/items/kinds/ingredients"],
  ["loot", "/places"],
  ["quest list", "/quests"],
  ["release", "/about#game"],
  ["discord", "/about"],
  ["pass", "/creatures/giant-creature"],
  ["whale", "/creatures/giant-creature"],
  ["big fish", "/creatures/giant-creature"],
  ["serenity flower", "/items/blossom-of-serenity"],
  ["corrupted lands", "/items/vine-of-chaos"],
  ["bedroll", "/people/chasa"],
  ["pet", "/spells/summon-javak"],
  ["pet the creature", "/character#apothecary"],
  ["pay bounty", `${rulesRoute}#bounty`],
  ["restock", `${rulesRoute}#selling`],
  ["savegame", `${rulesRoute}#controls`],
  ["encumbered", `${rulesRoute}#overburdened`],
  ["overweight", `${rulesRoute}#levels`],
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
const unanswered = ["difficulty", "crash", "undead", "necromancy", "lighthouse", "steam deck"]; // prettier-ignore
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

test("of equal results, what a merchant always has comes before what lies only in one spot", () => {
  // Nothing is as useful to someone who types "potion" as the one that heals.
  const potions = find("potion").map(({ url }) => url);
  expect(potions.indexOf("/items/potion-of-restore-health")).toBeWithin(1, 4);
});

test("a thing that takes points leads to its place and to the page of its attribute", async () => {
  const file = join(import.meta.dirname, "../demo/creation.json");
  const { openings } = JSON.parse(await readFile(file, "utf8")) as CreationDocument;
  const things = openings.flatMap(({ stat, rewards }) => rewards.filter(({ kind }) => kind === "object").map((reward) => ({ ...reward, stat }))); // prettier-ignore
  // A name of one word, such as "Vent", belongs to other things too.
  const named = things.filter(({ text }) => text.includes(" "));
  expect(named.length).toBeGreaterThan(0);
  for (const { text, stat, places } of named) {
    const found = find(text).map(({ url }) => url);
    for (const { address } of places) expect(found).toContain(`/places/${address}`);
    expect(found).toContain(`/character/${stat}`);
  }
});

test("a part of a word counts only when nothing else fits", () => {
  expect(
    find("ring")
      .filter(({ name }) => !/\brings?\b/i.test(name))
      .map(({ url }) => url),
  ).toEqual(["/items/kinds/jewelry"]);
  const [longest] = index.entries
    .flatMap(([url, name]) => (url && !name.includes(" ") ? [name] : []))
    .toSorted((a, b) => b.length - a.length);
  // Nothing else holds so many letters of it in a row.
  expect(find(longest!.slice(1, -1)).map(({ name }) => name)).toContain(longest!);
});

test("a word that the site knows is no typo of another one", () => {
  const names = (query: string) => find(query).map(({ name }) => name);
  expect(names("boat").filter((name) => /Bolt|Boots|Bottle/.test(name))).toEqual([]);
  expect(names("dark")).toEqual(["Day and night", "Torch"]);
});

test("a similar spelling is no result beside a word that fits", () => {
  const names = (query: string) => find(query).map(({ name }) => name);
  expect(names("sell")).toEqual(["Trading", "Merchants", "Stolen items"]);
  const healing = names("heal");
  expect(healing[0]).toBe("Zoa");
  expect(healing[1]).toMatch(/Restore Health$/);
  // Food that restores health may follow, but no head and no heart.
  expect(healing.filter((name) => /\b(?:Head|Heart|Helmet)\b/.test(name))).toEqual([]);
});
