// The guide to "Between a rock and a hard place" for Demo 0.0.10.91. sources.md beside this file
// names the evidence for every fact, so change both together. Text in quotation marks is the game's.
import type { Area } from "../map/area.ts";
import type { Line, Pin, Place, Tone } from "../map/pins.ts";

/** A sentence, or a sentence in parts where some of them are links. */
export type Text = string | (string | { text: string; href: string })[];

export const title = "Between a rock and a hard place";
export const intro =
  "A Giant Creature is stuck in the pass between Bisawa and Akaga and blocks the road. The quest has five endings, each with its own Steam achievement. Outcomes are folded because of spoilers.";
export const advice: Text = [
  "At level 1, the easiest endings are ",
  { text: "A Crushing End", href: "#crushing-end" },
  " and ",
  { text: "A Mysterious End", href: "#mysterious-end" },
  ". The Blossom of Serenity is next to a level 3 Coratiba, and the Vine of Chaos is next to a level 4 Kimashi.",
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
      "Ask him about the creature. Every answer leads to Yogek, a hermit who brews potions in Sinang Hollow.",
      "From 6:00 to 12:00 he kneels in front of his house.",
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
      "Leave Bisawa at the northeast corner and head northwest through the coral forest, then west and finally south to his dock. That's about 25 seconds if you sprint. Tell him about the beast and he gives you the mixture for free.",
      "There's a Red Ogobi, a Hollow Horn and a few Coratibas in the forest. Lose them before you get to his camp. He won't talk while an enemy is close, and monsters can kill him.",
    ],
    folds: [
      {
        title: "Yogek won't talk to you",
        body: [
          "If he says he has no time for you, you haven't talked to Iago about the creature yet.",
          "If you can't talk to him at all, an enemy is still close by.",
        ],
      },
    ],
  },
  {
    id: "plant",
    title: "Get one of three plants",
    body: [
      "Each plant leads to a different ending. You can also collect all three and decide at the creature.",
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
      "That finishes the quest. Go back to Iago only if you want his reward.",
    ],
    folds: [
      {
        title: "Going through the pass ends the Demo",
        body: ['This applies once the road is open. "Keep playing" puts you back in the pass.'],
      },
    ],
  },
];

/** The plants of the third step, by the ending that each one leads to. */
export const plants = [
  {
    ending: "serene-end",
    name: "Blossom of Serenity",
    where: "On a floating island, next to a Coratiba",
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
          title: "Unblock it and stand in the middle",
          body: [
            'Choose "Investigate", then blast it open with mana (Intelligence 5) or smash it (Strength 5). If your stat is too low it fails, but you don\'t lose anything.',
            "Now a bubble comes out every 8 seconds and carries you up in about 7.",
          ],
          picture: {
            name: "stop-way-2-bubble",
            alt: "A large bubble rises from the open vent beside a house with a straw roof",
          },
        },
        {
          title: "Jump south onto the island",
          body: [
            "The bubble stops at the top for 2 seconds before it bursts. Jump off onto the grass as soon as it stops.",
          ],
          picture: {
            name: "stop-way-5-island-edge",
            alt: "The bubble beside the edge of the floating island, where a purple Coratiba stands among ruins",
          },
        },
        {
          title: "Take the blossom",
          body: [
            "It's on the rocks next to some skeletons. A level 3 Coratiba with 308 health stands right beside it and hits for about 51. Save before you go up. You can take the blossom and jump off without fighting.",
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
        title: "Intelligence and Strength below 5",
        body: [
          "If one of them is at 4, drink a Potion of Lesser Enhance Intelligence or Lesser Enhance Strength. It adds 1 point for 60 seconds. Yogek and Hiamo, the trader on Bisawa's deck, can both have them, each potion on about one day in three.",
          "A Throwing Potion of Poison also opens the vent, with any stats.",
        ],
      },
      {
        title: "Way down",
        body: [
          "Jumping straight down costs 127 to 138 health, or nothing if you drink a Potion of Lesser Slowfall first. Without one, sprint off the north edge onto the cliff below and drop from ledge to ledge. That costs about 90.",
        ],
      },
    ],
    finish:
      'Take it to the creature, choose "Mix the Blossom of Serenity with the incomplete mixture" and confirm.',
    outcome: "The creature gets free and glides away.",
    after: [
      'Iago calls you "an honored guest in Bisawa" (+85 opinion), and the food store is untouched.',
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
            "It's in the middle of Sinang Hollow, northeast of Yogek's camp. A Hollow Horn on the shore shoots at you and hits for up to 44. It can't reach you in the cave.",
          ],
          picture: {
            name: "stop-flower-pond",
            alt: "A pond with a sandy shore under a cliff with red coral",
          },
        },
        {
          title: "Dive into the cave",
          body: [
            "Swim north under the rock. The flower is at the far end, about 10 seconds from the shore. You can hold your breath for 65 seconds.",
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
      "Iago thanks you, but he's uneasy about it (+35 opinion). Chasa wants to keep the little creature and feed it.",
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
            "Start on the east bank and follow the red plants uphill, first west, then north. It takes about 25 seconds if you sprint.",
          ],
          picture: {
            name: "stop-way-to-red-grass",
            alt: "A green slope with patches of red grass between rocks and coral",
          },
        },
        {
          title: "Take the vine",
          body: [
            "A level 4 Kimashi with 1040 health stands next to the vine and hits for 56 or 112. Save first. You can sprint past it and take the vine without fighting, but it may still kill you.",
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
    after: ["Iago asks you to leave Bisawa (-65 opinion). You can't ask him for gold after this."],
    picture: { name: "outcome-chaotic", alt: "The creature's ribs and remains in the pass" },
  },
  {
    id: "crushing-end",
    pin: "trapdoor",
    achievement: "A Crushing End",
    steamIcon: "14b87c799d61c09aad4ed698ceb888696ed585e2",
    action: "Break the beam in the food store",
    body: [
      "The food store is right under the creature. This ending works without Yogek or a plant.",
    ],
    route: {
      id: "store",
      title: "Route to the support beam",
      stops: [
        {
          title: "Open the trapdoor",
          body: [
            "It's under the wooden roof next to the creature. Pick the Very Easy lock, which isn't a crime here, or use the Food Store Key.",
          ],
          picture: {
            name: "stop-trapdoor-and-creature",
            alt: "A wooden roof over a trapdoor, with the Giant Creature right behind it",
          },
        },
        {
          title: "Break the beam",
          body: [
            'Climb down and walk straight ahead to the leaning beam with the shell lantern. Choose "Lean Against Support Beam", then "Break the Beam". There is no skill check.',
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
        title: "Trapdoor lock chances",
        rows: [
          ["Thievery 1 to 6", "30 to 40%"],
          ["Thievery 10", "60%"],
          ["Thievery 20", "100%"],
        ],
      },
      {
        title: "Food Store Key",
        body: [
          "It's in the left stove in Iago's house. Taking it is stealing, so if you haven't stolen anything yet, you also get the Thief achievement.",
          "The front door is locked, and Iago carries the key. Crouch behind him while he kneels in front of the house and pickpocket it. At Thievery 5 and Agility 4 your chance is 92%.",
          "You can also pick the front door, but your chance is 0% below Thievery 10 and 20% at 10. If someone sees you, each try adds 50 to your bounty. Opening it with his key is a crime too.",
        ],
        picture: {
          name: "stop-key-in-stove",
          alt: "A small golden key lies in the open left door of a stove",
        },
      },
    ],
    outcome: "The creature falls into the food store and is buried.",
    after: [
      "The pass is clear, but Iago blames you and tells you to leave (-95 opinion). Mirk attacks you if you talk to him.",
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
      "It breaks free on your fourth hit. Save before that. This ending works without Yogek or a plant.",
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
  "After A Serene End, A Mysterious End or A Crushing End, Iago pays you 200 gold once if you ask him. There is no gold after A Chaotic End or A Violent End.",
  "If he only comments on what you did, talk to him again. Then use one of these replies:",
];
export const requests: Request[] = [
  {
    say: "As I have resolved your trade route, perhaps some gold for a weary traveler?",
    needs:
      "Speech 5. Below that it fails, you lose 25 reputation and the reply is gone. You can still use the next one if you have its trait.",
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
        needs: "No other trait",
      },
    ],
  },
];

export const hermitDead: Text[] = [
  [
    "Two endings work without him: ",
    { text: "break the beam in the food store", href: "#crushing-end" },
    " or ",
    { text: "attack the creature", href: "#violent-end" },
    ".",
  ],
  "For the three plant endings you need his mixture. If you didn't get it before he died, load an earlier save.",
  [
    "Monsters can kill him if they follow you to his camp, as ",
    {
      text: "the developer confirmed on Steam",
      href: "https://steamcommunity.com/app/1154960/discussions/0/695375393909353778/",
    },
    ".",
  ],
];

/** Other achievements that a player comes close to during the quest. */
export const achievements: [string, string][] = [
  ["Thief", "Steal something. The Food Store Key counts."],
  [
    "Rule Breaker",
    "Get to Akaga while the creature still blocks the pass. Swim from Bisawa's beach with the coral reef on your right, then east to the big dark rock with the rowing boat. Pass between the cliff and the rock and stay close to the rock, because there is a whirlpool on the cliff side. Then swim toward Akaga's pier. It takes about 45 seconds, and the Demo ends before you get there.",
  ],
  ["Island Hopper", "Explore all four floating islands, including the one with the blossom."],
];

export const basis = "For Demo 0.0.10.91.";
