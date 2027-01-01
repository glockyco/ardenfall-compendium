// The words by which players look for something that has another name, for the search of the site and the one of the
// map. Each row is one meaning, and `search.ts` lets a whole name win against them. What a page itself says needs no
// word here, because `search.server.ts` takes that from the page.

import {
  aboutPath,
  firstHourPath,
  galleryName,
  galleryPath,
  guessName,
  guessPath,
  rulesRoute,
} from "#lib/site.ts";
import { ruleWords } from "../guide/rulewords.ts";
import { enchantmentsPath } from "./enchantments.ts";

/** Words that mean the same wherever they stand in a name: what a player types, and what the game says. */
export const sameWords: ReadonlyMap<string, string> = new Map([
  ["tablet", "slate"],
  ["staff", "stave"],
  ["wand", "stave"],
  ["gold", "diyuul"],
  ["coin", "diyuul"],
  ["money", "diyuul"],
  ["trader", "merchant"],
  ["vendor", "merchant"],
  ["standing", "reputation"],
  ["sneak", "stealth"],
  ["sneaking", "stealth"],
  ["persuasion", "speech"],
  ["persuade", "speech"],
  ["companion", "summon"],
  ["follower", "summon"],
  ["summoned", "summon"],
  ["summoning", "summon"],
  ["enemies", "enemy"],
  ["monsters", "monster"],
  ["fly", "levitation"],
  ["flying", "levitation"],
  ["flight", "levitation"],
  ["enchantments", "enchantment"],
  ["levitate", "levitation"],
  ["lvl", "level"],
  ["blacksmith", "metalsmith"],
  ["smith", "metalsmith"],
  // The potion is one of health, and its recipe is one of healing.
  ["health", "healing"],
]);

/** Names that hold the word for a kind of weapon at their end. "Password" and "Pickaxe" are none. */
export const isWeaponOf = (typed: string, word: string) =>
  /^(?:bow|sword|axe)$/.test(typed) && /^(?:short|long|great)$/.test(word.slice(0, -typed.length)) && word.endsWith(typed); // prettier-ignore

/** What the search leads to besides the pages of the documents. */
interface Listed {
  name: string;
  href: string;
  /** What the result says below its name. */
  kind: string;
  words: string;
}
export const lists: readonly Listed[] = [
  {
    name: "Character",
    href: "/character",
    kind: "Your character",
    words:
      "stats build attributes attribute points skill points major skills mage warrior create creation class classes",
  },
  {
    name: "Race",
    href: "/character#race",
    kind: "Your character",
    words: "races playable human elf dwarf orc orcs beast lizard woman man female male gender sex",
  },
  {
    name: "Attributes",
    href: "/character#attributes",
    kind: "Your character",
    words: "stats attribute points minimum check checks needed need see everything",
  },
  {
    name: "Traits",
    href: "/character#traits",
    kind: "Your character",
    words: "trait perk background",
  },
  { name: "Merchants", href: "/people?show=trade", kind: "List of people", words: "merchant sell selling buy buying shop store trade trader vendor fence" }, // prettier-ignore
  { name: "Services", href: "/people?show=service", kind: "List of people", words: "fast travel boat ferry ride train trainer training" }, // prettier-ignore
  { name: "People", href: "/people", kind: "List of people", words: "npc character" },
  { name: "Creatures", href: "/creatures", kind: "List of creatures", words: "creature monster enemy animal beast boss" }, // prettier-ignore
  { name: "Places", href: "/places", kind: "List of places", words: "place location town village city region cave dungeon entrance loot treasure" }, // prettier-ignore
  { name: "Spells", href: "/spells", kind: "List of spells", words: "spell magic mana cast casting school damage mage start first" }, // prettier-ignore
  { name: "Enchantments", href: enchantmentsPath, kind: "List of items", words: "enchantment enchanted enchant enchanting" }, // prettier-ignore
  { name: "Factions", href: "/factions", kind: "List of factions", words: "faction reputation standing guild" }, // prettier-ignore
  { name: "Language", href: "/words", kind: "List of words", words: "word language languages dictionary glossary translation translate meaning lore karu" }, // prettier-ignore
  { name: "Map", href: "/map", kind: "Map", words: "world maps" },
  { name: "Achievements", href: "/achievements", kind: "List of achievements", words: "achievement trophy trophies" }, // prettier-ignore
  { name: "About", href: aboutPath, kind: "About this site", words: "contact mistake error bug report kofi donate support discord" }, // prettier-ignore
  { name: "Where to buy the game", href: `${aboutPath}#buy`, kind: "About this site", words: "gog steam buy store drm price download" }, // prettier-ignore
  { name: "Languages of the game", href: `${aboutPath}#languages`, kind: "About this site", words: "translation translations translated localization localisation language languages german french spanish portuguese russian chinese polish" }, // prettier-ignore
  { name: galleryName, href: galleryPath, kind: "Gallery", words: "gallery picture image photo screenshot screenshots wallpaper wallpapers background art" }, // prettier-ignore
  { name: guessName, href: guessPath, kind: "Game", words: "guess guessing game minigame quiz geoguessr picture pictures screenshot where is this play" }, // prettier-ignore
  { name: "Version of the game", href: `${aboutPath}#game`, kind: "About this site", words: "version patch notes update updates changelog changes changed new build date current data full game" }, // prettier-ignore
];
/** The quests that a reply or a death ends. */
export const losable: Listed = { name: "Quests that you can lose", href: "/quests#lost", kind: "List of quests", words: "missable miss missed lose losing lost fail failed" }; // prettier-ignore
/**
 * Lists with only one kind of thing, by the words of players for it. "axe" means the greataxes, and the list of all
 * weapons would hide them. `query` is what the address of the list asks for.
 */
export const shortLists: readonly {
  name: string;
  list: string;
  query:
    | { readonly q: string }
    | { readonly slot: string }
    | { readonly type: string }
    | { readonly form: string };
  words: string;
}[] = [
  {
    name: "Greataxes",
    list: "weapons",
    query: { q: "greataxe" },
    words: "axe battleaxe hatchet halberd",
  },
  {
    name: "Greatswords",
    list: "weapons",
    query: { q: "greatsword" },
    words: "sword longsword broadsword claymore",
  },
  { name: "Katanas", list: "weapons", query: { q: "katana" }, words: "sword saber sabre" },
  { name: "Daggers", list: "weapons", query: { q: "dagger" }, words: "knife knives" },
  { name: "Clubs", list: "weapons", query: { q: "club" }, words: "mace hammer warhammer blunt" },
  {
    name: "Helmets, hoods and hats",
    list: "armor",
    query: { slot: "Head" },
    words: "helmet helm hood hat headgear",
  },
  {
    name: "Chest armor",
    list: "armor",
    query: { slot: "Chest" },
    words: "chestplate cuirass breastplate chest",
  },
  { name: "Robes", list: "armor", query: { q: "robes" }, words: "robe" },
  {
    name: "Gloves",
    list: "armor",
    query: { slot: "Hands" },
    words: "glove gloves gauntlet gauntlets",
  },
  {
    name: "Leg armor",
    list: "armor",
    query: { slot: "Legs" },
    words: "greaves pants leggings trousers leg",
  },
  {
    name: "Boots and shoes",
    list: "armor",
    query: { slot: "Feet" },
    words: "boot boots shoe shoes sandals footwear feet",
  },
  {
    name: "Backpacks",
    list: "clothes",
    query: { type: "Backpack" },
    words: "bag backpack rucksack",
  },
  {
    name: "Throwing potions",
    list: "potions",
    query: { type: "Throwing potion" },
    words: "bomb grenade throwable",
  },
  {
    name: "Alcohol",
    list: "food",
    query: { type: "Alcohol" },
    words: "beer wine sake booze drunk liquor",
  },
  { name: "Tea", list: "food", query: { type: "Tea" }, words: "tea" },
  { name: "Slates", list: "magic", query: { form: "Slate" }, words: "slate spellbook tome" },
  { name: "Scrolls", list: "magic", query: { form: "Scroll" }, words: "scroll" },
  { name: "Staves", list: "magic", query: { form: "Stave" }, words: "stave" },
  { name: "Notes", list: "books", query: { type: "Note" }, words: "note letter letters" },
];
/** By the type of a list that shows only this one. */
export const typeWords: Readonly<Record<string, string>> = {
  Shortbow: "bow bows archery",
  Longbow: "bow bows archery",
  Arrow: "ammo ammunition quiver",
  "Throwing Star": "shuriken",
  "Throwing weapon": "throwable",
  Amulet: "necklace pendant",
};

/** By the id of the list in `kinds.ts`. */
export const itemWords: Readonly<Record<string, string>> = {
  weapons: "weapon blade gear critical crit strongest best dps",
  armor: "armour defense defence shield gear strongest best",
  clothes: "clothes cloth clothing outfit",
  jewelry: "jewel jewels jewellery",
  potions: "potion poison perfume",
  food: "drink eat eating hungry hunger meal tea alcohol cook cooking",
  magic: "slate scroll stave staff wand tablet",
  ingredients: "ingredient herb material brew brewing craft crafting recipe",
  recipes: "recipe brew brewing craft crafting cook cooking",
  books: "book note read lore",
  keys: "key",
  other: "junk plush misc",
};

export const questList = {
  name: "Quests",
  href: "/quests",
  kind: "List of quests",
  words: "quest mission main story",
} as const satisfies Listed;

/** By the hands that a weapon takes. */
export const handWords: Readonly<Record<string, string>> = {
  "One hand": "one single hand handed onehanded",
  "Both hands": "two both hand hands handed twohanded",
};

/** By what someone does for a player. */
export const serviceWords = {
  heal: "heal healer healing health cure",
  bed: "bed bedroll sleep sleeping inn rent room",
  repair: "repair fix blacksmith smith",
} as const;
export const bountyWords = "bounty pay fine crime guard jail";
export const trainerWords = "trainer train training teacher teach";

/** By the kind of a mark on the map. */
export const markWords: Readonly<Record<string, string>> = {
  quests: `${questList.words} giver`,
  shops: "merchant sell selling buy buying shop store trade trader vendor",
  travel: "fast travel boat ferry ride",
  interiors: "cave dungeon entrance",
  ways: "exit entrance leave door",
  places: "place location town village city",
  people: "npc person",
  creatures: "creature monster enemy animal beast",
  plants: "plant herb ingredient",
  benches: "brew brewing cook cooking craft crafting alchemy bench table station pot",
  containers: "container loot chest",
  doors: "door house home locked",
};

/** For what a player uses to rest, which its description says. */
export const restWords = "camp camping bedroll sleep rest wait";

/**
 * What can go wrong in a quest without giving anything away, so that a reader finds it by any of its words. The others
 * wait until the reader names whom it is about.
 */
export const openProblems: ReadonlySet<string> = new Set([
  "/quests/between-a-rock-and-a-hard-place#you-are-stuck-on-the-island-above-bisawa",
]);

/** By the address of a page or of a part of it. */
export const pageWords: Readonly<Record<string, string>> = {
  ...ruleWords,
  [firstHourPath]:
    "start starting beginning beginner beginners first steps new player newbie tutorial guide walkthrough shipwreck",
  [`${firstHourPath}#swim-into-the-cave-with-the-shell-katana`]:
    "strange cavern hidden secret underwater passage trench pirate's chest",
  "/places/floating-islands": "fly flying sky island bubble vent up down get reach",
  "/places/akaga": "harbor harbour port dock docks",
  "/people/kiyasodan-osoga": "buy player house home housing",
  [`${rulesRoute}#inventory-numbers`]:
    "tooltip inventory damage armor wrong different number numbers less lower",
  "/quests/between-a-rock-and-a-hard-place#you-are-stuck-on-the-island-above-bisawa":
    "get down floating flying sky islands",
  "/quests/between-a-rock-and-a-hard-place#yogek-is-dead": "hermit alchemist died",
  "/quests/between-a-rock-and-a-hard-place":
    "guide walkthrough leave unlock different ending endings crushing serene violent chaotic mysterious end",
  "/quests/dying-light": "blow up destroy explode beacon lighthouse bomb",
  "/quests/a-lantern-for-the-sea": "jellyfish boat",
  "/places/katsowa-coastal-cavern": "start starting beginning beginner tutorial first cave",
  "/items/potion-of-restore-health": "heal healing",
  "/items/blossom-of-serenity": "flower",
  "/items/vine-of-chaos": "purple corrupted lands",
  "/items/torch": "light lamp dark darkness night vision see",
  "/items/lockpick": "lock lockpicking",
  "/creatures/treasured-ogobi": "mimic crab",
  "/creatures/giant-creature":
    "pass whale big fish catfish beast monsters blocks blocked road way tentacle tentacles octopus kraken",
  "/creatures/kimashi": "wooden guy black skeleton",
  "/creatures/hollow-horn": "yellow turret mushroom plant shooting",
  "/creatures/coratiba": "angry anemone",
  "/places/sinang-hollow": "coral forest",
  "/spells/summon-javak": "pet last long duration",
  "/spells/summon-ogobi": "last long duration",
  "/spells/raise-dead": "necromancy necromancer",
  "/spells/raise-nearby-dead": "necromancy necromancer",
  "/character/conjuring-magic": "necromancy necromancer",
  "/spells/invisibility": "invisible",
  "/character/marksman": "archer archery",
  "/character/thievery": "lockpicking lockpick lock pickpocket pickpocketing",
  "/character/athletics": "run running jump jumping",
};
