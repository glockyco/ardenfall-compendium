// The page "Demo guide" for Demo 0.0.10.91: the way through the Demo in the order in which a player meets things.
// sources.md beside this file names the evidence. A number that the documents hold comes in through `Finds`.

const CAVE = "katsowa-coastal-cavern";

export const title = "Demo guide";
export const intro = "The way from the beach where you wake up to the road to Akaga.";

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
  hurricanes: string;
  lockpick: string;
  /** The backpack that Hiamo sells, and how much more one can carry with the one that lies in a cave. */
  backpack: string;
  backpackWeight: string;
  /** Of the potions for the islands: how many the two Ogobi, the chest and the body hold, and how long they last. */
  levitations: string;
  poisons: string;
  slowfalls: string;
  highSpeeds: string;
  highLevitations: string;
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
  /** Places with a picture, and what is there. */
  rows?: { name: string; picture: string; lines: string[] }[];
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
  "stolen things": "/how-the-game-works#stolen",
  "Rusted Katana": "/items/rusted-katana",
  "Potion of Lesser Restore Health": "/items/potion-of-restore-health",
  "Potions of Lesser Restore Health": "/items/potion-of-restore-health",
  "Katsowa Coastal Cavern": "/places/katsowa-coastal-cavern",
  "Wounded Looter": "/people/wounded-looter",
  "Reinforced Cuirass": "/items/reinforced-cuirass",
  hood: "/items/reinforced-hood",
  greaves: "/items/reinforced-greaves",
  "Treasured Ogobi": "/creatures/treasured-ogobi",
  "Potions of Supreme Speed": "/items/potion-of-speed",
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
  "Throwing Potions of Standard Poison": "/items/throwing-potion-of-poison",
  "Potions of Lesser Slowfall": "/items/potion-of-lesser-slowfall",
  "Potion of Lesser Slowfall": "/items/potion-of-lesser-slowfall",
  "Blossom of Serenity": "/items/blossom-of-serenity",
  "Sun Kissed Amulet": "/items/sun-kissed-amulet",
  "Amulet of Leaping": "/items/amulet-of-leaping",
  "Amulet of The Kawamoku": "/items/amulet-of-the-kawamoku",
  "Magic Isn't Real": "/items/magic-isnt-real",
  "Overburdened Treasured Ogobi": "/creatures/overburdened-treasured-ogobi",
  Coratiba: "/creatures/coratiba",
  Kimashi: "/creatures/kimashi",
  Kawamoku: "/creatures/kawamoku",
  "Old Shortbow": "/items/old-shortbow",
  "Rusted Greataxe": "/items/rusted-greataxe",
  "Scrolls of Hurricane": "/items/scroll-of-hurricane",
  "Mysterious Flower": "/quests/between-a-rock-and-a-hard-place#cave",
  "Scrap Leather Backpack": "/items/scrap-leather-backpack",
  "Speech 5": "/character/speech",
  "Capitalist trait": "/traits#capitalist",
  lockpicks: "/items/lockpick",
  "Red Ogobi": "/creatures/red-ogobi",
  "Hollow Horn": "/creatures/hollow-horn",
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
        "You wake up on a beach after a shipwreck. Talk to Gekki at the fire before you leave. If you don't, he never moves to his camp in Sinang Hollow, where he sells lockpicks and buys stolen things.",
        `Gekki's Cache, north of the fire, holds a Potion of Lesser Restore Health and ${n.cacheMoney} Diyuul.`,
        "Gekki tells you about a cave behind vines, just east of his camp. You can't get in before you cut them. One hit with his old Rusted Katana is enough, and it lies right there.",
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
        "The Katsowa Coastal Cavern leads from the beach to Bisawa. Nobody owns what lies in it, so take everything. The glowing red mist on the ground heals you.",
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
            `Take the ${n.potions} Potions of Lesser Restore Health and the Stave of Lesser Frost Shot, which sticks in the rock. Equip it like a weapon. The left mouse button casts Frost Shot and the right one Ice Spike, and you need no skill for it.`,
          ],
        },
        {
          title: "Shortbow and arrows",
          spot: { inside: CAVE, x: 2593, y: -778, height: 34 },
          text: [
            `The Old Shortbow lies beside ${n.arrows} arrows. It's only worth it with Marksman 5 or more.`,
          ],
        },
        {
          title: "Wounded Looter",
          spot: { inside: CAVE, x: 2611, y: -793, height: 33 },
          text: ["The Wounded Looter wears the Reinforced Cuirass and drops it when you kill him."],
        },
        {
          title: "Slate and lockpicks",
          spot: { inside: CAVE, x: 2612, y: -822, height: 33 },
          text: [
            `Beside a locked chest lie ${n.lockpicks} lockpicks and the Slate of Lesser Summon Javak. The Javak fights for you for ${n.javak.start} seconds, or ${n.javak.trained} with Conjuring Magic ${n.javak.skill}. Point at the slate in the inventory and press a number from 1 to 9. The same number then casts it.`,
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
            `The stave breaks the vines in the side tunnel. The ${n.scrolls} Scrolls of Standard Ice Spike on the wall work once each.`,
          ],
        },
        {
          title: "Dead looter",
          spot: { inside: CAVE, x: 2646, y: -878, height: 30 },
          text: [
            `He has the hood and the greaves to your cuirass, and ${n.looterPotions} more health potions.`,
          ],
        },
        {
          title: "Treasured Ogobi",
          spot: { inside: CAVE, x: 2672, y: -893, height: 34 },
          text: [
            `Don't open the chest on the way to the exit yet. It's a Treasured Ogobi with ${n.ogobi.health} health, and two of its shots to the head kill a new character. Come back when you're stronger, because it drops the potions for the floating islands.`,
          ],
        },
        {
          title: "The exit",
          spot: { inside: CAVE, x: 2706, y: -893, height: 43 },
          text: [
            `The Rusted Greataxe is the strongest weapon for a new character, with ${n.greataxe} damage against ${n.katana} from the katana. You don't need to buy one. The barrel holds ${n.barrelPotions} more health potions.`,
          ],
        },
      ],
      more: [
        { name: "Fighting", href: "/how-the-game-works#fighting" },
        { name: "Healing", href: "/how-the-game-works#healing" },
      ],
    },
    {
      id: "bisawa",
      title: "Bisawa",
      spot: { x: -204, y: -1112 },
      pictures: [{ person: "hiamo", alt: "Hiamo's stall under an awning on the deck of Bisawa" }],
      text: [
        `Hiamo's stall is on the deck, open from 6:00 to 18:00. She always has Potions of Lesser Restore Health for ${n.potion} Diyuul. Look again the next day, because most of the rest changes.`,
        `Zoa heals you completely for ${n.heal} Diyuul. Chasa lets you sleep in her house for free after you do her quest.`,
        "If you carry too much, put it into the Public Storage Chest on the deck. It stays there.",
      ],
      sections: [
        {
          title: "Money",
          text: [
            `The most money lies on the floating islands: ${n.skeletonMoney} Diyuul on a skeleton on the southwest one, and ${n.ogobiMoney} in the Overburdened Treasured Ogobi on the southeast one.`,
            `Until you can fly there, sell what you find to Hiamo, such as the ${n.hurricanes} Scrolls of Hurricane from the chest beside the Mysterious Flower. Only Gekki buys stolen things.`,
            `Buy health potions first, and lockpicks from Gekki for ${n.lockpick} Diyuul each. Don't buy Hiamo's backpack for ${n.backpack} Diyuul. A Scrap Leather Backpack lies in the Bubbledew Cavern, and you can carry ${n.backpackWeight} more with it.`,
            "After three of the five endings, Iago the Old gives you 200 Diyuul if you ask him. You need Speech 5 or the Capitalist trait.",
          ],
          more: [
            { name: "Iago's reward", href: "/quests/between-a-rock-and-a-hard-place#gold" },
            { name: "Trading", href: "/how-the-game-works#money" },
          ],
        },
      ],
      more: [{ name: "Crime and bounty", href: "/how-the-game-works#bounty" }],
    },
    {
      id: "lantern",
      title: "A Lantern for the Sea",
      spot: { x: -274, y: -973 },
      pictures: [{ place: "bubbledew-cavern", alt: "Inside the Bubbledew Cavern" }],
      text: [
        "Chasa in Bisawa wants a Glowing Cave Jellyfish. It lives in the Bubbledew Cavern, and the entrance is in Sinang Hollow.",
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
        "A Giant Creature is stuck in the pass to Akaga. Talk to Iago the Old, who is in front of his house from 6:00 to 12:00.",
        "There are five endings with an achievement each. Save before you talk to the creature, then you can load and see the others.",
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
        "Four islands float around Bisawa, with the most money in the Demo and an amulet on three of them. You can fly to all of them with potions from the first cave.",
      ],
      sections: [
        {
          title: "The potions",
          text: [
            `You need one Potion of Supreme Speed and four Potions of Standard Levitation. The Treasured Ogobi in the first cave drops ${n.ogobi.potions} and ${n.levitations} of them.`,
          ],
        },
        {
          title: "The flight",
          steps: [
            "Stand on the beach of Bisawa and look at the island above the village. Drink a Potion of Supreme Speed, then a Potion of Standard Levitation.",
            `Hold the jump key to rise and run toward the island. The levitation ends after ${n.levitationSeconds} seconds.`,
            "Let go of the jump key above the island and hold the crouch key to land.",
            "Drink the next Potion of Standard Levitation and fly to the island in the southwest. Go on the same way to the highest one in the south and down to the one in the southeast.",
          ],
          text: [
            `The speed lasts ${n.speedSeconds} seconds. That's enough for all four flights if you don't stop.`,
          ],
        },
        {
          title: "Without a flight",
          text: [
            `You can also unblock the vent in Bisawa and ride a bubble up to the first island. If you're too weak for it, throw one of the ${n.poisons} Throwing Potions of Standard Poison that the Treasured Ogobi drops.`,
          ],
          more: [
            {
              name: "Route to the first island",
              href: "/quests/between-a-rock-and-a-hard-place#vent",
            },
          ],
        },
        {
          title: "Loot and enemies",
          rows: [
            {
              name: "Northeast, the first",
              picture: "scene-island",
              lines: [
                "Sun Kissed Amulet. Its chest is only there from 8:00 to 16:00.",
                `Blossom of Serenity, ${n.slowfalls} Potions of Lesser Slowfall`,
                "Coratiba",
              ],
            },
            {
              name: "Southwest",
              picture: "demo-island-3",
              lines: [`Amulet of Leaping, ${n.highSpeeds} Potions of Supreme Speed`, "Kimashi"],
            },
            {
              name: "South, the highest",
              picture: "demo-island-4",
              lines: ["Amulet of The Kawamoku, in a locked chest", "Kawamoku"],
            },
            {
              name: "Southeast",
              picture: "demo-island-2",
              lines: [
                `Magic Isn't Real and ${n.highLevitations} Potions of Supreme Levitation, both from the Overburdened Treasured Ogobi`,
                "Red Ogobi, Hollow Horn",
              ],
            },
          ],
        },
        {
          title: "Down again",
          text: [
            "From the southwest, south and southeast island, jump into the sea. The water breaks the fall, but look for a spot without rocks. From the first island, drink a Potion of Lesser Slowfall and jump.",
          ],
          fold: {
            title: "If Island Hopper doesn't unlock",
            text: "This happens if you load a character who has been on the islands and then start a new one without quitting the game. Those islands never count for the new character. Quit the game before you create a new one.",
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
        'When the road is open and you walk toward Akaga, the end screen comes up. Choose "Keep playing" to go back to the pass.',
      ],
    },
  ];
}
