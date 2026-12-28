// The page "Game Mechanics" for Demo 0.0.10.91. sources.md beside this file names the evidence. Every number that the
// documents hold comes in through `Numbers`, so a new export changes the page without a change here.
import type { BasicsDocument } from "../../../../pipeline/src/publish/document.ts";

export const title = "Game Mechanics";
/** Whom a player pays a bounty in Bisawa, or who takes them to jail. */
export const guards: readonly string[] = ["Iago the Old", "Delver Nisa"];

/** What the documents of single things say, beside the numbers of the rules. */
export interface Numbers extends BasicsDocument {
  /** What a Potion of Lesser Restore Health costs, and how long it takes. */
  potion: { seconds: string; found: string; price: string };
  food: { meat: string; anduli: string; seconds: string };
  /** What people ask for a healing and for a bed. */
  heal: string;
  bed: string;
  /** Whoever has the most money first. */
  merchants: { name: string; money: string }[];
  javak: { start: string; seconds: string; skill: string };
  lockpick: string;
  /** The skill points of a level, and how many of them one skill can take. */
  perLevel: { points: number; skill: number; major: number };
  /** How many hits, shots or casts an item lasts. */
  uses: string;
  torches: string;
  /** The lockpicks that lie in the first cave. */
  firstPicks: string;
  /** By how much the Thieves Backpack muffles footsteps, in percent. */
  muffled: string;
}

/** The ids of the topics. Other pages, the search and old links lead to them, as to those of the notes. */
export type TopicId =
  | "controls"
  | "healing"
  | "fighting"
  | "armor"
  | "spells"
  | "potions"
  | "lockpicking"
  | "bounty"
  | "money"
  | "levels"
  | "night"
  | "sneaking";
export interface Topic {
  id: TopicId;
  title: string;
  /** What a player should do or know first. */
  advice: string;
  /** What else helps to read the drawing. */
  lead: string;
  /** What the drawing leaves open. */
  notes: { id: string; title: string; text: string }[];
}

/** The names that lead to a page. A topic links each of them where it stands first. */
export const links: Record<string, string> = {
  Hiamo: "/people/hiamo",
  "Hermit Yogek": "/people/hermit-yogek",
  Gekki: "/people/gekki",
  Zoa: "/people/zoa",
  Chasa: "/people/chasa",
  "Iago the Old": "/people/iago-the-old",
  "Delver Nisa": "/people/delver-nisa",
  Bisawa: "/places/bisawa",
  "Katsowa Coastal Cavern": "/places/katsowa-coastal-cavern",
  "Between a rock and a hard place": "/quests/between-a-rock-and-a-hard-place",
  Alchemy: "/character/alchemy",
  Thievery: "/character/thievery",
  Speech: "/character/speech",
  Charisma: "/character/charisma",
  Endurance: "/character/endurance",
  Intelligence: "/character/intelligence",
  "attributes and skills": "/character",
  traits: "/character#traits",
  torches: "/items/torch",
  "Amulet of The Delver": "/items/amulet-of-the-delver",
  "Bubbledew Cavern": "/places/bubbledew-cavern",
  "Glowing Cave Jellyfish": "/items/glowing-cave-jellyfish",
  "Thieves Backpack": "/items/thieves-backpack",
  Stealth: "/character/stealth",
  reputation: "/factions",
  "Pearl Lichen": "/items/pearl-lichen",
  "Isani Mushroom": "/items/isani-mushroom",
};

/** From how far a Hollow Horn hears someone who comes from behind, in meters. */
export const heard: readonly { how: string; from: number }[] = [
  { how: "Walking upright, Stealth 3", from: 20 },
  { how: "Walking upright, Stealth 25", from: 10 },
  { how: "Crouched, Stealth 3", from: 7 },
  { how: "Crouched, Stealth 10", from: 3 },
  { how: "Crouched, Stealth 15", from: 0 },
];

/** The keys that the game starts with, for keyboard and mouse and for an Xbox controller. */
export const keys: {
  title: string;
  rows: [does: string, keyboard: string, controller: string | null][];
}[] = [
  {
    title: "Movement",
    rows: [
      ["Run", "Shift", "Press the left stick"],
      ["Jump", "Space", "X"],
      ["Crouch", "C or Ctrl", "Press the right stick"],
      ["Dodge", "Alt", "RB"],
      ["Walk slowly", "X", null],
      ["First or third person", "V", "D-pad up"],
    ],
  },
  {
    title: "Fighting and magic",
    rows: [
      ["Attack", "Left mouse button", "RT"],
      ["Heavy attack", "Hold the left mouse button", "Hold RT"],
      ["Block", "Hold the right mouse button", "Hold LT"],
      ["Draw or put away a weapon", "R", null],
      ["Cancel a drawn arrow", "R", null],
      ["Use a quickslot", "1 to 9 and 0", "Hold Y"],
      ["Favorites", "F", null],
    ],
  },
  {
    title: "Everything else",
    rows: [
      ["Talk, take or open", "E", "A"],
      ["Inventory", "Tab or I", "View"],
      ["Journal", "J or Q", "D-pad left"],
      ["Map", "M", "D-pad right"],
      ["Rest", "T", "D-pad down"],
      ["Quicksave", "F5", null],
      ["Load the quicksave", "F9", null],
    ],
  },
];

export function topicsOf(n: Numbers): Topic[] {
  return [
    {
      id: "healing",
      title: "Healing",
      advice: "Health doesn't regenerate on its own, not even if you rest with T.",
      lead: "In the Demo you can restore it with potions, food and a few other things.",
      notes: [],
    },
    {
      id: "fighting",
      title: "Fighting",
      advice:
        "Heavy attacks deal more damage than normal ones, and so do attacks on enemies who haven't noticed you.",
      lead: "Hold the attack button for a heavy attack, and crouch to get close to an enemy without being seen.",
      notes: [
        {
          id: "blocking",
          title: "Blocking and parrying",
          text: "Hold the right mouse button with a melee weapon to block, which halves the damage of a hit. If you start to block within 0.3 seconds before the hit lands, you parry it instead: you take no damage, and the attacker is briefly stunned.",
        },
        {
          id: "dodging",
          title: "Dodging",
          text: "Most shots and charges can't be blocked, so you have to dodge them. Every dodge costs Stamina.",
        },
        {
          id: "bleeding",
          title: "Stun and bleeding",
          text: "Some weapons can stun an enemy or make it bleed. Melee weapons only do this with heavy attacks, while arrows and throwing weapons can do it with every hit.",
        },
        {
          id: "stamina",
          title: "Stamina",
          text: "Your melee attacks get weaker when your Stamina is almost empty, down to half of their normal damage.",
        },
        {
          id: "durability",
          title: "Durability",
          text: `Weapons, armor and slates in the Demo break after ${n.uses} hits, shots or casts. You can still use them, but their damage, armor or spell effect drops to ${n.broken.item}%, and the effect of their enchantments to ${n.broken.enchantments}%. Nobody in the Demo repairs them.`,
        },
      ],
    },
    {
      id: "sneaking",
      title: "Sneaking",
      advice:
        "Crouch and come from behind, where enemies can't see you but can still hear your steps.",
      lead: "From the front, neither crouching nor Stealth helps much. Most enemies can see 20 m, but they only notice you from about 16 m by day and 12 m at night.",
      notes: [
        {
          id: "unnoticed",
          title: "Attacks from hiding",
          text: "If you're crouched and the enemy hasn't noticed you, your hit deals 1.5 times the damage. An arrow deals twice the damage.",
        },
        {
          id: "noise",
          title: "Noise",
          text: `Running is louder than walking, and standing still makes no sound. Walls and rocks between you and the enemy also help a lot. The Thieves Backpack muffles your footsteps by ${n.muffled}%.`,
        },
      ],
    },
    {
      id: "armor",
      title: "Armor",
      advice:
        "Armor reduces the damage of every hit by the same amount, so it helps most against enemies that hit often but not hard.",
      lead: `However much you wear, at least ${n.armor.least}% of the damage always gets through.`,
      notes: [],
    },
    {
      id: "spells",
      title: "Spells",
      advice: "Spells are cast from staves, scrolls and slates, and all of them use Mana.",
      lead: "Staves and scrolls work for every character. Most slates need a certain skill level for their full effect.",
      notes: [
        {
          id: "mana",
          title: "Mana",
          text: "Your Mana comes back by itself, but not while you attack or aim. You get more of it with Intelligence.",
        },
      ],
    },
    {
      id: "potions",
      title: "Potions",
      advice:
        "If you drink a second health potion while the first one is still working, their durations add up and you get the full effect of both. With potions such as Speed, the second one only restarts the timer.",
      lead: `Potions get stronger with your Alchemy skill and reach the values in their description at Alchemy ${n.fullAlchemy}. Food always has its full effect.`,
      notes: [],
    },
    {
      id: "lockpicking",
      title: "Lockpicking",
      advice:
        "With a lockpick in your inventory, use the locked door or chest to try the lock. Every failed attempt breaks a lockpick, so it's worth carrying several.",
      lead: `You find ${n.firstPicks} in the first cave, and Gekki sells them for ${n.lockpick} Diyuul each. All locks in the Demo are Very Easy or Easy. If a lock belongs to someone, picking it is a crime, and every attempt that is seen adds ${n.bounties.lock} to your bounty.`,
      notes: [],
    },
    {
      id: "bounty",
      title: "Crime and bounty",
      advice: "If someone sees you commit a crime, you get a bounty.",
      lead: "It disappears if you kill everyone who saw it.",
      notes: [
        {
          id: "stolen",
          title: "Stolen items",
          text: "Gekki is the only merchant who buys stolen items, even if nobody saw you take them. The guards confiscate them when you pay your bounty or go to jail.",
        },
        {
          id: "pickpocketing",
          title: "Pickpocketing",
          text: "Crouch behind someone to pickpocket them. Your chance rises with Thievery. It is lower for heavy or valuable items and against people of a high level. In the Demo, a higher Agility also lowers it.",
        },
      ],
    },
    {
      id: "money",
      title: "Trading",
      advice:
        "Merchants charge about three times the value of an item, and they pay you less than a third of it.",
      lead: "Both prices get better with Speech and Charisma, and with a good reputation with the faction of the merchant.",
      notes: [
        {
          id: "selling",
          title: "Hiamo or Gekki",
          text: `Gekki pays twice as much as Hiamo for light and heavy armor, scrolls, slates, staves and backpacks. For expensive items you may still need Hiamo, because a merchant can't pay more than the money they have. She has the most with ${n.merchants[0]!.money} Diyuul, which is replenished after ${n.merchantDays} days.`,
        },
      ],
    },
    {
      id: "night",
      title: "Day and night",
      advice:
        "It's dark outside from about 19:00 to 5:00, and caves are dark all day. You can press T to wait until morning.",
      lead: `In a cave you need light. There are ${n.torches} torches right behind the entrance of the Katsowa Coastal Cavern.`,
      notes: [
        {
          id: "torches",
          title: "Torches",
          text: "Put a torch on a quickslot and press its number to hold it. It lights the 10 m around you and never burns out. You can't hold a weapon at the same time, but you can still cast slates.",
        },
        {
          id: "night-eye",
          title: "Amulet of The Delver",
          text: "While you wear the Amulet of The Delver, dark places look brighter to you, and you can still hold a weapon. It's in a chest under water in the Bubbledew Cavern, right below the Glowing Cave Jellyfish. By day it does nothing.",
        },
        {
          id: "brightness",
          title: "Brightness",
          text: "There is a brightness slider on the Game page of the options.",
        },
        {
          id: "moon",
          title: "Moon and sun",
          text: "Some chests and doors are only there at certain hours. Moon Kissed ones appear from 20:00 to 4:00, and Sun Kissed ones from 8:00 to 16:00.",
        },
        {
          id: "resting",
          title: "Resting",
          text: "With T you can wait for 1 to 23 hours, also in caves. You can't do it in the air, while swimming or when an enemy is within 15 m. It doesn't restore Health, Mana or Stamina, and your potions keep their remaining time.",
        },
        {
          id: "respawning",
          title: "Respawning",
          text: "Creatures don't respawn, and their bodies stay where they are. A container stays empty after you take something from it. If you leave everything in it, it can have different contents when you come back. About half of the plants grow back, most of them after 1 or 4 days. Merchants have new goods after a day or two.",
        },
      ],
    },
    {
      id: "levels",
      title: "Levels",
      advice:
        "You gain XP by killing enemies and completing quests. Replies that need a certain skill, race or trait give some as well.",
      lead: `Every level gives you ${n.perLevel.points} skill points. You can put up to ${n.perLevel.skill} of them into one skill, or up to ${n.perLevel.major} into a major skill. Attributes can't be raised after character creation.`,
      notes: [
        {
          id: "skills",
          title: "Items above your skill",
          text: `If your skill is too low for a weapon or a piece of armor, you can still use it, but it only has ${n.belowSkill.item}% of its damage or armor. Slates get weaker as well.`,
        },
        {
          id: "plants",
          title: "XP for plants",
          text: "You get 10 XP for picking Pearl Lichen and 5 XP for an Isani Mushroom. The mushrooms grow back after a day, and Pearl Lichen after 14 days.",
        },
        {
          id: "raising",
          title: "Attributes and skills",
          text: "On the character page you can see what each point in an attribute or skill does.",
        },
      ],
    },
    {
      id: "controls",
      title: "Controls",
      advice: "F5 saves the game, and F9 loads that save.",
      lead: "The game also saves automatically every 5 minutes and after every loading screen. If you die, you can load your last save or any other one. You can't load a save from the Demo in Early Access.",
      notes: [
        {
          id: "third-person",
          title: "Third person",
          text: "V switches between first and third person. While you hold a weapon, this only works if you allow it in the options.",
        },
        {
          id: "saves",
          title: "Demo saves",
          text: "Don't delete your saves when you move on to Early Access. There is a small reward for players of the Demo, and the game checks a file in the same folder for it. On Windows it is %USERPROFILE%\\AppData\\LocalLow\\Spellcast Studios\\Ardenfall Demo 2025\\Saves.",
        },
        {
          id: "fast-travel",
          title: "Fast travel",
          text: "There is no fast travel in the Demo.",
        },
      ],
    },
  ];
}
