// The page "Demo guide" for Demo 0.0.10.91: the way through the Demo in the order in which a player meets things.
// sources.md beside this file names the evidence. A number that the documents hold comes in through `Finds`.

import { cavernPath, islandsPath } from "./islands.ts";

const CAVE = "katsowa-coastal-cavern";

export const title = "Demo guide";

/** What lies on the way, as the documents of the items say. */
export interface Finds {
  /** In Gekki's Cache. */
  cacheMoney: string;
  /** The potions behind the entrance of the cave, and those in the barrel at its exit. */
  potions: string;
  barrelPotions: string;
  scrolls: string;
  lockpicks: string;
  /** The skill that the Old Shortbow needs for its full damage. */
  marksman: string;
  /** Such as `6:00 to 12:00`. */
  hours: { stall: string; iago: string };
  /** What Iago pays after the quest. */
  iago: string;
  achievements: string;
  /** How long the Javak stays: for a new character, and with the skill that its slate needs. */
  javak: { start: string; trained: string; skill: string };
  /** The damage of a new character. */
  greataxe: string;
  katana: string;
  arrows: string;
  looterPotions: string;
  /** What a health potion costs, and what Zoa asks for healing. */
  potion: string;
  heal: string;
  /** Where the most money lies: on the skeleton on one island and in the monster on another. */
  skeletonMoney: string;
  ogobiMoney: string;
  /** How much more one can carry with the backpack that a player finds in a cave. */
  backpackWeight: string;
}

/** A place in an interior. */
interface Inside {
  inside: string;
  x: number;
  y: number;
  height: number;
}
/** A part inside a part. */
interface Section {
  title: string;
  /** A stop on the way through a cave. It gets the number of its part and a letter. */
  spot?: Inside;
  picture?: { name: string; alt: string };
  text?: string[];
  more?: { name: string; href: string }[];
}

export interface Part {
  id: string;
  title: string;
  /** Where it takes place in the world. A part in the same place as the one before has none. */
  spot?: { x: number; y: number };
  /** Our own captures by their name in `assets`, the photo of a place or the spot where someone stands. */
  pictures: { name?: string; place?: string; person?: string; alt: string }[];
  /** Someone whom the text names. The portrait stands beside it. */
  portrait?: { name: string; alt: string };
  text: string[];
  /** Names with a sentence each, below the text. */
  /** Whether the achievements stand below the text. */
  hasMedals?: true;
  sections?: Section[];
  /** Where the rest stands. */
  more?: { name: string; href: string }[];
}

/** The names that lead to a page. A part links each of them where it stands first. */
export const links: Record<string, string> = {
  Gekki: "/people/gekki",
  "Sinang Hollow": "/places/sinang-hollow",
  Bisawa: "/places/bisawa",
  "stolen things": "/game-mechanics#stolen",
  "Rusted Katana": "/items/rusted-katana",
  "Potion of Lesser Restore Health": "/items/potion-of-restore-health",
  "Scroll of Charming": "/items/scroll-of-charming",
  "Potions of Lesser Restore Health": "/items/potion-of-restore-health",
  "Katsowa Coastal Cavern": "/places/katsowa-coastal-cavern",
  "Wounded Looter": "/people/wounded-looter",
  "Reinforced Cuirass": "/items/reinforced-cuirass",
  "Rusted Greatsword": "/items/rusted-greatsword",
  "four torches": "/items/torch",
  hood: "/items/reinforced-hood",
  greaves: "/items/reinforced-greaves",
  "Treasured Ogobi": "/creatures/treasured-ogobi",
  "Stave of Lesser Frost Shot": "/items/stave-of-frost-shot",
  "Frost Shot": "/spells/frost-shot",
  "Ice Spike": "/spells/ice-spike",
  "Scrolls of Standard Ice Spike": "/items/scroll-of-ice-spike",
  "Slate of Lesser Summon Javak": "/items/slate-of-summon-javak",
  Hiamo: "/people/hiamo",
  Zoa: "/people/zoa",
  Chasa: "/people/chasa",
  "Iago the Old": "/people/iago-the-old",
  "Giant Creature": "/creatures/giant-creature",
  "Between a rock and a hard place": "/quests/between-a-rock-and-a-hard-place",
  Javak: "/creatures/javak",
  "Bubbledew Cavern": "/places/bubbledew-cavern",
  "Glowing Cave Jellyfish": "/items/glowing-cave-jellyfish",
  "Overburdened Treasured Ogobi": "/creatures/overburdened-treasured-ogobi",
  "Old Shortbow": "/items/old-shortbow",
  "Rusted Greataxe": "/items/rusted-greataxe",
  "Scrap Leather Backpack": "/items/scrap-leather-backpack",
  "Speech 5": "/character/speech",
  "Capitalist trait": "/character#capitalist",
  lockpicks: "/items/lockpick",
  "floating islands": islandsPath,
  "underwater passage": cavernPath,
  "Shell Katana": "/items/shell-katana",
  vent: "/quests/between-a-rock-and-a-hard-place#vent",
};

export function partsOf(n: Finds): Part[] {
  return [
    {
      id: "beach",
      title: "The beach",
      spot: { x: -394.9, y: -1128.5 },
      pictures: [],
      portrait: { name: "demo-gekki", alt: "Gekki, a man with horns and a green shirt" },
      text: [
        "You wake up on a beach after a shipwreck. Talk to Gekki at the campfire before you leave, because he only opens his shop in Sinang Hollow after that. He sells lockpicks there and is the only merchant who buys stolen things.",
        `Gekki's Cache, a little north of the fire, contains a Potion of Lesser Restore Health, a Scroll of Charming and ${n.cacheMoney} Diyuul.`,
        "Just east of the camp, vines block the entrance to a cave. Pick up the Rusted Katana in front of them and cut the vines with it.",
        "At the western end of the beach, an underwater passage leads to a small cave with a Shell Katana and a chest.",
      ],
    },
    {
      id: "cave",
      title: "The first cave",
      spot: { x: -372.5, y: -1098.2 },
      pictures: [
        {
          place: "katsowa-coastal-cavern",
          alt: "Ruins with burning torches stand in the water of a large cave",
        },
      ],
      text: [
        "You get from the beach to Bisawa through the Katsowa Coastal Cavern. Nothing in it belongs to anyone, so you can take whatever you find. Most creatures stop chasing you once you are more than 20 m away.",
      ],
      sections: [
        {
          title: "Torches at the entrance",
          spot: { inside: CAVE, x: 2615, y: -728, height: 34 },
          picture: {
            name: "demo-stave",
            alt: "A stave sticks in a flat rock, with burning torches on both sides",
          },
          text: [
            `Behind the entrance you find ${n.potions} Potions of Lesser Restore Health and the Stave of Lesser Frost Shot, which is stuck in a rock between burning torches. When you hold the stave, you cast Frost Shot with the left mouse button and Ice Spike with the right one. Every character can use it. You can also take four torches there for dark caves and for the night.`,
          ],
        },
        {
          title: "Shortbow and arrows",
          spot: { inside: CAVE, x: 2593, y: -778, height: 34 },
          text: [
            `You find the Old Shortbow here, together with ${n.arrows} arrows. You need Marksman ${n.marksman} to do its full damage.`,
          ],
        },
        {
          title: "Wounded Looter",
          spot: { inside: CAVE, x: 2611, y: -793, height: 33 },
          picture: {
            name: "demo-red-sparks",
            alt: "Red sparks float over a wooden floor and light up the rock behind it",
          },
          text: [
            "If you get hurt, step into the glowing red sparks near the Wounded Looter to heal.",
            "The Wounded Looter wears the Reinforced Cuirass and carries the Rusted Greatsword, which you can use without any skill. You can take both from his body if you kill him.",
          ],
        },
        {
          title: "Slate and lockpicks",
          spot: { inside: CAVE, x: 2612, y: -822, height: 33 },
          text: [
            `Next to a locked chest you find ${n.lockpicks} lockpicks and the Slate of Lesser Summon Javak. The slate summons a Javak that fights for you for ${n.javak.start} seconds, or for ${n.javak.trained} if you have Conjuring Magic ${n.javak.skill}. To use it, point at the slate in your inventory and press a number key. The same key then casts it during a fight.`,
          ],
        },
        {
          title: "Blue vines",
          spot: { inside: CAVE, x: 2578, y: -884, height: 38 },
          picture: {
            name: "demo-frost-vines",
            alt: "Glowing blue vines close a tunnel, and a scroll hangs on the wall beside them",
          },
          text: [
            `You can only break the blue vines in the side tunnel with ice. Use the stave from the entrance or one of the ${n.scrolls} Scrolls of Standard Ice Spike on the wall next to them.`,
          ],
        },
        {
          title: "Dead looter",
          spot: { inside: CAVE, x: 2646, y: -878, height: 30 },
          text: [
            `You find the hood and greaves of the Reinforced set and ${n.looterPotions} health potions on this body.`,
          ],
        },
        {
          title: "Treasured Ogobi",
          spot: { inside: CAVE, x: 2672, y: -893, height: 34 },
          picture: {
            name: "demo-treasured-ogobi",
            alt: "The Treasured Ogobi, a chest on many pointed legs",
          },
          text: [
            "The chest on the way to the exit is really a Treasured Ogobi. It drops the potions that you need for the floating islands.",
          ],
        },
        {
          title: "The exit",
          spot: { inside: CAVE, x: 2706, y: -893, height: 43 },
          text: [
            `You can use the Rusted Greataxe at the exit without any skill. It deals ${n.greataxe} damage, and the katana ${n.katana}. There are also ${n.barrelPotions} health potions in the barrel here.`,
            "You get the achievement Civilization At Last when you arrive in Bisawa.",
          ],
        },
      ],
      more: [
        { name: "Fighting", href: "/game-mechanics#fighting" },
        { name: "Healing", href: "/game-mechanics#healing" },
      ],
    },
    {
      id: "bisawa",
      title: "Bisawa",
      spot: { x: -204, y: -1112 },
      pictures: [{ person: "hiamo", alt: "Hiamo's stall under an awning on the deck of Bisawa" }],
      text: [
        `Hiamo runs a stall on the deck from ${n.hours.stall}. She always has Potions of Lesser Restore Health for ${n.potion} Diyuul, while most of her other goods change from day to day.`,
        `Zoa heals you completely for ${n.heal} Diyuul.`,
        `If you carry too much, you can store things in the Public Storage Chest on the deck. You can carry ${n.backpackWeight} more with the Scrap Leather Backpack from the Bubbledew Cavern.`,
      ],
      sections: [
        {
          title: "Money",
          text: [
            `You find the most money on the floating islands. A skeleton on the southwest island has ${n.skeletonMoney} Diyuul, and the Overburdened Treasured Ogobi on the southeast island drops ${n.ogobiMoney}.`,
            "You can sell your loot to Hiamo and Gekki. Gekki pays twice as much for light and heavy armor, scrolls, slates, staves and backpacks, and he is the only one who buys stolen things. They pay the same for most other items, but Hiamo has more money.",
            `After three of the five endings, Iago the Old pays you ${n.iago} if you ask for a reward. You need Speech 5 or the Capitalist trait for this.`,
          ],
          more: [
            { name: "Iago's reward", href: "/quests/between-a-rock-and-a-hard-place#gold" },
            { name: "Trading", href: "/game-mechanics#money" },
          ],
        },
      ],
      more: [{ name: "Crime and bounty", href: "/game-mechanics#bounty" }],
    },
    {
      id: "lantern",
      title: "A Lantern for the Sea",
      spot: { x: -274, y: -973 },
      pictures: [{ place: "bubbledew-cavern", alt: "Inside the Bubbledew Cavern" }],
      text: [
        "Chasa in Bisawa asks you for a Glowing Cave Jellyfish from the Bubbledew Cavern. The entrance to the cavern is in Sinang Hollow.",
      ],
      more: [{ name: "Walkthrough", href: "/quests/a-lantern-for-the-sea" }],
    },
    {
      id: "rock",
      title: "Between a rock and a hard place",
      spot: { x: -78.5, y: -1078.9 },
      pictures: [
        {
          name: "scene-pass",
          alt: "The path from Bisawa to the pass, blocked by the Giant Creature",
        },
      ],
      text: [
        `A Giant Creature is stuck in the pass and blocks the road to Akaga. To start the quest, talk to Iago the Old from 6:00 to midnight. From ${n.hours.iago} he is in front of his house.`,
        "The quest has five endings, and each one unlocks an achievement. Save before you talk to the creature, so that you can load the game and see the other endings.",
      ],
      more: [{ name: "Walkthrough", href: "/quests/between-a-rock-and-a-hard-place" }],
    },
    {
      id: "islands",
      title: "The floating islands",
      spot: { x: -166.3, y: -1065 },
      pictures: [
        {
          name: "scene-island",
          alt: "The northeast island floats high above the coral forest and Bisawa",
        },
      ],
      text: [
        "Four islands float around Bisawa. You find an amulet on three of them and a lot of money on two. You can fly to all four with potions from the first cave. A bubble from the vent in Bisawa also takes you up to the northeast island.",
      ],
      more: [
        { name: "Island Hopper", href: "/achievements/island-hopper" },
        { name: "Floating islands", href: islandsPath },
      ],
    },
    {
      id: "achievements",
      title: "Achievements",
      pictures: [],
      text: [
        `The Demo has ${n.achievements} achievements. You get five of them for the endings of Between a rock and a hard place.`,
      ],
      hasMedals: true,
      more: [{ name: "All achievements with one character", href: "/achievements" }],
    },
    {
      id: "end",
      title: "The end of the Demo",
      pictures: [],
      text: [
        'When the road is clear, walk toward Akaga to see the end screen. Choose "Keep playing" to return to the pass.',
      ],
    },
  ];
}
