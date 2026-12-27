// The page "Game Mechanics" for Demo 0.0.10.91. sources.md beside this file names the evidence. Every number that the
// documents hold comes in through `Numbers`, so a new export changes the page without a change here.
import type { BasicsDocument } from "../../../../pipeline/src/publish/document.ts";

export const title = "Game Mechanics";
/** Whom a player pays a bounty in Bisawa, or who takes them to jail. */
export const guards: readonly string[] = ["Iago the Old", "Delver Nisa"];

/** What the documents of single things say, beside the numbers of the rules. */
export interface Numbers extends BasicsDocument {
  /** What a Potion of Lesser Restore Health costs, and how long it takes. */
  potion: { seconds: string; price: string };
  food: { meat: string; anduli: string; seconds: string };
  /** What people ask for a healing and for a bed. */
  heal: string;
  bed: string;
  /** Whoever has the most money first. */
  merchants: { name: string; money: string }[];
  javak: { start: string; seconds: string; skill: string };
  lockpick: string;
  /** How many hits, shots or casts an item lasts. */
  uses: string;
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
  | "levels";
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
  "attributes and skills": "/character",
  traits: "/character#traits",
};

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
      advice: "Your health doesn't come back by itself.",
      lead: "Resting with T only passes the time.",
      notes: [],
    },
    {
      id: "fighting",
      title: "Fighting",
      advice: "Crouch and hit first. An enemy who hasn't noticed you takes more damage.",
      lead: "Hold the attack button for a heavy attack.",
      notes: [
        {
          id: "blocking",
          title: "Blocking and parrying",
          text: "Hold the right mouse button with a melee weapon. A blocked hit does half the damage. If you start to block less than 0.3 seconds before the hit lands, it does none and stuns the attacker for a moment.",
        },
        {
          id: "dodging",
          title: "Dodging",
          text: "You can't block most shots and charges. Dodge to the side, which costs Stamina.",
        },
        {
          id: "bleeding",
          title: "Stun and bleeding",
          text: "With a melee weapon, only heavy attacks can cause them. Arrows and throwing weapons can do it with every hit.",
        },
        {
          id: "stamina",
          title: "Stamina",
          text: "When it's almost empty, your melee attacks do up to half the damage less.",
        },
        {
          id: "durability",
          title: "Durability",
          text: `Weapons, armor and slates in the Demo break after ${n.uses} hits, shots or casts. You can still use them, but only with ${n.broken.item}% of their damage, armor or strength and ${n.broken.enchantments}% of their enchantments. Nobody in the Demo repairs them.`,
        },
      ],
    },
    {
      id: "armor",
      title: "Armor",
      advice: "Armor helps against many weak hits and does little against a strong one.",
      lead: `It takes the same amount off every hit. At least ${n.armor.least}% of a hit gets through.`,
      notes: [],
    },
    {
      id: "spells",
      title: "Spells",
      advice:
        "A new character can use a stave or a scroll right away, but a slate needs some skill.",
      lead: "All three cost Mana.",
      notes: [],
    },
    {
      id: "potions",
      title: "Potions",
      advice:
        "Two health potions at once heal twice as much. Two of the same Speed potion waste one.",
      lead: `Potions get stronger with Alchemy. At Alchemy ${n.fullAlchemy} they do what their text says. Food always does.`,
      notes: [],
    },
    {
      id: "lockpicking",
      title: "Lockpicking",
      advice: "Bring a few lockpicks, because every failed try breaks one.",
      lead: `Gekki sells them for ${n.lockpick} Diyuul each. Locks in the Demo are Very Easy or Easy. On other people's locks, each try brings ${n.bounties.lock} bounty if someone sees you.`,
      notes: [],
    },
    {
      id: "bounty",
      title: "Crime and bounty",
      advice: "You only get a bounty if someone sees the crime.",
      lead: "If all the witnesses die, it's gone.",
      notes: [
        {
          id: "stolen",
          title: "Stolen things",
          text: "They stay stolen even if nobody saw you. Only Gekki buys them, and you lose them when you pay a bounty or go to jail.",
        },
        {
          id: "pickpocketing",
          title: "Pickpocketing",
          text: "Crouch behind someone. Heavy and valuable things are harder to take, and so is anything from a person of a high level. Thievery helps.",
        },
      ],
    },
    {
      id: "money",
      title: "Trading",
      advice:
        "Buy little and sell what you find. Merchants ask for about three times the value of an item and pay less than a third of it.",
      lead: "You get better prices with Speech and Charisma.",
      notes: [
        {
          id: "selling",
          title: "Selling something expensive",
          text: `No merchant pays more than the money they have. Hiamo has the most with ${n.merchants[0]!.money} Diyuul, and it's back after ${n.merchantDays} days. Sell light and heavy armor, scrolls, slates, staves and backpacks to Gekki instead. He pays twice as much for them as Hiamo does.`,
        },
      ],
    },
    {
      id: "levels",
      title: "Levels",
      advice: "You get XP for kills and quests.",
      lead: "Each level gives you 10 points for your skills: at most 5 for one skill, or 7 for a major skill. Your attributes stay as you chose them at the start.",
      notes: [
        {
          id: "skills",
          title: "Skill too low",
          text: `You can use the item anyway, but with only ${n.belowSkill.item}% of its damage, armor or strength.`,
        },
        {
          id: "raising",
          title: "Attributes and skills",
          text: "See what each of the attributes and skills does.",
        },
      ],
    },
    {
      id: "controls",
      title: "Controls",
      advice: "Save with F5 before a fight or a decision.",
      lead: "F9 loads that save. The game also saves by itself every 5 minutes and after a loading screen.",
      notes: [
        {
          id: "third-person",
          title: "Third person",
          text: "With a weapon in your hands, V only works if you allow it in the options.",
        },
        {
          id: "fast-travel",
          title: "Fast travel",
          text: "The Demo has none. You walk or swim everywhere.",
        },
      ],
    },
  ];
}
