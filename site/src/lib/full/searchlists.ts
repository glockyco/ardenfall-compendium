// The words by which players look for something that has another name. Each row is one meaning, and `search.ts` lets
// a whole name win against them.

import { demoPath, rulesPath } from "#lib/site.ts";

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
  {
    name: "Character",
    href: "/character",
    kind: "Your character",
    words: "stats build attributes",
  },
  { name: "Merchants", href: "/people?show=trade", kind: "List of people", words: "merchant sell selling buy buying shop store trade trader vendor fence" }, // prettier-ignore
  { name: "Services", href: travelList, kind: "List of people", words: "fast travel boat ferry ride train trainer training" }, // prettier-ignore
  { name: "People", href: "/people", kind: "List of people", words: "npc character" },
  { name: "Creatures", href: "/creatures", kind: "List of creatures", words: "creature monster enemy animal beast boss" }, // prettier-ignore
  { name: "Places", href: "/places", kind: "List of places", words: "place location town village city region cave dungeon entrance" }, // prettier-ignore
  { name: "Spells", href: "/spells", kind: "List of spells", words: "spell magic mana cast casting school" }, // prettier-ignore
  { name: "Factions", href: "/factions", kind: "List of factions", words: "faction reputation standing guild" }, // prettier-ignore
  { name: "Map", href: "/map", kind: "Map", words: "world maps" },
];

/** The guide to the Demo and the parts of it that answer a question of their own. */
export const guideParts: readonly Listed[] = [
  { name: "Demo guide", href: demoPath, kind: "Guide", words: "guide walkthrough start beginning beginner tips" }, // prettier-ignore
  { name: "Floating islands", href: `${demoPath}#islands`, kind: "Demo guide", words: "island fly flying air vent" }, // prettier-ignore
  { name: "Achievements", href: `${demoPath}#achievements`, kind: "Demo guide", words: "achievement steam trophy" }, // prettier-ignore
];
/** The parts of the page about the rules of the game. */
export const rules: readonly Listed[] = [
  { name: "Crime and bounty", href: `${rulesPath}#bounty`, words: "bounty crime jail prison guard arrest murder kill killing steal stealing thief theft pickpocket pickpocketing" }, // prettier-ignore
  { name: "Stolen things", href: `${rulesPath}#stolen`, words: "stolen steal stealing" },
  { name: "How armor works", href: `${rulesPath}#armor`, words: "armor armour defense" },
  { name: "Fighting", href: `${rulesPath}#fighting`, words: "fight combat headshot stealth damage" }, // prettier-ignore
  { name: "Money and trade", href: `${rulesPath}#money`, words: "money price earn fast" },
  { name: "Attributes and skills", href: `${rulesPath}#skills`, words: "skill attribute stat" },
  { name: "Potions and food", href: `${rulesPath}#potions`, words: "alchemy" },
  { name: "Durability", href: `${rulesPath}#durability`, words: "durability repair broken break wear" }, // prettier-ignore
  { name: "Levels", href: `${rulesPath}#levels`, words: "level up xp experience weight carry inventory" }, // prettier-ignore
].map((each) => ({ ...each, kind: "How the game works" }));
/** By the id of the list in `kinds.ts`. */
export const itemWords: Readonly<Record<string, string>> = {
  weapons: "weapon knife dagger sword axe mace blade bow arrow",
  armor: "armour defense helmet shield",
  clothes: "bag clothes cloth outfit mask pouch",
  jewelry: "jewel ring amulet necklace earring",
  potions: "potion poison perfume",
  food: "drink eat eating hungry hunger meal tea alcohol",
  magic: "slate scroll stave staff wand tablet",
  ingredients: "ingredient herb material",
  recipes: "recipe brew brewing craft crafting cook cooking",
  books: "book note read lore",
  keys: "key",
  other: "junk plush misc",
};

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

/** By the kind of a mark on the map. */
export const markWords: Readonly<Record<string, string>> = {
  quests: questList.words,
  shops: "merchant sell selling buy buying shop store trade trader vendor",
  travel: "fast travel boat ferry ride",
  interiors: "cave dungeon entrance",
  ways: "exit entrance leave door",
  places: "place location town village city",
  people: "npc person",
  creatures: "creature monster enemy animal beast",
  plants: "plant herb ingredient",
  containers: "container loot chest",
  doors: "door house home locked",
};

/** For what a player uses to rest, which its description says. */
export const restWords = "camp camping bedroll sleep rest wait";

/** By the address of a page. One that the documents don't have is left out. */
export const pageWords: Readonly<Record<string, string>> = {
  "/items/potion-of-restore-health": "heal healing",
  "/quests/between-a-rock-and-a-hard-place": "guide walkthrough start ending crushing serene violent chaotic mysterious end", // prettier-ignore
  "/quests/a-lantern-for-the-sea": "jellyfish",
  "/places/katsowa-coastal-cavern": "start beginning beginner tutorial first cave",
};
