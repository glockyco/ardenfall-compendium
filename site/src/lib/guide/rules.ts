// The page "How the game works" for Demo 0.0.10.91. sources.md beside this file names the evidence. Every number that
// the documents hold comes in through `Numbers`, so a new export changes the page without a change here.
import type { BasicsDocument } from "../../../../pipeline/src/publish/document.ts";

export const title = "How the game works";
export const intro =
  "What the Ardenfall Demo doesn't explain itself: how you heal, what armor and skills do, what a crime costs and who buys what you find.";

/** What the documents of single things say, beside the numbers of the rules. */
export interface Numbers extends BasicsDocument {
  /** What a Potion of Lesser Restore Health restores: by its text, and for a new character. */
  potion: { full: string; start: string; seconds: string; price: string };
  food: { meat: string; anduli: string; seconds: string };
  /** What people ask for a healing and for a bed. */
  heal: string;
  bed: string;
  merchants: { name: string; where: string; money: string; takesStolen: boolean }[];
  /** The share of the value that a new character gets. */
  sells: { share: string; other: string };
  finds: { chests: string; boxes: string };
  /** The lowest numbers of the two attacks: at once, over time and for how many seconds. */
  stave: { shot: [string, string, string]; spike: [string, string, string] };
  javak: { seconds: string; skill: string };
  slate: string;
  /** How many hits, shots or casts an item lasts. */
  uses: string;
}

export interface Table {
  head: string[];
  /** The first cell of a row is its name. */
  rows: string[][];
}
/** A paragraph, a list or a table. */
export type Block = string | string[] | Table;
export interface Part {
  id: string;
  title: string;
  blocks: Block[];
}

/** The names that lead to a page. A part links each of them where it stands first. */
export const links: Record<string, string> = {
  "Potion of Lesser Restore Health": "/items/potion-of-restore-health",
  "Common Meat": "/items/meat",
  Anduli: "/items/anduli",
  Hiamo: "/people/hiamo",
  "Hermit Yogek": "/people/hermit-yogek",
  Gekki: "/people/gekki",
  Zoa: "/people/zoa",
  Chasa: "/people/chasa",
  "Iago the Old": "/people/iago-the-old",
  Bisawa: "/places/bisawa",
  "Sinang Hollow": "/places/sinang-hollow",
  "Katsowa Coastal Cavern": "/places/katsowa-coastal-cavern",
  "Between a rock and a hard place": "/quests/between-a-rock-and-a-hard-place",
  "A Lantern for the Sea": "/people/chasa#quests",
  "if you ask him": "/quests/between-a-rock-and-a-hard-place#gold",
  "Stave of Lesser Frost Shot": "/items/stave-of-frost-shot",
  "Slate of Lesser Summon Javak": "/items/slate-of-summon-javak",
  "Ice Spike": "/spells/ice-spike",
  "Lightning Spirit": "/spells/lightning-spirit",
  "Stolen things": "#stolen",
  "stolen things": "#stolen",
};

export function partsOf(n: Numbers): Part[] {
  const [start, trained, best] = n.strengths as [Strength, Strength, Strength];
  const shares = (name: string, of: Exclude<keyof Strength, "attribute" | "skill">) => [
    name,
    ...[start, trained, best].map((each) => `${each[of]}%`),
  ];
  const learned = ({ attribute, skill }: Strength) => `Attribute ${attribute}, skill ${skill}`;
  const [light, strong] = n.carries as [Carry, Carry];
  return [
    {
      id: "healing",
      title: "Healing",
      blocks: [
        "Your health doesn't come back by itself. These things restore it:",
        [
          `A Potion of Lesser Restore Health gives a new character ${n.potion.start} health over ${n.potion.seconds} seconds. Its text says ${n.potion.full}, which takes Alchemy ${n.fullAlchemy}. Hiamo and Hermit Yogek always sell it for ${n.potion.price} Diyuul.`,
          `Food needs no skill, but takes ${n.food.seconds} seconds. Common Meat restores ${n.food.meat} health and Anduli ${n.food.anduli}.`,
          `Zoa in Bisawa heals you completely for ${n.heal} Diyuul, and for free once you have completed "Between a rock and a hard place". After A Violent End you can't ask her anymore.`,
          `Chasa in Bisawa rents you a bed for ${n.bed} Diyuul once she trusts you. It is free once you have completed "A Lantern for the Sea" or "Between a rock and a hard place", except after A Violent End. You wake up at 6:00 with full health.`,
          "Red mist glows on the ground in three places of the Katsowa Coastal Cavern, where you start. Each time you step into it, you get back about 50 health.",
        ],
        "When you rest with T, only the time passes. You can't rest within 15 m of an enemy.",
      ],
    },
    {
      id: "fighting",
      title: "Fighting",
      blocks: [
        "Heavy attacks, headshots and stealth attacks do the most damage.",
        [
          "A melee weapon stuns or makes someone bleed only with a heavy attack. Bows and throwing weapons can do it with every hit.",
          "The damage of an arrow is added to that of the bow.",
          `A headshot with a bow or a throwing weapon does ${n.headshot === 2 ? "twice" : `${n.headshot} times`} the damage. So does an arrow or a shot that hits your own head.`,
          "The bonus for a stealth attack counts while you crouch and your target hasn't noticed you.",
        ],
      ],
    },
    {
      id: "armor",
      title: "Armor",
      blocks: [
        `The armor of everything that you wear counts together. It takes its number off each hit, so it helps most against weak ones. At least ${n.armor.least}% of a hit gets through. The game calls the number Damage Threshold.`,
        {
          head: ["Hit", `Damage left with ${n.armor.rating} armor`],
          rows: n.armor.hits.map(({ hit, left }) => [`${hit}`, `${left}`]),
        },
      ],
    },
    {
      id: "bounty",
      title: "Crime and bounty",
      blocks: [
        "A bounty is what you owe for the crimes that someone saw. Without a witness there is none, and if all witnesses die, it is gone.",
        {
          head: ["Crime", "Bounty"],
          rows: [
            ["Stealing, or failing to pickpocket", `${n.bounties.theftTimes === 2 ? "Twice" : `${n.bounties.theftTimes} times`} the value, at least ${n.bounties.theftLeast}`], // prettier-ignore
            ["Each try at picking someone's lock, or using a stolen key", `${n.bounties.lock}`],
            ["Hurting someone", `${n.bounties.assault}, once for each person`],
            ["Killing someone", n.bounties.kill.toLocaleString("en-US")],
          ],
        },
        "Gekki and Hermit Yogek don't belong to Bisawa, so killing them brings no bounty.",
        `Iago the Old and Delver Nisa are the guards of Bisawa. At a bounty of ${n.guards.stopAt} or more, they run up to you. You can pay it in Diyuul, go to jail, attack or run away. Below ${n.guards.stopAt}, you can pay when you talk to one of them.`,
        `Paying takes no time. Jail takes a day for every ${n.guards.bountyForDay} bounty, and you lose all the XP that you have towards the next level.`,
        "To pickpocket someone, crouch behind them where they don't see you. You can't take what they wear. Their level and the weight and value of the thing make it harder, and so does Agility of your own. Thievery makes it easier.",
      ],
    },
    {
      id: "stolen",
      title: "Stolen things",
      blocks: [
        "Everything that you take from its owner counts as stolen, even if nobody saw it. Only Gekki buys it, and he takes illegal things too. When you pay a bounty or go to jail, you lose everything stolen that you carry.",
      ],
    },
    {
      id: "money",
      title: "Money and trade",
      blocks: [
        `A merchant pays a new character about ${n.sells.share}% of the value, and ${n.sells.other}% for things that they don't deal in. More Speech and Charisma bring more. Nobody pays more than the money they have, and they have it again after ${n.merchantDays} days.`,
        {
          head: ["Merchant", "Where", "Diyuul", "Buys stolen things"],
          rows: n.merchants.map(({ name, where, money, takesStolen }) => [
            name,
            where,
            money,
            takesStolen ? "Yes" : "No",
          ]),
        },
        `Iago the Old gives you 200 Diyuul for "Between a rock and a hard place" if you ask him. Chests hold ${n.finds.chests}, and many barrels and crates ${n.finds.boxes}.`,
      ],
    },
    {
      id: "spells",
      title: "Your first spell",
      blocks: [
        "You find two in the Katsowa Coastal Cavern, where you start:",
        [
          `The Stave of Lesser Frost Shot needs no skill. For a new character it does ${n.stave.shot[0]} Frost damage when it hits and ${n.stave.shot[1]} more over ${n.stave.shot[2]} seconds. The other mouse button casts Ice Spike, with ${n.stave.spike[0]} and ${n.stave.spike[1]} more over ${n.stave.spike[2]} seconds.`,
          `The Slate of Lesser Summon Javak calls a Javak to fight for you, for at least ${n.javak.seconds} seconds with Conjuring Magic ${n.javak.skill}.`,
        ],
        `Two scrolls lie there too, Ice Spike and Lightning Spirit. Each works once. Hiamo sells slates for ${n.slate} Diyuul, with a different choice each day.`,
      ],
    },
    {
      id: "skills",
      title: "Attributes and skills",
      blocks: [
        "Your attribute and your skill decide how much you get of the number on a weapon, a piece of armor, a potion or a spell. A new character has 5 in an average attribute and 3 in most skills.",
        {
          head: ["", "New character", learned(trained), learned(best)],
          rows: [
            shares("Melee weapon", "melee"),
            shares("Throwing weapon", "thrown"),
            shares("Bow", "bow"),
            shares("Armor", "armor"),
            shares("Potion", "potion"),
            shares("Spell", "spell"),
          ],
        },
        [
          "Strength counts for heavy weapons and bows, Agility for light weapons and throwing weapons, and Intelligence for spells.",
          "A bow gets hardly anything from its skill. Armor and potions depend on their skill alone.",
          `Below the skill that it asks for, an item has only ${n.belowSkill.item}% of its damage, armor or strength and ${n.belowSkill.enchantments}% of its enchantments. A scroll asks for no skill.`,
        ],
      ],
    },
    {
      id: "potions",
      title: "Potions and food",
      blocks: [
        `Alchemy decides how strong a potion is that you drink. At Alchemy ${n.fullAlchemy} it does what its text says. How long it lasts never changes. Food always does what its text says. You can't brew in the Demo.`,
        "Taking two of a kind isn't always worth it:",
        [
          "Potions of health, mana, stamina and resistance last longer, so two of them restore twice as much.",
          "Speed potions and most food only start again, so the second one is wasted.",
          "Alcohol makes you drunk for longer.",
        ],
      ],
    },
    {
      id: "durability",
      title: "Durability",
      blocks: [
        `Weapons, armor and slates in the Demo last ${n.uses} hits, shots or casts. Then they are broken. You can still use them, but with ${n.broken.item}% of their damage, armor or strength and ${n.broken.enchantments}% of their enchantments. Nobody in the Demo repairs them.`,
      ],
    },
    {
      id: "levels",
      title: "Levels",
      blocks: [
        "Each level needs more XP than the one before.",
        {
          head: ["Your level", "XP for the next one"],
          rows: n.levels.map(({ level, xp }) => [`${level}`, `${xp}`]),
        },
        `Endurance decides how much you can carry: ${light.weight} at level 1 with ${light.endurance} Endurance, and ${strong.weight} with ${strong.endurance}.`,
      ],
    },
  ];
}
type Strength = BasicsDocument["strengths"][number];
type Carry = BasicsDocument["carries"][number];
