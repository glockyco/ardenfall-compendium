// The guide to "Between a rock and a hard place" for Demo 0.0.10.91. sources.md beside this file
// names the evidence for every fact, so change both together. Text in quotation marks is the game's.
import type { Area } from "../map/area.ts";
import type { Line, Pin, Place, Tone } from "../map/pins.ts";

/** A sentence, or a sentence in parts where some of them are links. */
export type Text = string | (string | { text: string; href: string })[];

export const title = "Between a rock and a hard place";
export const intro =
  "A Giant Creature is stuck in the pass between Bisawa and Akaga and blocks the road. The quest has five endings, each with its own Steam achievement.";
export const advice: Text = [
  "At level 1, the easiest endings are ",
  { text: "A Crushing End", href: "#crushing-end" },
  " and ",
  { text: "A Mysterious End", href: "#mysterious-end" },
  ". The plants for A Serene End and A Chaotic End are guarded by monsters that can kill you in three hits.",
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
  /** For a link that opens it. */
  id?: string;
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
      "Ask him about the creature. He sends you to Yogek, a hermit who brews potions in Sinang Hollow.",
      "You'll find Iago in front of his house from 6:00 to 12:00.",
    ],
    folds: [
      {
        title: "Iago's schedule",
        rows: [
          ["0:00 to 6:00", "In bed in his house"],
          ["6:00 to 12:00", "In front of his house"],
          ["12:00 to 18:00", "Walking through Bisawa"],
          ["18:00 to 24:00", "At the campfire on the beach with the other villagers"],
        ],
      },
    ],
  },
  {
    id: "yogek",
    pin: "yogek",
    title: "Get the Incomplete Mixture from Hermit Yogek",
    body: [
      "Leave Bisawa at the northeast corner and go northwest through the coral forest. His camp is on the west side, and you come to it from the north. Tell him about the beast and he gives you the mixture for free.",
      "There's a Red Ogobi, a Hollow Horn and a few Coratibas in the forest. Lose them before you get to Yogek. He won't talk to you while an enemy is close, and they can kill him.",
    ],
    folds: [
      {
        title: "Yogek won't talk to you",
        body: [
          "If he says he has no time for you, you haven't talked to Iago about the creature yet.",
          "If you can't talk to him at all, there's still an enemy close by.",
        ],
      },
    ],
  },
  {
    id: "plant",
    title: "Get one of three plants",
    body: [
      "The plant you use decides which ending you get. You can carry all three and choose when you're at the creature. You can also get them before you talk to Iago and Yogek.",
      [
        "Skip this step for ",
        { text: "A Crushing End", href: "#crushing-end" },
        " or ",
        { text: "A Violent End", href: "#violent-end" },
        ".",
      ],
    ],
    folds: [],
  },
  {
    id: "creature",
    pin: "creature",
    title: "Go to the Giant Creature",
    body: [
      "It's stuck in the pass at the east end of the beach. Save first if you want to see the other endings too. Then talk to it and pick the plant you want to mix in.",
      "That completes the quest. Go back to Iago only if you want his reward.",
    ],
    folds: [
      {
        title: "End of the Demo",
        body: [
          'If you walk on toward Akaga once the road is open, you get the end screen. Choose "Keep playing" and you\'re back in the pass.',
        ],
      },
    ],
  },
];

interface Plant {
  ending: string;
  name: string;
  where: string;
  /** How to get up there, for a plant that nobody can walk to. */
  way?: string;
  picture: string;
}
/** The plants of the third step, by the ending that each one leads to. */
export const plants: readonly Plant[] = [
  {
    ending: "serene-end",
    name: "Blossom of Serenity",
    where: "On a floating island, next to a Coratiba",
    way: "A vent at the northeast edge of Bisawa carries you up once you have unblocked it.",
    picture: "stop-blossom",
  },
  {
    ending: "mysterious-end",
    name: "Mysterious Flower",
    where: "Underwater, at the back of a flooded cave",
    picture: "scene-flower",
  },
  {
    ending: "chaotic-end",
    name: "Vine of Chaos",
    where: "In red grass, next to a Kimashi",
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
        "The orange Blossom of Serenity grows on the island floating above Bisawa. A vent on the ground can carry you up there, but you have to unblock it first. You also need Yogek's ",
        mixture,
        ".",
      ],
    ],
    route: {
      id: "vent",
      pin: "vent",
      title: "Route to the floating island",
      stops: [
        {
          title: "Find the blocked vent",
          body: [
            "Look for the blue vent at the northeast edge of Bisawa, next to the small house by the cliff.",
          ],
          picture: {
            name: "stop-vent-blocked",
            alt: "A dark blue vent among pink and red coral, with faint blue smoke",
          },
        },
        {
          title: "Unblock the vent",
          body: [
            'Choose "Investigate", then blast it open with mana (Intelligence 5) or smash it (Strength 5).',
            "Now a bubble comes out every few seconds. Stand in the middle and it carries you up.",
          ],
          picture: {
            name: "stop-way-2-bubble",
            alt: "A large bubble rises from the open vent beside a house with a straw roof",
          },
        },
        {
          title: "Jump south onto the island",
          body: [
            "Jump onto the grass as soon as the bubble stops at the top. It bursts two seconds later.",
          ],
          picture: {
            name: "stop-way-5-island-edge",
            alt: "The bubble beside the edge of the floating island, where a purple Coratiba stands among ruins",
          },
        },
        {
          title: "Take the blossom",
          body: [
            "It's on the rocks next to some skeletons, and a level 3 Coratiba stands right beside it. Save before you go up. You don't have to fight it.",
            ["To leave the island, see ", { text: "Getting back down", href: "#down" }, "."],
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
        title: "If your Intelligence and Strength are too low",
        body: [
          "If one of them is at 4, drink a Potion of Lesser Enhance Intelligence or Lesser Enhance Strength. It adds 1 point for 60 seconds. Yogek and Hiamo, the merchant on Bisawa's deck, sometimes sell them. Their stock changes every day.",
          "If you have a Throwing Potion of Poison, you can open the vent with that. Yogek and Hiamo sometimes sell it.",
        ],
      },
      {
        id: "down",
        title: "Getting back down",
        body: [
          "There is a chest on the west side of the island, past the Coratiba. It isn't locked and always holds four Potions of Lesser Slowfall. Drink one and jump, and you take no damage.",
          "Without a potion, sprint off the north edge onto the cliff below and drop from ledge to ledge. That costs about 90 health. Don't jump straight down, because that costs about 130.",
        ],
      },
    ],
    finish:
      'Take it to the creature, choose "Mix the Blossom of Serenity with the incomplete mixture" and confirm.',
    outcome: "The creature gets free and glides away.",
    after: ['Iago calls you "an honored guest in Bisawa", and the food store is untouched.'],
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
        "Get the ",
        mixture,
        " from Yogek first. The blue Mysterious Flower is close to his camp, underwater at the back of a flooded cave.",
      ],
    ],
    route: {
      id: "cave",
      title: "Route to the flower",
      stops: [
        {
          title: "Find the pond",
          body: [
            "It's in the middle of Sinang Hollow, northeast of Yogek's camp. A Hollow Horn near the shore shoots at you for up to 44 damage, so get into the water quickly. There are no enemies in the cave.",
          ],
          picture: {
            name: "stop-flower-pond",
            alt: "A pond with a sandy shore under a cliff with red coral",
          },
        },
        {
          title: "Dive into the cave",
          body: [
            "Swim north under the rock. The flower is at the far end, about 10 seconds from the shore. You have plenty of breath for that.",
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
      'At the creature, choose "Mix the Mysterious Flower with the incomplete mixture" and confirm.',
    outcome: "The creature shrinks to a small version of itself.",
    after: [
      "Iago thanks you, but he's uneasy about it. Chasa wants to keep the little creature and feed it.",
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
        "The purple Vine of Chaos grows in a basin full of red grass at the north end of Sinang Hollow. Bring it and Yogek's ",
        mixture,
        " to the creature.",
      ],
    ],
    route: {
      id: "climb",
      title: "Route to the vine",
      stops: [
        {
          title: "Climb up from the pond",
          body: [
            "Start on the east bank and follow the red plants uphill, first west, then north.",
          ],
          picture: {
            name: "stop-way-to-red-grass",
            alt: "A green slope with patches of red grass between rocks and coral",
          },
        },
        {
          title: "Take the vine",
          body: [
            "A level 4 Kimashi guards the vine, and at level 1 it kills you in two or three hits. Save first. You don't have to fight it. Sprint in, take the vine and run back to the east bank of the pond. The Kimashi chases you, but it's gone by the time you get there.",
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
      'At the creature, choose "Mix the Vine of Chaos with the incomplete mixture" and confirm.',
    outcome: "The creature explodes.",
    after: ["Iago asks you to leave Bisawa. You can't ask him for Diyuul after this."],
    picture: { name: "outcome-chaotic", alt: "The creature's ribs and remains in the pass" },
  },
  {
    id: "crushing-end",
    pin: "trapdoor",
    achievement: "A Crushing End",
    steamIcon: "14b87c799d61c09aad4ed698ceb888696ed585e2",
    action: "Break the beam in the food store",
    body: [
      "The food store is right under the creature. The map calls it Underground Preservium. You don't need Yogek or a plant for this ending.",
    ],
    route: {
      id: "store",
      title: "Route to the support beam",
      stops: [
        {
          title: "Open the trapdoor",
          body: [
            "It's under the wooden roof next to the creature. Pick the lock, which isn't a crime, or use the Food Store Key. Bring a few lockpicks, because each failed try breaks one. You can buy them from Gekki. Talk to him on the beach where the game starts, and he moves to a camp just east of the pond in Sinang Hollow. He only trades there.",
          ],
          picture: {
            name: "stop-trapdoor-and-creature",
            alt: "A wooden roof over a trapdoor, with the Giant Creature right behind it",
          },
        },
        {
          title: "Break the beam",
          body: [
            'Climb down and walk straight ahead to the leaning beam with the shell lantern. Choose "Lean Against Support Beam", then "Break the Beam".',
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
        title: "Chance to pick the lock",
        rows: [
          ["Thievery 1 to 6", "30 to 40%"],
          ["Thievery 10", "60%"],
          ["Thievery 20", "100%"],
        ],
      },
      {
        title: "Food Store Key",
        body: [
          "It's in the left stove in Iago's house. Taking it counts as stealing, and you get the Thief achievement if you don't have it yet.",
          "The front door is locked, and Iago carries the key. Save first, then crouch behind him while he kneels in front of the house and pickpocket it. At Thievery 5 and Agility 4 your chance is 92%.",
          "You can also pick the front door, but only from Thievery 10, and then your chance is 20%. Picking it or using his key is a crime. If someone sees you pick it, every try adds 50 to your bounty.",
        ],
        picture: {
          name: "stop-key-in-stove",
          alt: "A small golden key lies in the open left door of a stove",
        },
      },
    ],
    outcome: "The creature falls into the food store and is buried.",
    after: [
      "The pass is clear, but Iago blames you and tells you to leave. He still pays you if you ask for it. Mirk attacks you if you talk to him.",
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
      "Save first. Some players say the game hung because they killed the creature before its scene started. It breaks free when you hit it for the fourth time. You don't need Yogek or a plant for this ending.",
    ],
    folds: [],
    outcome: "The creature breaks free and destroys Bisawa.",
    after: ["Iago and the villagers are dead. Yogek tells you that Bisawa is gone."],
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
  "After A Serene End, A Mysterious End or A Crushing End, Iago gives you 200 Diyuul if you ask for it. You only get it once. After A Chaotic End or A Violent End you can't ask him.",
  "If you can't ask him the first time, talk to him again. Then pick one of these replies:",
];
export const requests: Request[] = [
  {
    say: "As I have resolved your trade route, perhaps some gold for a weary traveler?",
    needs: "Speech 5. If yours is lower, you lose 25 reputation and can't use this reply again.",
  },
  {
    say: "Now that I've saved your city, I believe payment is necessary.",
    needs: "The Capitalist trait. Iago refuses at first, and you answer with one of these:",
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
        needs: "Only the Capitalist trait",
      },
    ],
  },
];

export const hermitDead: Text[] = [
  [
    "You can still get two endings without him: ",
    { text: "break the beam in the food store", href: "#crushing-end" },
    " or ",
    { text: "attack the creature", href: "#violent-end" },
    ".",
  ],
  "For the three plant endings you need his mixture. If you didn't get it before he died, load an earlier save.",
  "Monsters can kill him if they follow you to his camp.",
];

/** Other achievements that a player comes close to during the quest. */
export const achievements: [string, string][] = [
  ["Thief", "Steal something. The Food Store Key counts."],
  [
    "Rule Breaker",
    "Get to Akaga while the creature still blocks the pass. Swim from Bisawa's beach with the coral reef on your right, then east to the big dark rock with the rowing boat. Pass between the cliff and the rock and stay close to the rock, because there is a whirlpool on the cliff side. Then swim toward Akaga's pier. It takes about 45 seconds. The Demo ends on the way, and you get the achievement.",
  ],
  ["Island Hopper", "Explore all four floating islands, including the one with the blossom."],
];

export const basis = "For Demo 0.0.10.91.";
