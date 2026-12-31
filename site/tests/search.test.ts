// The words that players type, against the search of the finished public site. `bun run build` makes it.
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { expect, test } from "bun:test";
import type { CreationDocument } from "../../pipeline/src/publish/document.ts";
import {
  type Entry,
  grouped,
  type Result,
  searcher,
  type SearchIndex,
  UNOBTAINABLE,
} from "../src/lib/full/search.ts";
import { pageWords } from "../src/lib/full/searchlists.ts";
import { demoRoute, guidePath, rulesRoute } from "../src/lib/site.ts";
import { fullBuild } from "../playwright.config.ts";
import { cavernPath, islandsPath } from "../src/lib/guide/islands.ts";

const build = join(import.meta.dirname, "../build");
const index = JSON.parse(await readFile(join(build, "search.json"), "utf8")) as SearchIndex;
const find = searcher(index);

const lantern = "/quests/a-lantern-for-the-sea";
/** For each page and part what a player types who looks for it. The answer has to stand among the first three. */
const searches: [query: string, address: string][] = [
  // Lists of things.
  ["weapon", "/items/kinds/weapons"],
  ["two handed sword", "/items/kinds/weapons?slot=Both%20hands"],
  ["one-handed", "/items/kinds/weapons?slot=One%20hand"],
  ["armor", "/items/kinds/armor"],
  ["bag", "/items/kinds/clothes"],
  ["food", "/items/kinds/food"],
  ["potion", "/items/kinds/potions"],
  ["poison", `${rulesRoute}#poison`],
  ["staff", "/items/kinds/magic"],
  ["ring", "/items/kinds/jewelry"],
  ["magic", "/spells"],
  ["monster", "/creatures"],
  ["cave entrance", "/places"],
  ["map", "/map"],
  ["faction", "/factions"],
  ["quest", "/quests"],
  // Healing, sleep, trade and money.
  ["heal", "/people/zoa"],
  ["bed", "/people/chasa"],
  ["bisawa inn", "/people/chasa"],
  ["steam deck", `${rulesRoute}#controller`],
  ["sell", `${rulesRoute}#money`],
  ["shop", "/people?show=trade"],
  ["sell stolen", `${rulesRoute}#stolen`],
  ["gold", "/items/diyuul"],
  ["money", `${demoRoute}#money`],
  // The guide to the Demo.
  ["stuck", demoRoute],
  ["start", "/places/katsowa-coastal-cavern"],
  ["beach", `${demoRoute}#beach`],
  ["blue vines", `${demoRoute}#blue-vines`],
  ["quick slot", `${demoRoute}#slate-and-lockpicks`],
  ["storage", `${demoRoute}#bisawa`],
  ["island", islandsPath],
  ["strange cavern", cavernPath],
  ["akaga", `${demoRoute}#end`],
  ["early access", "/about#game"],
  // Achievements.
  ["achievement", "/achievements"],
  ["island hopper", "/achievements/island-hopper"],
  ["rule breaker", "/achievements/rule-breaker"],
  ["well trained", "/achievements/well-trained"],
  ["civilization at last", `${demoRoute}#cave`],
  ["thief", "/achievements/thief"],
  ["a salty snack", `${lantern}#a-salty-snack`],
  ["a gift to the sea", `${lantern}#a-gift-to-the-sea`],
  // Quests with their steps, folds and endings.
  ["lantern", lantern],
  ["glowing jellyfish", "/items/glowing-cave-jellyfish"],
  ["big monster blocking road", "/creatures/giant-creature"],
  ["blocking", "/game-mechanics#blocking"],
  ["invisible", "/spells/invisibility"],
  ["arrows", "/items/shell-arrow"],
  ["key bindings", "/game-mechanics#controls"],
  ["mana regen", "/game-mechanics#mana"],
  ["a crushing end", `${guidePath}#crushing-end`],
  ["endings", guidePath],
  ["blocked vent", `${guidePath}#vent`],
  ["breath", `${rulesRoute}#breath`],
  ["fall damage", `${rulesRoute}#falling`],
  ["sprint", `${rulesRoute}#moving`],
  ["whirlpool", `${rulesRoute}#whirlpools`],
  ["weapon types", `${rulesRoute}#weapons`],
  ["dash", `${rulesRoute}#daggers`],
  ["dialogue xp", `${rulesRoute}#replies`],
  ["trapdoor", `${guidePath}#store`],
  ["support beam", `${guidePath}#break-the-beam`],
  ["yogek dead", `${guidePath}#hermit-dead`],
  ["end of demo", `${guidePath}#end-of-the-demo`],
  // What players call things on the Discord.
  ["wooden guy", "/creatures/kimashi"],
  ["angry anemone", "/creatures/coratiba"],
  ["turret mushrooms", "/creatures/hollow-horn"],
  ["mimic crab", "/creatures/treasured-ogobi"],
  ["coral forest", "/places/sinang-hollow"],
  ["key", "/items/kinds/keys"],
  // The rules.
  ["rest", `${rulesRoute}#resting`],
  ["too dark", `${rulesRoute}#night`],
  ["brightness", `${rulesRoute}#brightness`],
  ["respawn", `${rulesRoute}#respawning`],
  ["what happens when i die", `${rulesRoute}#controls`],
  ["keep my save", `${rulesRoute}#saves`],
  ["sneaking up on enemies", `${rulesRoute}#sneaking`],
  ["moon door", `${rulesRoute}#moon`],
  ["bounty", `${rulesRoute}#bounty`],
  ["pickpocket", `${rulesRoute}#pickpocketing`],
  ["xp", `${rulesRoute}#levels`],
  ["skill", "/character"],
  ["skill too low", `${rulesRoute}#skills`],
  ["repair", `${rulesRoute}#durability`],
  ["stealth attack", `${rulesRoute}#unnoticed`],
  ["heavy attack", `${rulesRoute}#fighting`],
  ["block", `${rulesRoute}#blocking`],
  ["dodge", `${rulesRoute}#dodging`],
  ["bleeding", `${rulesRoute}#bleeding`],
  ["stun", `${rulesRoute}#stunned`],
  ["dirty", `${rulesRoute}#dirty`],
  ["slow", `${rulesRoute}#overburdened`],
  ["exhausted", `${rulesRoute}#exhausted`],
  ["status effects", `${rulesRoute}#effects`],
  ["red mist", `${rulesRoute}#healing`],
  ["lockpicking", `${rulesRoute}#lockpicking`],
  ["brew", "/items/kinds/ingredients"],
  ["third person", `${rulesRoute}#third-person`],
  ["fast travel", `${rulesRoute}#fast-travel`],
  // The character.
  ["race", "/character#race"],
  ["alchemy", "/character/alchemy"],
  ["speech", "/character/speech"],
  ["sneak", "/character/stealth"],
  ["which trait", "/character#traits"],
  ["capitalist", "/character#capitalist"],
  ["vagabond", "/character#vagabond"],
  // Single things.
  ["lockpick", "/items/lockpick"],
  ["torch", "/items/torch"],
  ["night vision", `${rulesRoute}#night-eye`],
  ["summon", "/spells/summon-javak"],
  ["stamina", `${rulesRoute}#stamina`],
  ["stamina potion", "/items/potion-of-restore-stamina"],
  ["levitation", "/items/potion-of-levitation"],
  ["speed potion", "/items/potion-of-speed"],
  ["vines", "/items/vine-of-chaos"],
  ["wet", `${rulesRoute}#wet`],
  ["burning dunokuno", "/creatures/dunokuno"],
  ["wounded looter", "/people/wounded-looter"],
  ["yogek", "/people/hermit-yogek"],
  ["mirk", "/people/mirk"],
  ["delver nisa", "/people/delver-nisa"],
  ["underground preservium", "/places/underground-preservium"],
  // This site.
  ["about", "/about"],
  // What the game calls otherwise, or what stands only in a text.
  ["archer", "/character/marksman"],
  ["serenity flower", "/items/blossom-of-serenity"],
  ["pet the creature", "/character#apothecary"],
  ["restock", `${rulesRoute}#selling`],
  // Questions from the forum, Reddit and YouTube, as players wrote them.
  ["the hermit is dead", `${guidePath}#hermit-dead`],
  ["does demo progression carry over", `${rulesRoute}#saves`],
  ["minimum stat checks", "/character#attributes"],
  ["start as a mage", "/spells"],
  ["how long do summons last", "/spells/summon-javak"],
  ["necromancy", "/spells/raise-dead"],
  ["chest above cave entrance", "/places/katsowa-coastal-cavern#before-2"],
  ["is it playable on steam deck", `${rulesRoute}#controller`],
  ["does this have spears", `${rulesRoute}#weapons`],
  ["what is in the new demo", "/about#game"],
  ["how long is the demo", "/about#game"],
  ["play as a human", "/character#race"],
  ["learn spells", `${rulesRoute}#spells`],
  ["do enemies level with me", `${rulesRoute}#levels`],
  ["does skill affect hit chance", `${rulesRoute}#fighting`],
  ["followers", "/spells/summon-javak"],
  ["dead body blocks the way", `${rulesRoute}#respawning`],
  ["sell one item", `${rulesRoute}#stacks`],
];
test.each(searches)("%s leads to %s", (query, address) => {
  expect(find(query, 3).map(({ url }) => url)).toContain(address);
});

/** What has to come first: a name in spite of a typo when nothing fits as it was typed, and a whole name. */
const names: [query: string, first: string][] = [
  ["kimshi", "/creatures/kimashi"],
  ["how to beat kimshi", "/creatures/kimashi"],
  ["kimashi hart", "/items/kimashi-heart"],
  ["bisava", "/places/bisawa"],
  ["lykin", "/creatures/lyken"],
  ["shell ring", "/items/shell-ring"],
  ["food store key", "/items/food-store-key"],
];
test.each(names)("%s names %s", (query, first) => {
  expect(find(query)[0]?.url).toBe(first);
});

/** What nothing on the site answers. The window then offers other ways, so no result may pretend to. */
const unanswered = ["difficulty", "crash", "undead", "lighthouse"]; // prettier-ignore
test.each(unanswered)("%s has no result", (query) => {
  expect(find(query)).toEqual([]);
});

test("an item stands before its versions, each with the place where a player gets it", () => {
  const [item, ...versions] = find("levitation potion");
  expect(item!.url).toBe("/items/potion-of-levitation");
  const standard = versions.find(({ url }) => url === "/items/potion-of-levitation#standard");
  expect(standard!.place).toContain("Treasured Ogobi");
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

test("a word from the name of a quest finds the quest and not one of its steps", () => {
  const steps: [string, string, string][] = [["Get the Glimmer Lens", "step-3", "Step 3"]];
  const entries: SearchIndex["entries"] = [
    ["/items/glimmer-lens", "Glimmer Lens", 0, -1, "", []],
    ["/quests/below-the-glimmers-glow", "Below the Glimmer's Glow", 1, -1, "", steps],
  ];
  const search = searcher({ kinds: ["Item", "Quest"], icons: [], entries });
  expect(search("glimmer").map(({ name }) => name)).toEqual([
    "Below the Glimmer's Glow",
    "Glimmer Lens",
  ]);
  expect(search("get glimmer lens").map(({ url }) => url)).toContain("/quests/below-the-glimmers-glow#step-3"); // prettier-ignore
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

test("the word for a kind of weapon finds the names that end with it, and no password", () => {
  const entries: Entry[] = ["Password", "Pickaxe", "Bowl", "Greatsword", "Greataxe", "Longbow"].map((name) => [`/items/${name.toLowerCase()}`, name, 0, -1, "", []]); // prettier-ignore
  const search = searcher({ kinds: ["Item"], icons: [], entries });
  const names = (query: string) => search(query).map(({ name }) => name);
  expect(names("sword")).toEqual(["Greatsword"]);
  expect(names("axe")).toEqual(["Greataxe"]);
  expect(names("bow")[0]).toBe("Longbow");
});

test("a passage finds its book, which comes after the names that fit until a sentence is remembered", () => {
  const entries: Entry[] = [
    ["/places/temple", "Mountain Temple", 0, -1, "", []],
    ["/spells/ship", "Ship", 0, -1, "", []],
    ["/items/log", "Captain's Log", 0, -1, "", [], "", "", 0, "mountain temple gave our ship crew deserved rest"],
  ]; // prettier-ignore
  const search = searcher({ kinds: [""], icons: [], entries });
  const names = (query: string) => search(query).map(({ name }) => name);
  expect(names("mountain temple")).toEqual(["Mountain Temple", "Captain's Log"]);
  expect(names("gave the crew of our ship a deserved rest")[0]).toBe("Captain's Log");
  expect(names("crew")).toEqual([]);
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

test("the search gives away no outcome of a quest that the reader hasn't named", () => {
  const quest: SearchIndex["entries"][number] = ["/quests/a-lamp", "A Lamp", 0, -1, "Westford", [
    ["Light the lamp", "step-1", "A Lamp, step 1", "", ""],
    ["Bo dies", "bo-dies", "A Lamp", "", "", "outcome"],
    ["The Fire", "the-fire", "A Lamp", "", "", "outcome"],
    ["A Quiet Night", "a-quiet-night", "A Lamp", "", "", "outcome"],
    ["Bo is dead", "bo-is-dead", "A Lamp", "", "the people of westford", "problem"],
  ]]; // prettier-ignore
  const look = searcher({ kinds: ["Quest", "Person"], icons: [], entries: [quest, ["/people/bo", "Bo", 1, -1, "Westford", []]] }); // prettier-ignore
  const names = (query: string) => look(query).map(({ name }) => name);
  for (const query of ["die", "dies", "dead", "will bo dies", "quests westford"]) {
    expect(names(query), query).not.toContain("Bo dies");
    expect(names(query), query).not.toContain("Bo is dead");
  }
  expect(names("bo")).toEqual(["Bo"]);
  expect(names("Bo dies")[0]).toBe("Bo dies");
  expect(names("fire")).not.toContain("The Fire");
  expect(names("quiet")).not.toContain("A Quiet Night");
  expect(names("quiet night")).toEqual(["A Quiet Night"]);
  expect(names("bo dead")).toContain("Bo is dead");
  expect(names("light lamp")).toContain("Light the lamp");
});

test("the quests of a town or a region are found by its name, on the part of its page", async () => {
  const full = join(import.meta.dirname, "..", fullBuild);
  const look = searcher(JSON.parse(await readFile(join(full, "search.json"), "utf8")) as SearchIndex); // prettier-ignore
  for (const [query, address] of [
    ["quests zorbleton", "zorbleton"],
    ["invented fens quests", "invented-fens"],
  ] as const) {
    expect(look(query)[0]?.url).toBe(`/places/${address}#quests`);
    expect(await readFile(join(full, "places", `${address}.html`), "utf8")).toContain(
      'id="quests"',
    );
  }
});

test("all results stand by the kind of their pages, the kind of the best one first", () => {
  const result = (url: string | null, kind: string): Result => ({ url, name: `${url}`, kind, icon: null, place: "", isObtainable: true }); // prettier-ignore
  const [snorf, list, hat, quest, blatt] = [
    result("/people/snorf", "Person"),
    result("/items/kinds/hats", "List of items"),
    result("/items/hat", "Clothing"),
    result(null, "Quest"),
    result("/people/blatt", "Person"),
  ] as const;
  expect(grouped([snorf, list, hat, quest, blatt])).toEqual([
    { title: "People", results: [snorf, blatt] },
    { title: "Lists", results: [list] },
    { title: "Items", results: [hat] },
    { title: "Quests", results: [quest] },
  ]);
});

test("what nobody can get comes after everything else that a query finds", () => {
  const entry = (name: string, effort = 1): Entry => [`/items/${name}`, name, 0, -1, "", [], "", "", effort]; // prettier-ignore
  const find = searcher({
    kinds: ["Slate"],
    icons: [],
    entries: [entry("Dusk", UNOBTAINABLE), entry("Slate of Dusk", 2), entry("Duskroot")],
  });
  const found = find("dusk");
  expect(found.map(({ name }) => name)).toEqual(["Slate of Dusk", "Duskroot", "Dusk"]);
  expect(
    grouped(found)
      .at(-1)!
      .results.map(({ name }) => name),
  ).toEqual(["Dusk"]);
});
