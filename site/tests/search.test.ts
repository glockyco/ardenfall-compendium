// What the search answers. Each rule has invented entries. The finished sites show that the words of the pages reach it.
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
import { rulesRoute } from "../src/lib/site.ts";
import { fullBuild } from "../playwright.config.ts";
import { some } from "./pages.ts";

const site = join(import.meta.dirname, "..");
const indexOf = async (build: string) =>
  JSON.parse(await readFile(join(site, build, "search.json"), "utf8")) as SearchIndex;
const publicIndex = await indexOf("build");
const fullIndex = await indexOf(fullBuild);
const find = searcher(fullIndex);

/** The names that a query finds among items with these names, or among whole entries. */
function namesAmong(...all: (string | Entry)[]) {
  const entries = all.map((one): Entry => typeof one === "string" ? [`/items/${one.toLowerCase().replaceAll(" ", "-")}`, one, 0, -1, "", []] : one); // prettier-ignore
  const search = searcher({ kinds: ["Item"], icons: [], entries });
  return (query: string) => search(query).map(({ name }) => name);
}

/** What players type who don't know the names of the game. The answer has to stand among the first results. */
test.each([
  ["two handed sword", "/items/kinds/weapons?slot=Both%20hands"],
  ["armour", "/items/kinds/armor"],
  ["monster", "/creatures"],
  ["shop", "/people?show=trade"],
  ["quest", "/quests"],
  ["which trait", "/character#traits"],
  ["how to save", `${rulesRoute}#saving`],
  ["death", `${rulesRoute}#saving`],
  ["respec", `${rulesRoute}#respec`],
  ["damage formula", `${rulesRoute}#fighting`],
  ["locked chest", `${rulesRoute}#lockpicking`],
  ["steam deck", `${rulesRoute}#steam-deck`],
  ["fast travel", `${rulesRoute}#travel`],
])("%s leads to %s", (query, address) => {
  expect(find(query, 4).map(({ url }) => url)).toContain(address);
});

test.each([
  ["real", publicIndex],
  ["invented", fullIndex],
])("every page of the %s site is found by its name", (_, index) => {
  const search = searcher(index);
  const lost = some("entry", index.entries).filter(([url, name]) => url !== null && !search(name).some((one) => one.url === url)); // prettier-ignore
  expect(lost.map(([url, name]) => `${name} doesn't find ${url}`)).toEqual([]);
});

test("every page that has search words of its own is still there", () => {
  const known = new Set(publicIndex.entries.flatMap(([url, , , , , others]) => [url, ...others.map(([, part]) => `${url?.replace(/#.*$/, "")}#${part}`)])); // prettier-ignore
  expect(Object.keys(pageWords).filter((url) => !known.has(url))).toEqual([]);
});

test("a name is found in spite of a typo and of the words around it", () => {
  const names = namesAmong("Snorfblatt", "Snorfblatt Heart", "Gander Axe");
  expect(names("snorfblat")[0]).toBe("Snorfblatt");
  expect(names("snrofblatt hart")[0]).toBe("Snorfblatt Heart");
  expect(names("how to beat snorfblatt")[0]).toBe("Snorfblatt");
});

test("a word that something has is no typo of another one, and a word that nothing has finds nothing", () => {
  const names = namesAmong("Boat", "Bolt", "Bottle", "Crushing Press");
  expect(names("boat")).toEqual(["Boat"]);
  expect(names("crash")).toEqual([]);
  // The typo in one word doesn't loosen the other one.
  expect(namesAmong("Boat", "Bolt Heart")("hart boat")[0]).toBe("Boat");
});

test("a word of the same meaning finds a name, and one that only looks alike doesn't", () => {
  expect(namesAmong("Stave of Wobbling", "Hat")("wand")).toEqual(["Stave of Wobbling"]);
  const names = namesAmong(["/spells", "List", 0, -1, "", [], "spell"]);
  expect(names("spell")).toEqual(["List"]);
  expect(names("sell")).toEqual([]);
});

test("a part of a word counts only when nothing else fits", () => {
  const names = namesAmong("Shell Ring", "Spring Water");
  expect(names("ring")).toEqual(["Shell Ring"]);
  expect(names("prin")).toEqual(["Spring Water"]);
  // Three letters stand in too many words to say anything.
  expect(names("pri")).toEqual([]);
});

test("an item stands before its versions, each with its own place", () => {
  const entry: Entry = ["/items/draught", "Draught", 0, -1, "Westford", [["Greater Draught", "greater", "Old Cellar"]]]; // prettier-ignore
  const search = searcher({ kinds: ["Potion"], icons: [], entries: [entry] });
  expect(search("draught").map(({ url, place }) => [url, place])).toEqual([
    ["/items/draught", "Westford"],
    ["/items/draught#greater", "Old Cellar"],
  ]);
});

test("of equal results, what a merchant always has comes before what lies only in one spot", () => {
  const potion = (name: string, effort: number): Entry => [`/items/${name}`, `Potion of ${name}`, 0, -1, "", [], "", "", effort]; // prettier-ignore
  const names = namesAmong(potion("Ash", 3), potion("Moss", 0), potion("Fog", 2));
  expect(names("potion")).toEqual(["Potion of Moss", "Potion of Fog", "Potion of Ash"]);
});

test("a word from the name of a quest finds the quest and not one of its steps", () => {
  const steps: Entry[5] = [["Get the Glimmer Lens", "step-3", "Step 3"]];
  const names = namesAmong("Glimmer Lens", ["/quests/below", "Below the Glimmer's Glow", 0, -1, "", steps]); // prettier-ignore
  expect(names("glimmer")).toEqual(["Below the Glimmer's Glow", "Glimmer Lens"]);
  expect(names("get glimmer lens")).toContain("Get the Glimmer Lens");
});

test("a thing that takes points leads to its place and to the page of its attribute", async () => {
  const file = join(import.meta.dirname, "full/documents/creation.json");
  const { openings } = JSON.parse(await readFile(file, "utf8")) as CreationDocument;
  const things = openings.flatMap(({ stat, rewards }) => rewards.filter(({ kind }) => kind === "object").map((reward) => ({ ...reward, stat }))); // prettier-ignore
  for (const { text, stat, places } of some("thing that takes points", things)) {
    const found = find(text).map(({ url }) => url);
    for (const { address } of places) expect(found).toContain(`/places/${address}`);
    expect(found).toContain(`/character/${stat}`);
  }
});

test("a name comes before the question about lore that holds it, and before a thing that belongs to them", () => {
  const names = namesAmong(
    ["/lore/war", "Was the War Lost?", 0, -1, "", [], "quill"],
    "Quill's Hat",
    ["/people/odo-quill", "Odo Quill", 0, -1, "Westford", []],
    ["/quests/a-lamp", "A Lamp", 0, -1, "Westford", [["Talk to Quill", "step-1", "A Lamp, step 1"]]], // prettier-ignore
  );
  expect(names("quill")).toEqual([
    "Odo Quill",
    "Quill's Hat",
    "Talk to Quill",
    "Was the War Lost?",
  ]);
  expect(names("war")).toEqual(["Was the War Lost?"]);
});

test("a name with all of the words comes before a name with one of them in a place with the other", () => {
  const names = namesAmong(
    ["/items/moss", "Moss", 0, -1, "Old Temple", []],
    ["/items/fern", "Fern Moss", 0, -1, "Old Temple", []],
    ["/places/temple", "Zorbly Temple of the Moss", 0, -1, "", []],
  );
  expect(names("temple of the moss")[0]).toBe("Zorbly Temple of the Moss");
});

test("the word for a kind of weapon finds the names that end with it, and no password", () => {
  const names = namesAmong("Password", "Pickaxe", "Bowl", "Greatsword", "Greataxe", "Longbow");
  expect(names("sword")).toEqual(["Greatsword"]);
  expect(names("axe")).toEqual(["Greataxe"]);
  expect(names("bow")[0]).toBe("Longbow");
});

test("a passage finds its book, which comes after the names that fit until a sentence is remembered", () => {
  const names = namesAmong("Mountain Temple", "Ship", ["/items/log", "Captain's Log", 0, -1, "", [], "", "", 0, "mountain temple gave our ship crew deserved rest"]); // prettier-ignore
  expect(names("mountain temple")).toEqual(["Mountain Temple", "Captain's Log"]);
  expect(names("gave the crew of our ship a deserved rest")[0]).toBe("Captain's Log");
  expect(names("crew")).toEqual([]);
});

test("the search gives away no outcome of a quest that the reader hasn't named", () => {
  const names = namesAmong(["/people/bo", "Bo", 0, -1, "Westford", []], ["/quests/a-lamp", "A Lamp", 0, -1, "Westford", [
    ["Light the lamp", "step-1", "A Lamp, step 1", "", ""],
    ["Bo dies", "bo-dies", "A Lamp", "", "", "outcome"],
    ["The Fire", "the-fire", "A Lamp", "", "", "outcome"],
    ["A Quiet Night", "a-quiet-night", "A Lamp", "", "", "outcome"],
    ["Bo is dead", "bo-is-dead", "A Lamp", "", "the people of westford", "problem"],
  ]]); // prettier-ignore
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

test("the quests of a town or a region are found by its name", () => {
  expect(find("quests zorbleton")[0]?.url).toBe("/places/zorbleton#quests");
  expect(find("invented fens quests")[0]?.url).toBe("/places/invented-fens#quests");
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
  expect(grouped([snorf, list, hat, quest, blatt]).map(({ results }) => results)).toEqual([
    [snorf, blatt],
    [list],
    [hat],
    [quest],
  ]);
});

test("a page with exactly the typed name is found, however much else holds the word", () => {
  const entry = (name: string, effort = 1): Entry => [`/items/${name}`, name, 0, -1, "", [], "", "", effort]; // prettier-ignore
  const others = Array.from({ length: 12 }, (_, at) => entry(`Dusk Hat ${at}`));
  const search = searcher({ kinds: ["Item"], icons: [], entries: [entry("Dusk", UNOBTAINABLE), ...others] }); // prettier-ignore
  const found = search("dusk", 8);
  expect(found).toHaveLength(8);
  expect(found.at(-1)?.name).toBe("Dusk");
});

test("what nobody can get comes after everything else that a query finds", () => {
  const entry = (name: string, effort = 1): Entry => [`/items/${name}`, name, 0, -1, "", [], "", "", effort]; // prettier-ignore
  const search = searcher({
    kinds: ["Slate"],
    icons: [],
    entries: [entry("Dusk", UNOBTAINABLE), entry("Slate of Dusk", 2), entry("Duskroot")],
  });
  const found = search("dusk");
  expect(found.map(({ name }) => name)).toEqual(["Slate of Dusk", "Duskroot", "Dusk"]);
  expect(
    grouped(found)
      .at(-1)!
      .results.map(({ name }) => name),
  ).toEqual(["Dusk"]);
});
