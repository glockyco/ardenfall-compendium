// The words by which players look for something that has another name. Each row is one meaning, and `search.ts` lets
// a whole name win against them.

/** What the search leads to besides the pages of the documents. */
export interface Listed {
  name: string;
  href: string;
  /** What the result says below its name. */
  kind: string;
  words: string;
}
export const travelList = "/people?show=service";
export const lists: readonly Listed[] = [
  { name: "Merchants", href: "/people?show=trade", kind: "List of people", words: "merchant sell selling buy buying shop store trade trader vendor fence" }, // prettier-ignore
  { name: "Travel and services", href: travelList, kind: "List of people", words: "fast travel boat ferry ride train trainer training" }, // prettier-ignore
  { name: "People", href: "/people", kind: "List of people", words: "npc character" },
  { name: "Creatures", href: "/creatures", kind: "List of creatures", words: "creature monster enemy animal beast" }, // prettier-ignore
  { name: "Places", href: "/places", kind: "List of places", words: "place location town village city region cave dungeon" }, // prettier-ignore
  { name: "Spells", href: "/spells", kind: "List of spells", words: "spell magic mana cast casting school" }, // prettier-ignore
  { name: "Factions", href: "/factions", kind: "List of factions", words: "faction reputation standing guild" }, // prettier-ignore
  { name: "Map", href: "/map", kind: "Map", words: "world maps" },
];

/** By the id of the list in `kinds.ts`. */
export const itemWords: Readonly<Record<string, string>> = {
  weapons: "weapon sword axe mace blade bow arrow",
  armor: "armour defense helmet shield",
  clothes: "bag clothes cloth outfit mask pouch",
  jewelry: "jewel ring amulet necklace earring",
  potions: "potion poison perfume",
  food: "drink eat eating hungry hunger meal tea alcohol",
  magic: "slate scroll stave staff wand tablet",
  ingredients: "ingredient alchemy herb material",
  recipes: "recipe brew brewing craft crafting cook cooking",
  books: "book note read lore",
  keys: "key",
  other: "junk plush misc",
};

/** Without a list of quests, its words lead to the guide. */
export const questList = {
  name: "Quests",
  href: "/quests",
  kind: "List of quests",
  words: "quest mission",
} as const satisfies Listed;

/** By what someone does for a player. */
export const serviceWords = {
  heal: "heal healer healing health cure",
  bed: "bed sleep sleeping rest inn wait",
  repair: "repair fix blacksmith smith",
} as const;

/** For what a player uses to rest, which its description says. */
export const restWords = "camp camping bedroll sleep rest wait";

/** By the address of a page. One that the documents don't have is left out. */
export const pageWords: Readonly<Record<string, string>> = {
  "/items/potion-of-restore-health": "heal healing",
  "/quests/between-a-rock-and-a-hard-place": "guide walkthrough start ending crushing serene violent chaotic mysterious end", // prettier-ignore
  "/quests/a-lantern-for-the-sea": "jellyfish",
  "/places/katsowa-coastal-cavern": "start beginning tutorial first cave",
};
