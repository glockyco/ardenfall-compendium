// The guide to "Between a rock and a hard place" for Demo 0.0.10.91. sources.md beside this file
// names the evidence for every fact, so change both together. Text in quotation marks is the game's.
import type { Area } from "../map/area.ts";
import type { Line, Pin, Place, Tone } from "../map/pins.ts";

/** A sentence, or a sentence in parts where some of them are links. */
export type Text = string | (string | { text: string; href: string })[];

export const title = "Between a rock and a hard place";
export const intro =
  "A Giant Creature is stuck in the pass between Bisawa and Akaga, and it blocks the road. You can end the quest in five ways, and each one unlocks its own Steam achievement. Outcomes stay folded until you open them.";
export const advice: Text = [
  "At a low level, start with ",
  { text: "A Crushing End", href: "#crushing-end" },
  " or ",
  { text: "A Mysterious End", href: "#mysterious-end" },
  ". The Blossom of Serenity and the Vine of Chaos grow beside monsters that bring a level 1 character down in seconds.",
];

/** The part of the map that holds the whole quest. */
export const questArea: Area = { west: -296, east: -34, south: -1152, north: -900 };

export const pins: Pin[] = [
  {
    id: "iago",
    label: "1",
    name: "Iago the Old",
    x: -216.7,
    y: -1084.9,
    tone: "step",
    side: "left",
    section: "iago",
  },
  {
    id: "yogek",
    label: "2",
    name: "Hermit Yogek",
    x: -237.32,
    y: -1018.53,
    tone: "step",
    side: "right",
    section: "yogek",
  },
  {
    id: "creature",
    label: "4",
    name: "Giant Creature",
    x: -78.53,
    y: -1078.88,
    tone: "step",
    side: "below",
    section: "creature",
  },
  {
    id: "blossom",
    label: "A",
    name: "Blossom of Serenity",
    x: -167.9,
    y: -1071.8,
    tone: "blossom",
    side: "below",
    section: "serene-end",
  },
  {
    id: "vent",
    label: "V",
    name: "Vent to the island",
    x: -157.7,
    y: -1049.4,
    tone: "blossom",
    side: "above",
    close: 1.3,
    section: "vent",
  },
  {
    id: "flower",
    label: "B",
    name: "Mysterious Flower",
    x: -208.8,
    y: -967.3,
    tone: "flower",
    side: "right",
    close: 1,
    section: "mysterious-end",
  },
  {
    id: "vine",
    label: "C",
    name: "Vine of Chaos",
    x: -245.4,
    y: -932.4,
    tone: "vine",
    side: "right",
    close: 1,
    section: "chaotic-end",
  },
  {
    id: "trapdoor",
    label: "D",
    name: "Food store trapdoor",
    x: -95.2,
    y: -1065,
    tone: "door",
    side: "above",
    section: "crushing-end",
  },
];

/** The colour of a place, which its section and its pin share. */
export function toneOf(id: string): Tone {
  const pin = pins.find((candidate) => candidate.id === id);
  if (!pin) throw new Error(`the guide has no pin "${id}"`);
  return pin.tone;
}

export const lines: Line[] = [
  {
    id: "blossom",
    tone: "blossom",
    points: [
      [-157.7, -1049.4],
      [-156, -1052],
      [-167.6, -1063.5],
      [-167.9, -1071.8],
    ],
  },
  {
    id: "flower",
    tone: "flower",
    points: [
      [-203, -994],
      [-208.8, -967.3],
    ],
  },
  {
    id: "vine",
    tone: "vine",
    points: [
      [-198, -976.7],
      [-209, -982],
      [-225, -979],
      [-219, -962],
      [-227, -949],
      [-240, -943],
      [-245.4, -932.4],
    ],
  },
];

export const places: Place[] = [
  { name: "Bisawa", x: -178, y: -1130 },
  { name: "Sinang Hollow", x: -166, y: -1002 },
];

/** Something that only some readers need. It stays folded. */
export interface Fold {
  title: string;
  body?: Text[];
  /** Rows of two cells, such as an hour and a place. */
  rows?: [string, string][];
  picture?: Picture;
}

export interface Picture {
  /** The name that scripts/pictures.ts gives it. */
  name: string;
  alt: string;
}

export interface Step {
  id: string;
  pin?: string;
  title: string;
  body: Text[];
  folds: Fold[];
}

export const steps: Step[] = [
  {
    id: "iago",
    pin: "iago",
    title: "Talk to Iago the Old in Bisawa",
    body: [
      "Ask him about the creature. However you answer, he sends you to Yogek, a hermit and alchemist in Sinang Hollow.",
      "From 6:00 to 12:00 he kneels in front of his house.",
    ],
    folds: [
      {
        title: "Where Iago is at other times",
        rows: [
          ["0:00 to 6:00", "In bed in his house"],
          ["6:00 to 12:00", "In front of his house"],
          ["12:00 to 18:00", "Walking through Bisawa"],
          ["18:00 to 24:00", "At the campfire on the beach, with the rest of the village"],
        ],
      },
    ],
  },
  {
    id: "yogek",
    pin: "yogek",
    title: "Get the Incomplete Mixture from Hermit Yogek",
    body: [
      "Leave Bisawa at its northeast corner and follow the path through the coral forest to his dock. It takes about 40 seconds at a sprint. Tell him about the beast and he gives you the mixture for free.",
      "A Red Ogobi, a Hollow Horn and several Coratibas roam the forest. Shake them off before you reach the camp: Yogek won't talk while an enemy is near, and they can hurt him too.",
    ],
    folds: [
      {
        title: "Yogek won't talk to you",
        body: [
          "If he says he has no time for you, go back to Iago first. That conversation starts the quest.",
          "If you can't talk to him at all, an enemy is still close. Kill it or lose it first.",
        ],
      },
    ],
  },
  {
    id: "plant",
    title: "Fetch one of three plants",
    body: [
      "The plant you add to the mixture decides the ending. You can carry all three and choose when you stand before the creature.",
    ],
    folds: [],
  },
  {
    id: "creature",
    pin: "creature",
    title: "Go to the Giant Creature",
    body: [
      "The pass begins at the east end of the beach. Save here. After an ending, load the save and try the next one.",
    ],
    folds: [
      {
        title: "What happens behind the pass",
        body: [
          'With the road open, walking on toward Akaga ends the Demo. Choose "Keep playing" and you stand in the pass again.',
        ],
      },
    ],
  },
];

/** The plants of the third step, by the ending that each one leads to. */
export const plants = [
  {
    ending: "serene-end",
    name: "Blossom of Serenity",
    where: "On a floating island, beside a Coratiba",
    picture: "stop-blossom",
  },
  {
    ending: "mysterious-end",
    name: "Mysterious Flower",
    where: "In a flooded cave. We met no enemy there",
    picture: "scene-flower",
  },
  {
    ending: "chaotic-end",
    name: "Vine of Chaos",
    where: "In red grass, beside a Kimashi",
    picture: "scene-vine",
  },
];

/** A way in a few pictures. */
export interface Route {
  id: string;
  pin?: string;
  title: string;
  stops: { title: string; body: Text[]; picture: Picture }[];
}

export interface Ending {
  id: string;
  /** The place to go for it. */
  pin: string;
  /** Steam's name for the achievement. Players know the ending by it. */
  achievement: string;
  /** The file name of the achievement's icon on Steam. */
  steamIcon: string;
  /** What to do, short enough for a tile. */
  action: string;
  body: Text[];
  route?: Route;
  folds: Fold[];
  /** What to do at the creature, after the way. */
  finish?: Text;
  outcome: string;
  after: string[];
  picture: Picture;
}

const mixture = { text: "Incomplete Mixture", href: "#yogek" };

export const endings: Ending[] = [
  {
    id: "serene-end",
    pin: "blossom",
    achievement: "A Serene End",
    steamIcon: "43aa2407daa2629d56718f1de49fef71a3de9848",
    action: "Mix in the Blossom of Serenity",
    body: [
      [
        "You need the ",
        mixture,
        " and the orange Blossom of Serenity. It grows on the island that floats above Bisawa, and a vent on the ground takes you up there.",
      ],
    ],
    route: {
      id: "vent",
      pin: "vent",
      title: "How to reach the floating island",
      stops: [
        {
          title: "Find the blocked vent",
          body: [
            "The blue vent stands at the northeast edge of Bisawa, next to the small house by the cliff.",
          ],
          picture: {
            name: "stop-vent-blocked",
            alt: "A dark blue vent among pink and red coral, with faint blue smoke",
          },
        },
        {
          title: "Clear it and stand in the middle",
          body: [
            'Choose "Investigate". You can blast the vent with mana at Intelligence 5 or smash it at Strength 5. A failed try costs nothing.',
            "A bubble now forms every 8 seconds and lifts you up in about 7.",
          ],
          picture: {
            name: "stop-way-2-bubble",
            alt: "A large bubble rises from the open vent beside a house with a straw roof",
          },
        },
        {
          title: "Jump south onto the island",
          body: [
            "At the top the bubble waits for 2 seconds and then bursts. Jump to the grassy edge before it does.",
          ],
          picture: {
            name: "stop-way-5-island-edge",
            alt: "The bubble beside the edge of the floating island, where a purple Coratiba stands among ruins",
          },
        },
        {
          title: "Take the blossom",
          body: [
            "It grows on a rock beside skeletons. A level 3 Coratiba with 308 health stands right next to it. It took a level 1 character from 150 health to 1 in seconds, so save before you ride up.",
          ],
          picture: {
            name: "stop-blossom",
            alt: "The Blossom of Serenity: three orange flowers winding around a stack of rocks",
          },
        },
      ],
    },
    folds: [
      {
        title: "Your Intelligence and Strength are below 5",
        body: [
          "A Potion of Lesser Enhance Intelligence or Lesser Enhance Strength adds 1 point for 60 seconds. Yogek and Hiamo sell random goods, and on most days each of them has a potion that helps.",
          "The game also lets you throw a Potion of Poison into the vent. We haven't tried that one.",
        ],
      },
      {
        title: "How to get down again",
        body: [
          "Jumping straight down costs about 133 health. In steps it cost us about 90: sprint off the north edge onto the cliff below, then drop from ledge to ledge until you reach the ground.",
        ],
      },
    ],
    finish:
      'At the creature, choose "Mix the Blossom of Serenity with the incomplete mixture" and confirm. The game says the result "will most likely be a peaceful one".',
    outcome: "The creature breaks free and glides away.",
    after: [
      'The food store is still standing, and Iago calls you "an honored guest in Bisawa". His opinion of you rises by 85.',
    ],
    picture: {
      name: "outcome-serene",
      alt: "The pass is empty and the way under the rock is open",
    },
  },
  {
    id: "mysterious-end",
    pin: "flower",
    achievement: "A Mysterious End",
    steamIcon: "fb0fba910c50b35552bde7a34164698cd5e7214d",
    action: "Mix in the Mysterious Flower",
    body: [
      [
        "You need the ",
        mixture,
        " and the blue Mysterious Flower. It grows underwater in Sinang Hollow, at the back of a flooded cave.",
      ],
    ],
    route: {
      id: "cave",
      title: "How to reach the flower",
      stops: [
        {
          title: "Go to the pond",
          body: ["The pond lies in the middle of Sinang Hollow, northeast of Yogek's camp."],
          picture: {
            name: "stop-flower-pond",
            alt: "A pond with a sandy shore under a cliff with red coral",
          },
        },
        {
          title: "Dive north under the rock",
          body: [
            "The flower glows at the end of the cave, about 10 seconds from the shore. Your breath lasts 65 seconds, and we met no enemy down there.",
          ],
          picture: {
            name: "stop-flower-cave",
            alt: "The flooded cave, with the small blue flower at its far end",
          },
        },
      ],
    },
    folds: [],
    finish:
      'At the creature, choose "Mix the Mysterious Flower with the incomplete mixture" and confirm. The game says the result "will most likely be a mysterious - but not deadly - outcome".',
    outcome: "The creature shrinks to a small version of itself.",
    after: [
      "Iago thanks you, but the result makes him uneasy. His opinion of you rises by 35. Chasa wants to keep the little creature and feed it.",
    ],
    picture: {
      name: "outcome-mysterious",
      alt: "The creature, now small, walks on the path on its red fins",
    },
  },
  {
    id: "chaotic-end",
    pin: "vine",
    achievement: "A Chaotic End",
    steamIcon: "b25585351e28968f74f0ae45175a9a8f1bbd17e6",
    action: "Mix in the Vine of Chaos",
    body: [
      [
        "You need the ",
        mixture,
        " and the purple Vine of Chaos. It grows in a basin of red grass at the north end of Sinang Hollow.",
      ],
    ],
    route: {
      id: "climb",
      title: "How to reach the vine",
      stops: [
        {
          title: "Climb from the east bank of the pond",
          body: [
            "Follow the red plants uphill. The way winds west and then north, and takes about 35 seconds at a sprint.",
          ],
          picture: {
            name: "stop-way-to-red-grass",
            alt: "A green slope with patches of red grass between rocks and coral",
          },
        },
        {
          title: "Get past the Kimashi",
          body: [
            "A level 4 Kimashi with 1040 health guards the basin and kills a level 1 character in seconds. Save first.",
            [
              "Players on Steam ",
              {
                text: "recommend a Potion of Supreme Speed",
                href: "https://steamcommunity.com/app/1154960/discussions/0/758430465206005920/",
              },
              " to dodge its attacks.",
            ],
          ],
          picture: {
            name: "stop-vine-and-kimashi",
            alt: "A Kimashi, a tall figure of dark wood, stands in red grass, with the purple vine behind it",
          },
        },
      ],
    },
    folds: [],
    finish:
      'At the creature, choose "Mix the Vine of Chaos with the incomplete mixture" and confirm. The game says the result "will most likely be a violent one".',
    outcome: "The creature explodes.",
    after: [
      "Iago asks you to leave Bisawa, and his opinion of you drops by 65. He ends every later talk with his greeting, so he pays no gold.",
    ],
    picture: { name: "outcome-chaotic", alt: "Huge white ribs and red remains lie in the pass" },
  },
  {
    id: "crushing-end",
    pin: "trapdoor",
    achievement: "A Crushing End",
    steamIcon: "14b87c799d61c09aad4ed698ceb888696ed585e2",
    action: "Break the beam in the food store",
    body: [
      "You don't need Yogek, a plant or any skill for the beam. The food store lies right under the creature.",
    ],
    route: {
      id: "store",
      title: "How to reach the support beam",
      stops: [
        {
          title: "Open the trapdoor",
          body: [
            "It lies under the wooden roof beside the creature. Pick its Very Easy lock or use the Food Store Key. The game doesn't count either as a crime.",
          ],
          picture: {
            name: "stop-trapdoor-and-creature",
            alt: "A wooden roof over a trapdoor, with the Giant Creature right behind it",
          },
        },
        {
          title: "Break the beam",
          body: [
            'Climb down and go straight ahead to the leaning beam with the shell lantern. Choose "Lean Against Support Beam", then "Break the Beam".',
          ],
          picture: {
            name: "stop-store-from-ladder",
            alt: "The food store: a leaning wooden beam with a bright lantern, and barrels behind it",
          },
        },
      ],
    },
    folds: [
      {
        title: "Your chance to pick the lock",
        rows: [
          ["Thievery 1 to 6", "30 to 40%"],
          ["Thievery 10", "60%"],
          ["Thievery 20", "100%"],
        ],
      },
      {
        title: "Where to find the Food Store Key",
        body: [
          "It lies in the left stove in Iago's house. Taking it is stealing, and your first theft unlocks the Thief achievement.",
          "The front door is locked and needs Iago's Key, which he carries. Crouch behind him while he kneels in front of the house and pickpocket it. At Thievery 5 and Agility 4 the game showed a chance of 92%.",
          "You can also pick the front door, but only from Thievery 10, where the chance is 20%.",
        ],
        picture: {
          name: "stop-key-in-stove",
          alt: "A small golden key lies in the open left door of a stove",
        },
      },
    ],
    outcome: "The creature crashes through the food store and is buried under the rubble.",
    after: [
      "The pass is empty. Iago blames you and tells you to leave, and his opinion of you drops by 95. Mirk attacks you when you talk to him.",
    ],
    picture: {
      name: "outcome-crushing",
      alt: "The creature lies in the collapsed food store behind the broken beam",
    },
  },
  {
    id: "violent-end",
    pin: "creature",
    achievement: "A Violent End",
    steamIcon: "8897a504c23ee7f7e125a2bbacc21d631087286f",
    action: "Attack the creature",
    body: [
      "You don't need Yogek or a plant. Attack the creature. On your fourth hit it breaks free.",
      "Save first, so that you can go back.",
    ],
    folds: [],
    outcome: "The creature breaks free in a rage and destroys Bisawa.",
    after: ["Iago and the villagers die, so nobody pays you. Yogek tells you that Bisawa is gone."],
    picture: {
      name: "outcome-violent",
      alt: "The deck of Bisawa is wrecked, and villagers lie dead",
    },
  },
];

export interface Request {
  say: string;
  needs: string;
  replies?: Request[];
}

export const goldIntro: Text[] = [
  "Once the quest is complete, ask Iago for a reward. He pays 200 gold, once, whichever reply convinces him.",
  "He pays after A Serene End and A Crushing End. After A Chaotic End and A Violent End you get nothing. The game's files say that he also pays after A Mysterious End.",
  "Your first talk with him after an ending may hold only his reaction. Talk to him again to get these replies:",
];
export const requests: Request[] = [
  {
    say: "As I have resolved your trade route, perhaps some gold for a weary traveler?",
    needs:
      "Speech 5. If it fails, you lose 25 reputation and this reply, but you can still use the next one.",
  },
  {
    say: "Now that I've saved your city, I believe payment is necessary.",
    needs: "The Capitalist trait. Iago refuses, and you press him with one of these:",
    replies: [
      {
        say: "Naturally, and yet here you are, providing thanks. Let's settle this honorably.",
        needs: "The Aristocrat trait",
      },
      {
        say: "I'll break your neck if I do not see gold in my hands!",
        needs: "The Brute trait",
      },
      {
        say: "The merchant's road has been unblocked, allowing trade to flourish. Is that not worth a few coins?",
        needs: "No other trait",
      },
    ],
  },
];

export const hermitDead: Text[] = [
  [
    "You don't have to start over. Two endings work without his mixture: ",
    { text: "break the beam in the food store", href: "#crushing-end" },
    " or ",
    { text: "attack the creature", href: "#violent-end" },
    ".",
  ],
  "The three plant endings need the mixture. If you don't have it yet, load a save from before Yogek died.",
  [
    "Monsters can kill him, so don't lead any to his camp. ",
    {
      text: "The developer confirmed this on Steam",
      href: "https://steamcommunity.com/app/1154960/discussions/0/695375393909353778/",
    },
    ".",
  ],
];

/** Other achievements that a player comes close to during the quest. */
export const achievements: [string, string][] = [
  ["Thief", "Steal any item. The Food Store Key counts."],
  ["Island Hopper", "Explore all four floating islands. The one with the blossom is the first."],
  ["Rule Breaker", "Reach Akaga without moving the creature. This guide doesn't have a route yet."],
];

export const basis =
  "We played all five endings in Demo 0.0.10.91. We read the chances for locks from the game without picking one, and we didn't test Iago's reward after A Mysterious End.";
