// The page "How the game works" for Demo 0.0.10.91. sources.md beside this file names the evidence. Every number that
// the documents hold comes in through `Numbers`, so a new export changes the page without a change here.
import type { BasicsDocument } from "../../../../pipeline/src/publish/document.ts";

export const title = "How the game works";
/** Whom a player pays a bounty in Bisawa, or who takes them to jail. */
export const guards: readonly string[] = ["Iago the Old", "Delver Nisa"];
export const intro = "Rules of the Ardenfall Demo that the game itself doesn't explain.";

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
  javak: { start: string; seconds: string; skill: string };
  slate: string;
  lockpick: string;
  /** How many hits, shots or casts an item lasts. */
  uses: string;
}

export interface Table {
  head: string[];
  /** The first cell of a row is its name. */
  rows: string[][];
}
/** One thing with its number, such as the price of a bed. */
export interface Row {
  name: string;
  value?: string;
  unit?: string;
  text?: string;
}
/** A paragraph, rows or a table. */
export type Block = string | Row[] | Table;
export interface Part {
  id: string;
  title: string;
  /** Whether it stands in the narrow column beside the long parts. */
  isBeside?: boolean;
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
  Javak: "/creatures/javak",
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
        "Your health doesn't come back by itself.",
        [
          {
            name: "Potion of Lesser Restore Health",
            value: n.potion.start,
            unit: "health",
            text: `Over ${n.potion.seconds} seconds for a new character, and ${n.potion.full} with Alchemy ${n.fullAlchemy}. Hiamo and Hermit Yogek always sell it for ${n.potion.price} Diyuul.`,
          },
          {
            name: "Common Meat",
            value: n.food.meat,
            unit: "health",
            text: `Over ${n.food.seconds} seconds. Food needs no skill.`,
          },
          {
            name: "Anduli",
            value: n.food.anduli,
            unit: "health",
            text: `Over ${n.food.seconds} seconds.`,
          },
          {
            name: "Zoa",
            value: n.heal,
            unit: "Diyuul",
            text: 'Heals you completely in Bisawa, for free after you complete "Between a rock and a hard place". After A Violent End you can\'t ask him anymore.',
          },
          {
            name: "Chasa",
            value: n.bed,
            unit: "Diyuul",
            text: 'Rents you a bed in Bisawa once she trusts you. It\'s free after you complete "A Lantern for the Sea" or "Between a rock and a hard place", except after A Violent End. You wake up at 6:00 with full health.',
          },
          {
            name: "Glowing red mist",
            value: "About 50",
            unit: "health",
            text: "Each time you step into it. It's on the ground in three places in the Katsowa Coastal Cavern, the first cave.",
          },
        ],
        "Resting with T only passes time. You can't rest within 15 m of an enemy.",
      ],
    },
    {
      id: "fighting",
      title: "Fighting",
      isBeside: true,
      blocks: [
        "Heavy attacks, headshots and stealth attacks do the most damage.",
        [
          {
            name: "Headshot",
            value: `${n.headshot}x damage`,
            text: "With a bow or a throwing weapon. The same goes for arrows and shots that hit you in the head.",
          },
          {
            name: "Stealth attack",
            text: "You get the bonus while you're crouching and your target hasn't noticed you.",
          },
          {
            name: "Stun and bleeding",
            text: "Melee weapons only cause them with heavy attacks. Bows and throwing weapons can do it with every hit.",
          },
          { name: "Arrows", text: "Their damage is added to the damage of the bow." },
        ],
      ],
    },
    {
      id: "armor",
      title: "Armor",
      isBeside: true,
      blocks: [
        `The armor of everything you wear is added up and taken off each hit, so it helps most against weak hits. At least ${n.armor.least}% of a hit gets through. The game calls armor Damage Threshold.`,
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
        "You get a bounty for crimes that someone sees. If all the witnesses die, the bounty is gone.",
        [
          {
            name: "Stealing or failing to pickpocket",
            value: `${n.bounties.theftTimes}x the value`,
            text: `At least ${n.bounties.theftLeast}.`,
          },
          {
            name: "Picking someone's lock or using a stolen key",
            value: `${n.bounties.lock}`,
            text: "For each attempt.",
          },
          {
            name: "Hurting someone",
            value: `${n.bounties.assault}`,
            text: "Once for each person.",
          },
          { name: "Killing someone", value: n.bounties.kill.toLocaleString("en-US") },
        ],
        "Gekki and Hermit Yogek don't belong to Bisawa, so killing them brings no bounty.",
        `${guards.join(" and ")} are the guards of Bisawa. They run up to you at a bounty of ${n.guards.stopAt} or more. You can pay in Diyuul, go to jail, attack or run away. Below ${n.guards.stopAt}, talk to one of them to pay.`,
        `Paying takes no time. Jail takes a day per ${n.guards.bountyForDay} bounty, and you lose your XP towards the next level.`,
        "To pickpocket someone, crouch behind them where they don't see you. You can't take what they're wearing. Thievery makes it easier. Their level, the weight and value of the item and your own Agility make it harder.",
      ],
    },
    {
      id: "stolen",
      title: "Stolen things",
      isBeside: true,
      blocks: [
        "Anything you take from its owner counts as stolen, even if nobody saw it. Only Gekki buys stolen and illegal things. If you pay a bounty or go to jail, you lose all the stolen things you're carrying.",
      ],
    },
    {
      id: "money",
      title: "Money and trade",
      blocks: [
        `A merchant pays a new character about ${n.sells.share}% of an item's value, or ${n.sells.other}% for items they don't deal in. You get more with higher Speech and Charisma. Merchants can't pay more than the money they have, and get it back after ${n.merchantDays} days.`,
        n.merchants.map(({ name, where, money, takesStolen }) => ({
          name,
          value: money,
          unit: "Diyuul",
          text: `${where}.${takesStolen ? " Buys stolen things." : ""}`,
        })),
        `Iago the Old gives you 200 Diyuul for "Between a rock and a hard place" if you ask him. Chests hold ${n.finds.chests}, many barrels and crates ${n.finds.boxes}.`,
      ],
    },
    {
      id: "spells",
      title: "Your first spell",
      isBeside: true,
      blocks: [
        "There are two in the Katsowa Coastal Cavern, the first cave.",
        [
          {
            name: "Stave of Lesser Frost Shot",
            text: `Needs no skill. With a new character it does ${n.stave.shot[0]} Frost damage on impact and ${n.stave.shot[1]} more over ${n.stave.shot[2]} seconds. The right mouse button casts Ice Spike for ${n.stave.spike[0]} damage and ${n.stave.spike[1]} more over ${n.stave.spike[2]} seconds.`,
          },
          {
            name: "Slate of Lesser Summon Javak",
            text: `Summons a Javak that fights for you. It stays for ${n.javak.start} seconds, or ${n.javak.seconds} with Conjuring Magic ${n.javak.skill}.`,
          },
        ],
        `There are also two scrolls, Ice Spike and Lightning Spirit. Each works once. Hiamo sells slates for ${n.slate} Diyuul, with a different selection each day.`,
      ],
    },
    {
      id: "skills",
      title: "Attributes and skills",
      blocks: [
        "Weapons, armor, potions and spells get stronger with your attributes and skills. The table shows how much of the listed number you get. A new character has 5 in an average attribute and 3 in most skills.",
        {
          head: ["Kind", "New character", learned(trained), learned(best)],
          rows: [
            shares("Melee weapon", "melee"),
            shares("Throwing weapon", "thrown"),
            shares("Bow", "bow"),
            shares("Armor", "armor"),
            shares("Potion", "potion"),
            shares("Spell", "spell"),
          ],
        },
        "Strength is for heavy weapons and bows, Agility for light weapons and throwing weapons, and Intelligence for spells. Skill hardly changes the damage of a bow. For armor and potions only the skill matters.",
        `If your skill is too low for an item, you only get ${n.belowSkill.item}% of its damage, armor or strength and ${n.belowSkill.enchantments}% of its enchantments. Scrolls need no skill.`,
      ],
    },
    {
      id: "potions",
      title: "Potions and food",
      isBeside: true,
      blocks: [
        `The potions you drink get stronger with Alchemy. At Alchemy ${n.fullAlchemy} they do what their text says. The duration never changes. Food always does what its text says. You can't brew in the Demo.`,
        "If you take two of the same kind:",
        [
          {
            name: "Health, mana, stamina and resistance potions",
            text: "Last longer, so two of them restore twice as much.",
          },
          {
            name: "Speed potions and most food",
            text: "Just start over, so the second one is wasted.",
          },
          { name: "Alcohol", text: "Keeps you drunk for longer." },
        ],
      ],
    },
    {
      id: "durability",
      title: "Durability",
      isBeside: true,
      blocks: [
        `Weapons, armor and slates in the Demo break after ${n.uses} hits, shots or casts. You can still use them, but only with ${n.broken.item}% of their damage, armor or strength and ${n.broken.enchantments}% of their enchantments. Nobody in the Demo repairs them.`,
      ],
    },
    {
      id: "levels",
      title: "Levels",
      isBeside: true,
      blocks: [
        "Each level needs more XP than the one before.",
        {
          head: ["Your level", "XP for the next one"],
          rows: n.levels.map(({ level, xp }) => [`${level}`, `${xp}`]),
        },
        `At level 1 you can carry ${light.weight} with ${light.endurance} Endurance and ${strong.weight} with ${strong.endurance}.`,
      ],
    },
  ];
}
type Strength = BasicsDocument["strengths"][number];
type Carry = BasicsDocument["carries"][number];
