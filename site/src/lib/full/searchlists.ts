// The words by which players look for something that has another name, for the search of the site and the one of the
// map. Each row is one meaning, and `search.ts` lets a whole name win against them. What a page itself says needs no
// word here, because `search.server.ts` takes that from the page.

import {
  aboutPath,
  galleryName,
  galleryPath,
  guessName,
  guessPath,
  demoRoute,
  guidePath,
  rulesRoute,
} from "#lib/site.ts";
import { enchantmentsPath } from "./enchantments.ts";
import { cavernPath, islandsPath } from "#lib/guide/islands.ts";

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
export const travelList = "/people?show=service";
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
  { name: "Services", href: travelList, kind: "List of people", words: "fast travel boat ferry ride train trainer training" }, // prettier-ignore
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
];
/** What About says of the full game. */
export const described: Listed = { name: "Version of the game", href: `${aboutPath}#game`, kind: "About this site", words: "version patch notes update updates changelog changes changed new build date current data full game" }; // prettier-ignore
/** All chosen pictures of the game. */
export const gallery: Listed = { name: galleryName, href: galleryPath, kind: "Gallery", words: "gallery picture image photo screenshot screenshots wallpaper wallpapers background art" }; // prettier-ignore
/** The game with the pictures of places. */
export const guessing: Listed = { name: guessName, href: guessPath, kind: "Game", words: "guess guessing game minigame quiz geoguessr picture pictures screenshot where is this play" }; // prettier-ignore
/** The quests that a reply or a death ends. The list of the Demo has none. */
export const losable: Listed = { name: "Quests that you can lose", href: "/quests#lost", kind: "List of quests", words: "missable miss missed lose losing lost fail failed" }; // prettier-ignore
/** What About says of the Demo and the full game, as long as the site is about the Demo. */
export const early: Listed = { name: "Demo and full game", href: `${aboutPath}#game`, kind: "About this site", words: "early access release date come out new old long length hours" }; // prettier-ignore

/** By the id of the list in `kinds.ts`. */
export const itemWords: Readonly<Record<string, string>> = {
  weapons: "weapon knife dagger sword axe blade bow critical crit strongest best",
  armor: "armour defense helmet shield",
  clothes: "bag clothes cloth outfit mask pouch",
  jewelry: "jewel ring amulet necklace earring",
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

/** The same as `pageWords` for what only the full game has. */
export const fullWords: Readonly<Record<string, string>> = {
  [`${rulesRoute}#inventory-numbers`]:
    "tooltip inventory damage armor wrong different number numbers less lower",
  "/quests/between-a-rock-and-a-hard-place": "start beginning beginner first leave road",
  "/quests/between-a-rock-and-a-hard-place#you-are-stuck-on-the-island-above-bisawa":
    "get down floating flying sky islands",
  "/quests/between-a-rock-and-a-hard-place#yogek-is-dead": "hermit alchemist died",
  "/places/akaga": "harbor harbour port",
  "/creatures/giant-creature": "tentacle tentacles octopus kraken",
  "/people/kiyasodan-osoga": "buy player house home housing",
};

/** By the address of a page or of a part of it. The tests stop when the Demo has one of them no more. */
export const pageWords: Readonly<Record<string, string>> = {
  [demoRoute]: "guide walkthrough start beginning beginner tips help stuck",
  [`${demoRoute}#beach`]: "shipwreck",
  [`${demoRoute}#slate-and-lockpicks`]: "equip slot quick hotkey hotbar quickslot",
  [`${demoRoute}#blue-vines`]: "frost ice",
  [`${demoRoute}#bisawa`]: "storage stash public community chest",
  [`${demoRoute}#money`]: "make earn rich",
  [cavernPath]: "hidden secret cave underwater passage trench katana",
  [islandsPath]: "island sky fly flying air vent bubble",
  "/achievements/thief": "steal",
  "/achievements/rule-breaker": "swim sea beast around",
  [`${demoRoute}#end`]: "akaga barrier invisible wall border",
  // The words of the drawings too, which the search doesn't read.
  [`${rulesRoute}#healing`]: "heal health regeneration rest resting sleep red mist sparks well",
  [`${rulesRoute}#fighting`]:
    "fight combat headshot heavy damage attack unnoticed hit chance miss skill affect",
  [`${rulesRoute}#sneaking`]: "sneak stealth crouch hide hidden detected noticed quiet",
  [`${rulesRoute}#unnoticed`]: "backstab sneak stealth surprise",
  [`${rulesRoute}#noise`]: "footsteps muffle loud",
  [`${rulesRoute}#night`]: "night day dark darkness light time hour morning",
  [`${rulesRoute}#torches`]: "torch light lamp burn",
  [`${rulesRoute}#night-eye`]: "night vision eye dark darkness see",
  [`${rulesRoute}#brightness`]: "brightness bright gamma dark options settings",
  [`${rulesRoute}#moon`]: "moon sun kissed door doors hours",
  [`${rulesRoute}#skills`]: "sk",
  [`${rulesRoute}#plants`]: "xp experience farm mushroom",
  [`${rulesRoute}#resting`]: "rest resting wait waiting time",
  [`${rulesRoute}#respawning`]:
    "respawn respawning reset refill regrow again back dead body bodies corpse blocks blocking way",
  [`${rulesRoute}#saves`]:
    "save saves progress progression transfer carry over ea keep folder file location",
  [`${rulesRoute}#blocking`]: "block blocking parry parrying",
  [`${rulesRoute}#dodging`]: "dodge evade roll",
  [`${rulesRoute}#weapons`]: "weapon kind type types attack speed fast stamina spear mace hammer",
  [`${rulesRoute}#daggers`]: "dash",
  [`${rulesRoute}#katanas`]: "dash lunge",
  [`${rulesRoute}#greatswords`]: "pierce armor",
  [`${rulesRoute}#greataxes`]: "slam area aoe",
  [`${rulesRoute}#bows`]: "aim draw longbow shortbow",
  [`${rulesRoute}#throwing`]: "throw star knife",
  [`${rulesRoute}#moving`]: "move movement stamina run sprint walk speed",
  [`${rulesRoute}#falling`]: "fall falling drop height damage",
  [`${rulesRoute}#breath`]: "drown drowning underwater water oxygen air dive diving",
  [`${rulesRoute}#whirlpools`]: "whirlpool sea",
  [`${rulesRoute}#replies`]: "reply dialogue dialog check checks choice xp experience",
  [`${rulesRoute}#effects`]: "status effect effects debuff debuffs icon icons",
  [`${rulesRoute}#overburdened`]: "slow heavy encumbered",
  [`${rulesRoute}#exhausted`]: "slow tired",
  [`${rulesRoute}#dirty`]: "dirt clean wash",
  [`${rulesRoute}#wet`]: "water rain",
  [`${rulesRoute}#bleeding`]: "bleed",
  [`${rulesRoute}#stunned`]: "stun",
  [`${rulesRoute}#fire`]: "burning burn",
  [`${rulesRoute}#durability`]: "durability repair broken break wear",
  [`${rulesRoute}#armor`]: "armour defense threshold",
  [`${rulesRoute}#spells`]: "slate stave scroll magic learn spellbook",
  [`${rulesRoute}#lockpicking`]: "lock locked lockpick pick chance open chest door",
  [`${rulesRoute}#mana`]: "mana regeneration regenerate regen refill restore",
  [`${rulesRoute}#bounty`]: "bounty crime jail prison guard arrest murder kill killing steal stealing thief theft pay", // prettier-ignore
  [`${rulesRoute}#stolen`]: "stolen steal stealing seller",
  [`${rulesRoute}#pickpocketing`]: "pickpocket steal",
  [`${rulesRoute}#selling`]: "restock",
  [`${rulesRoute}#stacks`]: "sell split one item several half amount slider",
  [`${rulesRoute}#money`]: "price trade buy sell selling",
  [`${rulesRoute}#levels`]:
    "level up enemy enemies scale scaling xp experience weight carry inventory overweight",
  [`${rulesRoute}#controls`]: "control keybind keybinds keybinding binding bindings keyboard mouse controller gamepad button save saving savegame quicksave load autosave die death dead", // prettier-ignore
  [`${rulesRoute}#third-person`]: "camera view first",
  [`${rulesRoute}#controller`]: "xbox gamepad deck quickslot quick slot hotbar assign spells",
  [guidePath]:
    "guide walkthrough start unlock different ending endings crushing serene violent chaotic mysterious end",
  [`${guidePath}#hermit-dead`]: "hermit alchemist died start over",
  "/quests/a-lantern-for-the-sea": "jellyfish boat",
  "/places/katsowa-coastal-cavern": "start starting beginning beginner tutorial first cave",
  "/items/potion-of-restore-health": "heal healing",
  "/items/blossom-of-serenity": "flower",
  "/items/vine-of-chaos": "purple corrupted lands",
  "/items/torch": "light lamp dark darkness night vision see",
  "/items/lockpick": "lock lockpicking",
  "/creatures/treasured-ogobi": "mimic crab",
  "/creatures/giant-creature": "pass whale big fish catfish beast monsters blocks blocked road way",
  "/creatures/kimashi": "wooden guy black skeleton",
  "/creatures/hollow-horn": "yellow turret mushroom plant shooting",
  "/creatures/coratiba": "angry anemone",
  "/places/sinang-hollow": "coral forest",
  "/spells/summon-javak": "pet last long duration",
  "/spells/summon-lyken": "last long duration",
  "/spells/summon-ogobi": "last long duration",
  "/spells/raise-dead": "necromancy necromancer",
  "/spells/raise-nearby-dead": "necromancy necromancer",
  "/character/conjuring-magic": "necromancy necromancer",
  "/spells/invisibility": "invisible",
  "/character/marksman": "archer archery",
  "/character/thievery": "lockpicking lockpick lock pickpocket pickpocketing",
  "/character/athletics": "run running jump jumping",
};
