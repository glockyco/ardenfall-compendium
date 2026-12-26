// The page "Demo guide" for Demo 0.0.10.91: the way through the Demo in the order in which a player meets things.
// sources.md beside this file names the evidence. A number that the documents hold comes in through `Finds`.

export const title = "Demo guide";
export const intro =
  "From the beach where you wake up to the road to Akaga. The Demo takes one and a half to two hours.";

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
  javak: string;
  /** What a health potion costs, and what Zoa asks for healing. */
  potion: string;
  heal: string;
  /** What Hiamo and Gekki can pay, and how much of an item's value they give a new character. */
  hiamoMoney: string;
  gekkiMoney: string;
  share: string;
  otherShare: string;
  /** Of the potions for the islands: how many the two Ogobi, the chest and the body hold, and how long they last. */
  levitations: string;
  poisons: string;
  slowfalls: string;
  highSpeeds: string;
  highLevitations: string;
  levitationSeconds: string;
  speedSeconds: string;
  coratiba: string;
}

/** A part inside a part. */
export interface Section {
  title: string;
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
  /** Our own captures by their name in `assets`, or the photo of a place. */
  pictures: { name?: string; place?: string; alt: string }[];
  /** Someone whom the text names. The portrait stands beside it. */
  portrait?: { name: string; alt: string };
  text: string[];
  /** Names with a sentence each, below the text. */
  list?: [name: string, text: string][];
  /** The items that stand below the text, by address and the name of the version. */
  gear?: [address: string, version: string][];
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
  torches: "/items/torch",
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
        "You wake up on a beach after a shipwreck. Talk to Gekki at the fire. Only then does he move to a camp in Sinang Hollow, where he sells lockpicks and buys stolen things.",
        `Gekki's Cache, north of the fire, holds a Potion of Lesser Restore Health and ${n.cacheMoney} Diyuul.`,
        "Gekki tells you about a cave behind vines, just east of his camp. His old Rusted Katana lies in front of it, and one hit with it cuts the vines.",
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
        "The Katsowa Coastal Cavern leads from the beach to Bisawa. There are torches behind the entrance. A torch takes both hands, so you can't hold a weapon with it.",
        `Take the ${n.potions} Potions of Lesser Restore Health near the entrance, because your health doesn't come back by itself. The glowing red mist on the ground heals you too, by about ${n.mist} health each time you step into it.`,
        "The Wounded Looter attacks you farther in. He wears the Reinforced Cuirass. Its hood and greaves are on a dead looter near the end.",
        `The chest on the way to the exit is a Treasured Ogobi, a level ${n.ogobi.level} monster with ${n.ogobi.health} health. It drops ${n.ogobi.potions} Potions of Supreme Speed, which you can use for the floating islands. The barrel at the exit holds ${n.barrelPotions} more health potions.`,
      ],
      more: [
        { name: "Map of the cave", href: "/map?inside=katsowa-coastal-cavern" },
        { name: "Healing", href: "/how-the-game-works#healing" },
      ],
    },
    {
      id: "gear",
      title: "First weapon and spell",
      pictures: [
        {
          name: "demo-stave",
          alt: "A stave sticks in a flat rock, with burning torches on both sides",
        },
        {
          name: "demo-frost-vines",
          alt: "Glowing blue vines close a tunnel, and a scroll hangs on the wall beside them",
        },
      ],
      text: [
        "The Rusted Katana lies in front of the cave and everything else inside. Nobody owns these things, so taking them isn't theft.",
        "The Stave of Lesser Frost Shot sticks in a rock between the torches. It needs no skill. You equip it like a weapon. The left mouse button casts Frost Shot and the right one Ice Spike.",
        `Glowing blue vines block a tunnel farther in, and the stave breaks them. The ${n.scrolls} Scrolls of Standard Ice Spike on the wall next to them work once each.`,
        `The Slate of Lesser Summon Javak summons a Javak that fights for you for at least ${n.javak} seconds. It lies next to a locked chest and ${n.lockpicks} lockpicks. To cast it, point at it in the inventory, press a number from 1 to 9, and press the same number again outside the inventory.`,
      ],
      gear: [
        ["rusted-katana", "Rusted Katana"],
        ["old-shortbow", "Old Shortbow"],
        ["rusted-dagger", "Rusted Dagger of Burning"],
        ["rusted-greataxe", "Rusted Greataxe"],
        ["stave-of-frost-shot", "Stave of Lesser Frost Shot"],
        ["slate-of-summon-javak", "Slate of Lesser Summon Javak"],
      ],
      more: [
        { name: "Fighting", href: "/how-the-game-works#fighting" },
        { name: "Attributes and skills", href: "/how-the-game-works#skills" },
      ],
    },
    {
      id: "bisawa",
      title: "Bisawa",
      spot: { x: -204, y: -1112 },
      pictures: [{ place: "bisawa", alt: "The houses and the wooden deck of Bisawa by the sea" }],
      text: [
        `Hiamo's stall is on the deck, open from 6:00 to 18:00. She always has Potions of Lesser Restore Health for ${n.potion} Diyuul. Most of the rest changes every day.`,
        `Zoa heals you completely for ${n.heal} Diyuul. Chasa lets you sleep in her house for free after you do her quest.`,
        "The Public Storage Chest is on the deck too. You can leave things in it, and they stay there.",
      ],
      more: [{ name: "Crime and bounty", href: "/how-the-game-works#bounty" }],
    },
    {
      id: "money",
      title: "Money",
      pictures: [],
      text: [
        `Hiamo can spend ${n.hiamoMoney} Diyuul and Gekki ${n.gekkiMoney}. They get it back after 6 days. A new character gets about ${n.share}% of an item's value, and ${n.otherShare}% for kinds of items they don't sell themselves.`,
        "Only Gekki buys stolen things. After three of the five endings you can ask Iago the Old for 200 Diyuul. You need Speech 5 or the Capitalist trait.",
      ],
      more: [
        { name: "Money and trade", href: "/how-the-game-works#money" },
        { name: "Iago's reward", href: "/quests/between-a-rock-and-a-hard-place#gold" },
      ],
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
        "Four islands float around Bisawa. A bubble takes you up to the first one. You fly to the other three with potions from the first cave.",
      ],
      sections: [
        {
          title: "The potions",
          text: [
            `The Treasured Ogobi in the first cave drops ${n.ogobi.potions} Potions of Supreme Speed, ${n.levitations} Potions of Standard Levitation and ${n.poisons} Throwing Potions of Standard Poison.`,
            `It has ${n.ogobi.health} health. Two of its shots to the head kill a new character, so don't stand in front of it. You can also come back later.`,
          ],
        },
        {
          title: "Up to the first island",
          text: [
            `Unblock the vent in Bisawa and ride a bubble up. The poison opens the vent too. The Blossom of Serenity grows there, next to a level ${n.coratiba} Coratiba. The unlocked chest on the west side holds ${n.slowfalls} Potions of Lesser Slowfall.`,
          ],
          more: [
            {
              name: "Route to the first island",
              href: "/quests/between-a-rock-and-a-hard-place#vent",
            },
          ],
        },
        {
          title: "The flight to the other three",
          steps: [
            "Stand at the edge of the first island. Drink a Potion of Supreme Speed, then a Potion of Standard Levitation.",
            `Hold the jump key to rise, look at the island southwest of Bisawa and run. The levitation ends after ${n.levitationSeconds} seconds.`,
            "Let go of the jump key above the island and hold the crouch key to land.",
            "Drink the next Potion of Standard Levitation and fly to the highest island, south of Bisawa. From there, fly down to the one in the southeast.",
          ],
          text: [
            `The speed lasts ${n.speedSeconds} seconds. That's enough for all three flights if you don't stop.`,
          ],
        },
        {
          title: "Loot and enemies",
          rows: [
            {
              name: "Northeast, the first",
              picture: "scene-island",
              lines: ["Sun Kissed Amulet. Its chest is only there from 8:00 to 16:00.", "Coratiba"],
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
          "Interact with the boat after Chasa launches it, and eat the jellyfish. Save first, then you can get A Gift to the Sea too.",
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
