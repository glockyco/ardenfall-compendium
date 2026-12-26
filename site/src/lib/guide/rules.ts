// The page "How the game works" for Demo 0.0.10.91. sources.md beside this file names the evidence. Every number that
// the documents hold comes in through `Numbers`, so a new export changes the page without a change here.
import type { BasicsDocument } from "../../../../pipeline/src/publish/document.ts";

export const title = "How the game works";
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
        "Your health doesn't come back by itself. You can heal in these ways:",
        [
          `A Potion of Lesser Restore Health gives a new character ${n.potion.start} health over ${n.potion.seconds} seconds. You need Alchemy ${n.fullAlchemy} for the full ${n.potion.full}. Hiamo and Hermit Yogek always sell it for ${n.potion.price} Diyuul.`,
          `Food needs no skill and heals over ${n.food.seconds} seconds. Common Meat restores ${n.food.meat} health and Anduli ${n.food.anduli}.`,
          `Zoa in Bisawa heals you completely for ${n.heal} Diyuul, or for free after you complete "Between a rock and a hard place". After A Violent End you can't ask him anymore.`,
          `Chasa in Bisawa rents you a bed for ${n.bed} Diyuul once she trusts you. It's free after you complete "A Lantern for the Sea" or "Between a rock and a hard place", except after A Violent End. You wake up at 6:00 with full health.`,
          "There's glowing red mist on the ground in three places in the Katsowa Coastal Cavern, where you start. You get about 50 health each time you step into it.",
        ],
        "Resting with T only passes time. You can't rest within 15 m of an enemy.",
      ],
    },
    {
      id: "fighting",
      title: "Fighting",
      blocks: [
        "Heavy attacks, headshots and stealth attacks do the most damage.",
        [
          "Melee weapons only stun or cause bleeding with heavy attacks. Bows and throwing weapons can do it with every hit.",
          "Arrow damage is added to the damage of the bow.",
          `A headshot with a bow or a throwing weapon does ${n.headshot === 2 ? "twice" : `${n.headshot} times`} the damage. The same goes for arrows and shots that hit you in the head.`,
          "You get the stealth bonus while you're crouching and your target hasn't noticed you.",
        ],
      ],
    },
    {
      id: "armor",
      title: "Armor",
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
        {
          head: ["Crime", "Bounty"],
          rows: [
            ["Stealing or failing to pickpocket", `${n.bounties.theftTimes === 2 ? "Twice" : `${n.bounties.theftTimes} times`} the value, at least ${n.bounties.theftLeast}`], // prettier-ignore
            ["Each attempt to pick someone's lock, or using a stolen key", `${n.bounties.lock}`],
            ["Hurting someone", `${n.bounties.assault}, once for each person`],
            ["Killing someone", n.bounties.kill.toLocaleString("en-US")],
          ],
        },
        "Gekki and Hermit Yogek don't belong to Bisawa, so killing them brings no bounty.",
        `Iago the Old and Delver Nisa are the guards of Bisawa. They run up to you at a bounty of ${n.guards.stopAt} or more. You can pay in Diyuul, go to jail, attack or run away. Below ${n.guards.stopAt}, talk to one of them to pay.`,
        `Paying takes no time. Jail takes a day per ${n.guards.bountyForDay} bounty, and you lose your XP towards the next level.`,
        "To pickpocket someone, crouch behind them where they don't see you. You can't take what they're wearing. Thievery makes it easier. Their level, the weight and value of the item and your own Agility make it harder.",
      ],
    },
    {
      id: "stolen",
      title: "Stolen things",
      blocks: [
        "Anything you take from its owner counts as stolen, even if nobody saw it. Only Gekki buys stolen and illegal things. If you pay a bounty or go to jail, you lose all the stolen things you're carrying.",
      ],
    },
    {
      id: "money",
      title: "Money and trade",
      blocks: [
        `A merchant pays a new character about ${n.sells.share}% of an item's value, or ${n.sells.other}% for items they don't deal in. You get more with higher Speech and Charisma. Merchants can't pay more than the money they have, and get it back after ${n.merchantDays} days.`,
        {
          head: ["Merchant", "Where", "Diyuul", "Buys stolen things"],
          rows: n.merchants.map(({ name, where, money, takesStolen }) => [
            name,
            where,
            money,
            takesStolen ? "Yes" : "No",
          ]),
        },
        `Iago the Old gives you 200 Diyuul for "Between a rock and a hard place" if you ask him. Chests hold ${n.finds.chests}, many barrels and crates ${n.finds.boxes}.`,
      ],
    },
    {
      id: "spells",
      title: "Your first spell",
      blocks: [
        "There are two in the Katsowa Coastal Cavern, where you start:",
        [
          `The Stave of Lesser Frost Shot needs no skill. With a new character it does ${n.stave.shot[0]} Frost damage on impact and ${n.stave.shot[1]} more over ${n.stave.shot[2]} seconds. The right mouse button casts Ice Spike for ${n.stave.spike[0]} damage and ${n.stave.spike[1]} more over ${n.stave.spike[2]} seconds.`,
          `The Slate of Lesser Summon Javak summons a Javak that fights for you. With Conjuring Magic ${n.javak.skill} it stays at least ${n.javak.seconds} seconds.`,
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
          "Strength is for heavy weapons and bows, Agility for light weapons and throwing weapons, and Intelligence for spells.",
          "Skill hardly changes the damage of a bow. For armor and potions only the skill matters.",
          `If your skill is too low for an item, you only get ${n.belowSkill.item}% of its damage, armor or strength and ${n.belowSkill.enchantments}% of its enchantments. Scrolls need no skill.`,
        ],
      ],
    },
    {
      id: "potions",
      title: "Potions and food",
      blocks: [
        `The potions you drink get stronger with Alchemy. At Alchemy ${n.fullAlchemy} they do what their text says. The duration never changes. Food always does what its text says. You can't brew in the Demo.`,
        "If you take two of the same kind:",
        [
          "Health, mana, stamina and resistance potions last longer, so two of them restore twice as much.",
          "Speed potions and most food just start over, so the second one is wasted.",
          "Alcohol keeps you drunk for longer.",
        ],
      ],
    },
    {
      id: "durability",
      title: "Durability",
      blocks: [
        `Weapons, armor and slates in the Demo break after ${n.uses} hits, shots or casts. You can still use them, but only with ${n.broken.item}% of their damage, armor or strength and ${n.broken.enchantments}% of their enchantments. Nobody in the Demo repairs them.`,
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
        `At level 1 you can carry ${light.weight} with ${light.endurance} Endurance and ${strong.weight} with ${strong.endurance}.`,
      ],
    },
  ];
}
type Strength = BasicsDocument["strengths"][number];
type Carry = BasicsDocument["carries"][number];
