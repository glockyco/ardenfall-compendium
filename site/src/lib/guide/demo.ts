// The page "Demo guide" for Demo 0.0.10.91: the way through the Demo in the order in which a player meets things.
// sources.md beside this file names the evidence. A number that the documents hold comes in through `Finds`.

import { islandsPath } from "./islands.ts";

const CAVE = "katsowa-coastal-cavern";

export const title = "Demo guide";
export const intro =
  "A walkthrough of the Ardenfall Demo, from the beach where you wake up to the road to Akaga.";

/** What lies on the way, as the documents of the items say. */
export interface Finds {
  /** In Gekki's Cache. */
  cacheMoney: string;
  /** The potions behind the entrance of the cave, and those in the barrel at its exit. */
  potions: string;
  barrelPotions: string;
  mist: string;
  ogobi: { level: string; health: string; potions: string };
  scrolls: string;
  lockpicks: string;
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
  lockpick: string;
  /** The backpack that Hiamo sells, and how much more one can carry with the one that lies in a cave. */
  backpack: string;
  backpackWeight: string;
  /** Of the potions for the islands: how many the Treasured Ogobi drops, and how long they last. */
  levitationSeconds: string;
  speedSeconds: string;
}

/** A place in an interior. */
export interface Inside {
  inside: string;
  x: number;
  y: number;
  height: number;
}
/** A part inside a part. */
export interface Section {
  title: string;
  /** A stop on the way through a cave. It gets the number of its part and a letter. */
  spot?: Inside;
  picture?: { name: string; alt: string };
  text?: string[];
  steps?: string[];
  /** For the few whom it helps. */
  fold?: { title: string; text: string };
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
  list?: [name: string, text: string][];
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
  "Potions of Lesser Restore Health": "/items/potion-of-restore-health",
  "Katsowa Coastal Cavern": "/places/katsowa-coastal-cavern",
  "Wounded Looter": "/people/wounded-looter",
  "Reinforced Cuirass": "/items/reinforced-cuirass",
  hood: "/items/reinforced-hood",
  greaves: "/items/reinforced-greaves",
  "Treasured Ogobi": "/creatures/treasured-ogobi",
  "Potion of Supreme Speed": "/items/potion-of-speed",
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
  "Food Store Key": "/items/food-store-key",
  "Potions of Standard Levitation": "/items/potion-of-levitation",
  "Potion of Standard Levitation": "/items/potion-of-levitation",
  "Overburdened Treasured Ogobi": "/creatures/overburdened-treasured-ogobi",
  "Old Shortbow": "/items/old-shortbow",
  "Rusted Greataxe": "/items/rusted-greataxe",
  "Scrap Leather Backpack": "/items/scrap-leather-backpack",
  "Speech 5": "/character/speech",
  "Capitalist trait": "/character#capitalist",
  lockpicks: "/items/lockpick",
  "floating islands": islandsPath,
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
        `Gekki's Cache, a little north of the fire, contains a Potion of Lesser Restore Health and ${n.cacheMoney} Diyuul.`,
        "Just east of the camp, vines block the entrance to a cave. Pick up the Rusted Katana in front of them and cut the vines with it.",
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
        "The Katsowa Coastal Cavern connects the beach with Bisawa. Nothing in it belongs to anyone, so you can take whatever you find. If you get hurt, step into the glowing red mist to heal.",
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
            `Behind the entrance you find ${n.potions} Potions of Lesser Restore Health and the Stave of Lesser Frost Shot, which is stuck in a rock between burning torches. Once you equip the stave, the left mouse button casts Frost Shot and the right one Ice Spike. It works for every character, whatever your skills are.`,
          ],
        },
        {
          title: "Shortbow and arrows",
          spot: { inside: CAVE, x: 2593, y: -778, height: 34 },
          text: [
            `You find the Old Shortbow here, together with ${n.arrows} arrows. It needs Marksman 5 for its full damage.`,
          ],
        },
        {
          title: "Wounded Looter",
          spot: { inside: CAVE, x: 2611, y: -793, height: 33 },
          text: [
            "The Wounded Looter wears the Reinforced Cuirass, which you can take from his body if you kill him.",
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
            `The blue vines in the side tunnel can only be broken with ice. Use the stave from the entrance or one of the ${n.scrolls} Scrolls of Standard Ice Spike on the wall next to them.`,
          ],
        },
        {
          title: "Dead looter",
          spot: { inside: CAVE, x: 2646, y: -878, height: 30 },
          text: [
            `This body has the hood and greaves that match the Reinforced Cuirass, and ${n.looterPotions} more health potions.`,
          ],
        },
        {
          title: "Treasured Ogobi",
          spot: { inside: CAVE, x: 2672, y: -893, height: 34 },
          text: [
            `The chest on the way to the exit is really a Treasured Ogobi. With ${n.ogobi.health} health it is by far the toughest enemy in this cave, but it drops the potions that you need for the floating islands. You can leave it alone for now and come back when you are stronger.`,
          ],
        },
        {
          title: "The exit",
          spot: { inside: CAVE, x: 2706, y: -893, height: 43 },
          text: [
            `The Rusted Greataxe at the exit is the strongest weapon you can use this early. It deals ${n.greataxe} damage, compared to ${n.katana} for the katana. There are also ${n.barrelPotions} health potions in the barrel here.`,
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
        `Hiamo runs a stall on the deck from 6:00 to 18:00. She always has Potions of Lesser Restore Health for ${n.potion} Diyuul, while most of her other goods change from day to day.`,
        `Zoa heals you completely for ${n.heal} Diyuul. Once you have completed Chasa's quest, you can also sleep in her house for free, which restores your health as well.`,
        "If you carry too much, you can store things in the Public Storage Chest on the deck.",
      ],
      sections: [
        {
          title: "Money",
          text: [
            `The floating islands have the most money in the Demo: ${n.skeletonMoney} Diyuul on a skeleton on the southwest island, and ${n.ogobiMoney} from the Overburdened Treasured Ogobi on the southeast island.`,
            "Until you can get there, you can sell your loot to Hiamo and Gekki. Gekki pays twice as much for light and heavy armor, scrolls, slates, staves and backpacks, and he is the only one who buys stolen things. For most other items both pay the same, but Hiamo has more money.",
            `Gekki sells lockpicks for ${n.lockpick} Diyuul each. If you need to carry more, you can find a Scrap Leather Backpack in the Bubbledew Cavern, which raises your carry weight by ${n.backpackWeight}. The backpack in Hiamo's shop costs ${n.backpack} Diyuul.`,
            "After three of the five endings, Iago the Old pays you 200 Diyuul if you ask for a reward. This takes Speech 5 or the Capitalist trait.",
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
        "A Giant Creature is stuck in the pass and blocks the road to Akaga. To start the quest, talk to Iago the Old, who is in front of his house from 6:00 to 12:00.",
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
          alt: "The first island floats high above the coral forest and Bisawa",
        },
      ],
      text: [
        "Four islands float around Bisawa. They have the most money in the Demo, and there is an amulet on three of them. With potions from the first cave you can fly to all four. The first island can also be reached with a bubble from the vent in Bisawa.",
      ],
      more: [{ name: "Loot, enemies and the way down", href: islandsPath }],
      sections: [
        {
          title: "The potions",
          text: [
            `You need one Potion of Supreme Speed and four Potions of Standard Levitation. The Treasured Ogobi in the first cave drops ${n.ogobi.potions} of each.`,
          ],
        },
        {
          title: "The flight",
          steps: [
            "Stand on the beach of Bisawa, facing the island above the village. Drink the Potion of Supreme Speed first and then a Potion of Standard Levitation.",
            `Hold the jump key to rise while you run toward the island. The levitation lasts ${n.levitationSeconds} seconds.`,
            "Once you are above the island, let go of the jump key and hold the crouch key to land.",
            "Fly on to the southwest island in the same way, then to the south island, which is the highest, and finally down to the southeast island. You need another Potion of Standard Levitation for each of them.",
          ],
          text: [
            `The Potion of Supreme Speed lasts ${n.speedSeconds} seconds, which is enough for all four flights if you don't stop on the islands.`,
          ],
          fold: {
            title: "If Island Hopper doesn't unlock",
            text: "This happens if you load a character who has been on the islands and then start a new one without quitting the game. The islands no longer count for the new character. To avoid this, restart the game before you create a new character.",
          },
        },
      ],
    },
    {
      id: "achievements",
      title: "Achievements",
      pictures: [],
      text: [
        "The Demo has twelve achievements. Five are the endings of Between a rock and a hard place. These are the other seven:",
      ],
      list: [
        ["Civilization At Last", "Arrive in Bisawa."],
        ["Well Trained", "Get to level 3."],
        ["A Gift to the Sea", "Do Chasa's quest and leave the jellyfish in the boat."],
        [
          "A Salty Snack",
          "At the boat, eat the jellyfish instead of leaving it there. Save first, then you can get A Gift to the Sea too.",
        ],
        ["Thief", "Steal something. The Food Store Key counts."],
        ["Island Hopper", "Visit all four floating islands with the same character."],
        [
          "Rule Breaker",
          "Get to Akaga while the creature still blocks the pass. Swim from Bisawa's beach with the coral reef on your right, then east to the big dark rock with the rowing boat. Pass between the cliff and the rock and stay close to the rock, because there's a whirlpool on the cliff side. Then swim toward Akaga's pier. It takes about 45 seconds, and the Demo ends on the way.",
        ],
      ],
    },
    {
      id: "end",
      title: "The end of the Demo",
      pictures: [],
      text: [
        'Once the road is clear, walking toward Akaga brings up the end screen. Choose "Keep playing" to return to the pass.',
      ],
    },
  ];
}
