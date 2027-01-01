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
  /** What Zoa asks for a healing. */
  heal: string;
  /** Whoever has the most money first. */
  merchants: { name: string; money: string }[];
  javak: { start: string; seconds: string; skill: string };
  lockpick: string;
  /** The skill points of a level, and how many of them one skill can take. */
  perLevel: { points: number; skill: number; major: number };
  /** How many hits, shots or casts an item lasts. */
  uses: string;
  torches: string;
  /** The lockpicks that a player finds in the first cave. */
  firstPicks: string;
  /** The chance that a Very Easy lock shows a new character, and the real one, in percent. */
  lock: { shown: number; real: number };
  /** By how much the Thieves Backpack muffles footsteps, in percent. */
  muffled: string;
  /** How much faster a new character runs with the most Agility than with the least, in percent. */
  agility: { points: number; faster: number };
  /** The least and the most XP that a reply with a check gives. */
  replies: { least: number; most: number };
}

/** The ids of the topics. Other pages, the search and old links lead to them, as to those of the notes. */
export type TopicId =
  | "controls"
  | "healing"
  | "fighting"
  | "weapons"
  | "moving"
  | "effects"
  | "armor"
  | "spells"
  | "potions"
  | "lockpicking"
  | "bounty"
  | "money"
  | "levels"
  | "night"
  | "sneaking";
interface Topic {
  id: TopicId;
  title: string;
  /** What a player should do or know first. */
  advice: string;
  /** What else helps to read the drawing. */
  lead: string;
  /** What the drawing leaves open. */
  notes: { id: string; title: string; text: string; pictures?: readonly NotePicture[] }[];
}
/** A capture beside a note, by its name in `src/lib/assets`. */
export interface NotePicture {
  name: string;
  alt: string;
  caption: string;
}

/** The names that lead to a page. A topic links each of them where it stands first. */
export const links: Record<string, string> = {
  Hiamo: "/people/hiamo",
  "Hermit Yogek": "/people/hermit-yogek",
  Gekki: "/people/gekki",
  Zoa: "/people/zoa",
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
  "skill points": "/character",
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
  "Isani Mushrooms": "/items/isani-mushroom",
  "Buni Roots": "/items/buni-root",
  Agility: "/character/agility",
  Athletics: "/character/athletics",
  "Wounded Looter": "/people/wounded-looter",
  Exhausted: "/game-mechanics#exhausted",
  Overburdened: "/game-mechanics#overburdened",
  "Potion of Lesser Slowfall": "/items/potion-of-lesser-slowfall",
  Levitation: "/items/potion-of-levitation",
};

/** What Stealth does for someone whom an enemy looks at. */
export const inFront =
  "When you're in front of an enemy, crouching and Stealth don't help much. Most enemies notice you from about 16 m away by day and 12 m at night.";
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
      ["Use a quickslot", "1 to 9 and 0", null],
      ["Quickslot wheel", "Hold G", "Hold Y"],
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
      advice: "You don't get health back over time.",
      lead: "Resting with T doesn't heal you either. If you drink two health potions, you get the full effect of both.",
      notes: [],
    },
    {
      id: "fighting",
      title: "Fighting",
      advice:
        "Hold the attack button for a heavy attack, which deals more damage than a normal one.",
      lead: "You also deal more damage if you're crouched and the enemy hasn't noticed you. Come up from behind to get close. Your skills change how much damage you deal, but not whether you hit.",
      notes: [
        {
          id: "blocking",
          title: "Blocking and parrying",
          text: "Hold the right mouse button with a melee weapon to block half the damage of a hit. Each hit that you block costs 40 Stamina with a dagger or katana, and 10 with a greatsword or greataxe. If you start less than 0.3 seconds before the hit, you parry it. You then take no damage and stun the attacker for 1.5 seconds.",
        },
        {
          id: "dodging",
          title: "Dodging",
          text: `Most shots and charges can't be blocked, so you have to dodge them. Every dodge moves you about 2 m and costs ${n.moving.dodgeStamina} Stamina.`,
        },
        {
          id: "stamina",
          title: "Stamina",
          text: "When you're almost out of Stamina, you deal less damage with melee weapons, down to half.",
        },
        {
          id: "durability",
          title: "Durability",
          text: `Weapons, armor and slates wear out after ${n.uses} hits, shots or casts. After that, they only have ${n.broken.item}% of their damage, armor or effect. A loading screen mentions Repair Kits and blacksmiths, but the Demo has neither.`,
        },
      ],
    },
    {
      id: "weapons",
      title: "Weapon kinds",
      advice: "While you hold the button for a heavy attack, you move more slowly.",
      lead: "You can't attack with a melee weapon when you have no Stamina left. Katanas, greatswords and greataxes reach about equally far, just under 2 m.",
      notes: [],
    },
    {
      id: "moving",
      title: "Moving",
      advice: "Running, jumping and swimming cost no Stamina, but it doesn't refill while you run.",
      lead: `Your Stamina starts to refill one second after you last used it. It then takes ${n.moving.refill.to} seconds to fill an empty bar with Agility 1, and ${n.moving.refill.from} seconds with Agility 10.`,
      notes: [
        {
          id: "falling",
          title: "Falling",
          text: `You can fall ${n.moving.fall.free} m without getting hurt. A deeper fall costs ${n.moving.fall.least} health and ${n.moving.fall.eachMeter} more for each further meter, for example ${n.moving.fall.least + 20 * n.moving.fall.eachMeter} for ${n.moving.fall.free + 20} m. You don't get hurt when you land in water, after you drink a Potion of Lesser Slowfall or when you fall down after flying with Levitation.`,
        },
        {
          id: "breath",
          title: "Breath",
          text: `You can stay under water for ${n.moving.breath.seconds} seconds, and ${n.moving.breath.eachEndurance} seconds longer for each point of Endurance. After that, you lose about ${Math.round(n.moving.breath.damage)} health per second. Your breath is full again as soon as you come up. The game says that Athletics gives you more breath, but in the Demo it doesn't.`,
        },
        {
          id: "whirlpools",
          title: "Whirlpools",
          text: "In some places of the sea, a whirlpool appears when you swim close to it. It takes 20 health about every 2 seconds until you get away from it.",
        },
        {
          id: "speed",
          title: "Speed",
          text: `Athletics makes you run faster and jump higher. A loading screen says the same of Agility, but with Agility ${n.agility.points} you only run ${n.agility.faster}% faster than with Agility 1.`,
        },
      ],
    },
    {
      id: "effects",
      title: "Status effects",
      advice:
        "You see your effects in the lower right corner, beside the small map. To see an effect's name and how long it lasts, open your inventory and hover over its icon.",
      lead: "The effects on an enemy are below its health bar.",
      notes: [],
    },
    {
      id: "sneaking",
      title: "Sneaking",
      advice:
        "Crouch and come up from behind. Enemies can't see you there, but they can still hear your steps.",
      lead: inFront,
      notes: [
        {
          id: "unnoticed",
          title: "Attacks from hiding",
          text: "If you attack while crouched and the enemy hasn't noticed you, you deal 1.5 times the damage, or twice the damage with an arrow.",
        },
        {
          id: "noise",
          title: "Noise",
          text: `Running is louder than walking, and you make no sound while you stand still. Enemies also hear you much less through walls and rocks. Your footsteps are ${n.muffled}% quieter while you wear the Thieves Backpack.`,
        },
      ],
    },
    {
      id: "armor",
      title: "Armor",
      advice:
        "Armor takes the same amount of damage off every hit, so it helps most against many weak hits.",
      lead: `You always take at least ${n.armor.least}% of the damage, no matter how much armor you wear.`,
      notes: [],
    },
    {
      id: "spells",
      title: "Spells",
      advice:
        "You don't learn spells. You cast them with staves, scrolls and slates, and all of them cost Mana.",
      lead: "Every character can use staves and scrolls. Most slates need a certain skill level for their full effect.",
      notes: [
        {
          id: "mana",
          title: "Mana",
          text: "Your Mana refills by itself, except while you attack or aim. Intelligence gives you more Mana.",
        },
      ],
    },
    {
      id: "potions",
      title: "Potions",
      advice:
        "If you drink a second health potion while the first one is still working, their durations add up and you get the full effect of both. If you drink a second Potion of Speed or a similar potion, you only restart the timer.",
      lead: `The higher your Alchemy, the stronger your potions. Below Alchemy ${n.fullAlchemy}, they do less than their description says. Food always has its full effect.`,
      notes: [],
    },
    {
      id: "lockpicking",
      title: "Lockpicking",
      advice:
        "You need a lockpick in your inventory to try a locked door or chest. Every failed attempt breaks one.",
      lead: `You find ${n.firstPicks} in the first cave, and Gekki sells them for ${n.lockpick} Diyuul each. All locks in the Demo are Very Easy or Easy. If a lock belongs to someone, picking it is a crime, and your bounty goes up by ${n.bounties.lock} for every attempt that someone sees. The game shows your chance ${n.lock.real - n.lock.shown} percentage points too low, for example ${n.lock.shown}% instead of ${n.lock.real}%.`,
      notes: [],
    },
    {
      id: "bounty",
      title: "Crime and bounty",
      advice:
        "An action is a crime if its text is red. If someone sees you commit a crime, you get a bounty.",
      lead: `It disappears if you kill everyone who saw it. A loading screen says that the guards come at a bounty of 100, but in the Demo they only come at ${n.guards.stopAt}.`,
      notes: [
        {
          id: "stolen",
          title: "Stolen items",
          text: "Gekki is the only merchant who buys stolen items, even if nobody saw you take them. The guards confiscate them when you pay your bounty or go to jail.",
        },
        {
          id: "pickpocketing",
          title: "Pickpocketing",
          text: "Crouch behind someone to pickpocket them. You have a better chance with more Thievery, but in the Demo a worse one with more Agility. The chance is also lower for heavy or valuable items and for people of a high level.",
        },
      ],
    },
    {
      id: "money",
      title: "Trading",
      advice:
        "Merchants charge about three times the value of an item, and they pay you less than a third of it.",
      lead: "You get better prices with more Speech and Charisma, and with a good reputation with the merchant's faction.",
      notes: [
        {
          id: "selling",
          title: "Hiamo or Gekki",
          text: `Gekki pays twice as much as Hiamo for light and heavy armor, scrolls, slates, staves and backpacks. A merchant can't pay more Diyuul than they have, so you may need Hiamo for expensive items. She has ${n.merchants[0]!.money} Diyuul and gets new money after ${n.merchantDays} days.`,
        },
        {
          id: "stacks",
          title: "Part of a stack",
          text: "If you click a stack of items while you trade, a window with a slider opens. Choose how many you want to move, then click Transfer. The same window opens at a chest and when you drop items.",
        },
      ],
    },
    {
      id: "night",
      title: "Day and night",
      advice: "It's dark outside from about 19:00 to 5:00. You can press T to wait until morning.",
      lead: `Caves are dark all day. There are ${n.torches} torches right behind the entrance of the Katsowa Coastal Cavern.`,
      notes: [
        {
          id: "torches",
          title: "Torches",
          text: "Put a torch on a quickslot and press its number to hold it. It lights up about 10 m around you and doesn't burn out. You can't hold a weapon at the same time, but you can still cast slates.",
        },
        {
          id: "night-eye",
          title: "Amulet of The Delver",
          text: "You can see better in dark places while you wear the Amulet of The Delver, and you can hold a weapon at the same time. By day it has no effect. You find it in a chest under water in the Bubbledew Cavern, right below the Glowing Cave Jellyfish.",
        },
        {
          id: "brightness",
          title: "Brightness",
          text: "You can change the brightness on the Game page of the options.",
        },
        {
          id: "moon",
          title: "Moon and sun",
          text: "Some chests and doors are only there at certain hours. Moon Kissed ones appear from 20:00 to 4:00, and Sun Kissed ones from 8:00 to 16:00.",
          pictures: [
            {
              name: "moon-chest-night",
              alt: "A glowing blue chest in the grass",
              caption: "22:00",
            },
            { name: "moon-chest-noon", alt: "The same grass without the chest", caption: "12:00" },
          ],
        },
        {
          id: "resting",
          title: "Resting",
          text: "Press T to wait for 1 to 23 hours. You can do this in caves too, but not in the air, while you swim or when an enemy is within 15 m. You don't get back any Health, Mana or Stamina, and your potions keep their remaining time.",
        },
        {
          id: "respawning",
          title: "Respawning",
          text: "Creatures don't respawn, and their bodies stay where they are. You can walk over a body that blocks your way. A container doesn't refill after you take something from it. If you take nothing, you can find different things in it when you come back. Some plants grow back, such as Isani Mushrooms after a day and Buni Roots after 4 days. Merchants have new goods one or two nights after you buy something from them.",
        },
      ],
    },
    {
      id: "levels",
      title: "Levels",
      advice:
        "You get XP for killing enemies, for completing quests and for replies that need a certain trait, skill or attribute.",
      lead: `Every level gives you ${n.perLevel.points} skill points. You can put up to ${n.perLevel.skill} of them into one skill, or up to ${n.perLevel.major} into a major skill. You can't raise attributes after character creation. Enemies keep their level when you level up.`,
      notes: [
        {
          id: "skills",
          title: "Items above your skill",
          text: `You can use weapons and armor even if your skill is too low for them, but they only have ${n.belowSkill.item}% of their damage or armor. Slates get weaker as well. While you wear or hold such an item, you see "SK" with a red arrow above your effects.`,
        },
        {
          id: "replies",
          title: "XP for replies",
          text: `A reply that needs a trait, a skill or an attribute gives you between ${n.replies.least} and ${n.replies.most} XP when you choose it for the first time. The list of traits shows the replies of each trait.`,
        },
        {
          id: "plants",
          title: "XP for plants",
          text: "You get 10 XP for picking Pearl Lichen and 5 XP for an Isani Mushroom. The mushrooms grow back after a day, and Pearl Lichen after 14 days.",
        },
      ],
    },
    {
      id: "controls",
      title: "Controls",
      advice: "Press F5 to save the game and F9 to load that save.",
      lead: "The game also saves automatically every 5 minutes and after every loading screen.",
      notes: [
        {
          id: "third-person",
          title: "Third person",
          text: "Press V to switch between first and third person. While you hold a weapon, this only works if you allow it in the options.",
        },
        {
          id: "saves",
          title: "Demo saves",
          text: "You can't load a save from the Demo in the Early Access version. If you found a plushie or finished the Endings Challenge in the Demo during Steam Next Fest, from 23 February to 3 March 2026, you get a reward in the Early Access version. It is too late to earn one now. If you have earned one, don't delete your saves of the Demo, because the game looks for a file in their folder. You can uninstall the Demo itself. On Windows, the folder is %USERPROFILE%\\AppData\\LocalLow\\Spellcast Studios\\Ardenfall Demo 2025\\Saves.",
        },
        {
          id: "controller",
          title: "Controller and Steam Deck",
          text: "To put an item on the quickslot wheel with a controller, select it in your inventory and hold Y. The Demo also supports the Steam Deck, but some of its text is small there.",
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
