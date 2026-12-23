// The guide to "Between a rock and a hard place" for Demo 0.0.10.91. sources.md beside this file
// names the evidence for every fact, so change both together. Text in quotation marks is the game's.
import type { Area } from "../map/area.ts";
import type { Pin, Place } from "../map/pins.ts";

/** A sentence, or a sentence in parts where some of them are links. */
export type Text = string | (string | { text: string; href: string })[];

export const title = "Between a rock and a hard place";
export const intro =
  "A Giant Creature is stuck in the pass between Bisawa and Akaga. There are five ways to move it, and each one finishes the quest. What happens stays hidden until you open it.";

/** The part of the map that holds the whole quest. */
export const questArea: Area = { west: -296, east: -34, south: -1152, north: -900 };

export const pins: Pin[] = [
  {
    id: "iago",
    label: "1",
    name: "Iago the Old",
    x: -210.4,
    y: -1097.05,
    tone: "step",
    side: "right",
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
    x: -154.56,
    y: -1057.39,
    tone: "blossom",
    side: "left",
    section: "serene-end",
  },
  {
    id: "flower",
    label: "B",
    name: "Mysterious Flower",
    x: -208.89,
    y: -967.29,
    tone: "flower",
    side: "right",
    section: "mysterious-end",
  },
  {
    id: "vine",
    label: "C",
    name: "Vine of Chaos",
    x: -245.41,
    y: -932.34,
    tone: "vine",
    side: "right",
    section: "chaotic-end",
  },
  {
    id: "trapdoor",
    label: "D",
    name: "Food store trapdoor",
    x: -95.01,
    y: -1065,
    tone: "door",
    side: "above",
    section: "crushing-end",
  },
];

export const places: Place[] = [
  { name: "Bisawa", x: -232, y: -1129 },
  { name: "Sinang Hollow", x: -196, y: -995 },
];

export interface Step {
  id: string;
  pin?: string;
  title: string;
  objective?: string;
  body: Text[];
  journalLabel: string;
  journal: string[];
}

export const steps: Step[] = [
  {
    id: "iago",
    pin: "iago",
    title: "Talk to Iago the Old in Bisawa",
    objective: "Ask the villagers what can be done about the creature blocking the pass",
    body: ["Whatever you answer, he tells you about the hermit Yogek in Sinang Hollow."],
    journalLabel: "The new journal entry starts with one of these",
    journal: [
      "Iago, an old man from the village, has sent me to find an alchemist in the forest.",
      "I found little welcome in Bisawa - the elder made that clear enough.",
    ],
  },
  {
    id: "yogek",
    pin: "yogek",
    title: "Get the Incomplete Mixture from Hermit Yogek",
    objective: "Speak to the hermit in the coral forest",
    body: [
      "His camp is in Sinang Hollow, north of Bisawa. Tell him about the beast and he gives you the mixture for free.",
      "If he says he has no time for you, the quest hasn't started yet. Talk to Iago first.",
    ],
    journalLabel: "The new journal entry starts with this",
    journal: ["I have been given an incomplete mixture by the hermit."],
  },
  {
    id: "plant",
    title: "Gather a plant",
    objective: "Find an active ingredient",
    body: [
      [
        "Each plant leads to its own ending: the ",
        { text: "Blossom of Serenity", href: "#serene-end" },
        ", the ",
        { text: "Mysterious Flower", href: "#mysterious-end" },
        " or the ",
        { text: "Vine of Chaos", href: "#chaotic-end" },
        ". You can gather all three and decide at the creature.",
      ],
    ],
    journalLabel: "The new journal entry starts with this",
    journal: ["I have found an active ingredient I can use to take care of the Creature."],
  },
  {
    id: "creature",
    pin: "creature",
    title: "Go to the Giant Creature",
    body: [
      "It is stuck in the pass east of Bisawa. Save here, so that you can try the other endings too.",
    ],
    journalLabel: "When the quest is finished, your journal says",
    journal: ["The creature has been removed from the path."],
  },
];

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
  outcome: string;
  after: string;
  journal: string;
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
      ["You need the ", mixture, " and the orange Blossom of Serenity."],
      "The blossom grows on a floating island, high above the northeast side of Bisawa. This guide doesn't have the way up yet.",
      'At the creature, choose "Mix the Blossom of Serenity with the incomplete mixture". The game tells you that the result "will most likely be a peaceful one". Then confirm.',
    ],
    outcome: "The creature breaks free and glides away.",
    after: 'The food store is still standing, and Iago calls you "an honored guest in Bisawa".',
    journal:
      "The serene potion has allowed the beast to break free from its position, and it has gracefully glided away.",
  },
  {
    id: "mysterious-end",
    pin: "flower",
    achievement: "A Mysterious End",
    steamIcon: "fb0fba910c50b35552bde7a34164698cd5e7214d",
    action: "Mix in the Mysterious Flower",
    body: [
      ["You need the ", mixture, " and the blue Mysterious Flower."],
      "The flower grows under water in Sinang Hollow, northeast of Yogek's camp.",
      'At the creature, choose "Mix the Mysterious Flower with the incomplete mixture". The game tells you that the result "will most likely be a mysterious - but not deadly - outcome". Then confirm.',
    ],
    outcome: "The creature shrinks to a small version of itself.",
    after:
      "Iago thanks you but is uneasy about it. Chasa wants to keep the little creature and feed it.",
    journal:
      "The mysterious creature blocking the route from Bisawa has been cleared by feeding it a potion with surprising effects - it has shrunken down into a small version of itself!",
  },
  {
    id: "chaotic-end",
    pin: "vine",
    achievement: "A Chaotic End",
    steamIcon: "b25585351e28968f74f0ae45175a9a8f1bbd17e6",
    action: "Mix in the Vine of Chaos",
    body: [
      ["You need the ", mixture, " and the purple Vine of Chaos."],
      "The vine grows in the red grass at the north end of Sinang Hollow. A Kimashi stands right beside it.",
      'At the creature, choose "Mix the Vine of Chaos with the incomplete mixture". The game tells you that the result "will most likely be a violent one". Then confirm.',
    ],
    outcome: "The creature explodes.",
    after: "Iago asks you to leave Bisawa.",
    journal:
      "I fed the creature a very potent potion, and its effects were quite violent. Viscera and bone fragments litter the beach, all that remains of the poor beast.",
  },
  {
    id: "crushing-end",
    pin: "trapdoor",
    achievement: "A Crushing End",
    steamIcon: "14b87c799d61c09aad4ed698ceb888696ed585e2",
    action: "Break the beam in the food store",
    body: [
      "You don't need the hermit or a plant.",
      [
        "The trapdoor beside the creature leads down to the food store. ",
        {
          text: "One player got in by picking the lock",
          href: "https://steamcommunity.com/app/1154960/discussions/0/758430465206197747/",
        },
        ". There is also a Food Store Key in Bisawa, northwest of where Iago stands. It belongs to him, so taking it is theft, and we haven't tried it on the trapdoor.",
      ],
      'Inside, choose "Lean Against Support Beam", then "Break the Beam". The beam needs no skill.',
    ],
    outcome: "The creature crashes through the food store and is buried under the rubble.",
    after: "Iago blames you and tells you to leave. Mirk attacks you when you talk to him.",
    journal:
      "I have successfully moved the beast by collapsing the food store underneath it. The creature is now buried beneath rubble.",
  },
  {
    id: "violent-end",
    pin: "creature",
    achievement: "A Violent End",
    steamIcon: "8897a504c23ee7f7e125a2bbacc21d631087286f",
    action: "Attack the creature",
    body: [
      "You don't need the hermit or a plant.",
      'Hit the creature and keep hitting it. The journal says it takes "a few hits".',
    ],
    outcome: "The creature breaks free in a rage and destroys Bisawa.",
    after: "Yogek tells you that Bisawa is gone. We don't know whether Iago survives to pay you.",
    journal:
      "After a few hits, the beast became furious, breaking free from its position. The village of Bisawa was in its destructive path.",
  },
];

export interface Request {
  say: string;
  needs: string;
  gold?: number;
  replies?: Request[];
}

export const goldIntro =
  "When the quest is finished, ask Iago for gold. We don't know yet which traits the replies need or how much Speech is enough.";
export const requests: Request[] = [
  {
    say: "As I have resolved your trade route, perhaps some gold for a weary traveler?",
    needs: "Needs enough Speech. Without it, he refuses.",
    gold: 200,
  },
  {
    say: "Now that I've saved your city, I believe payment is necessary.",
    needs: "Needs a trait. He refuses at first, then you can answer:",
    replies: [
      {
        say: "Naturally, and yet here you are, providing thanks. Let's settle this honorably.",
        needs: "Needs a trait.",
        gold: 250,
      },
      {
        say: "I'll break your neck if I do not see gold in my hands!",
        needs: "Needs a trait.",
        gold: 250,
      },
      {
        say: "The merchant's road has been unblocked, allowing trade to flourish. Is that not worth a few coins?",
        needs: "Needs nothing more.",
        gold: 100,
      },
    ],
  },
];

export const hermitDead: Text[] = [
  'You don\'t have to start over. Your journal tells you to "Find Another Way to Clear the Creature", and two endings work without his mixture.',
  [
    { text: "Break the beam in the food store", href: "#crushing-end" },
    " or ",
    { text: "attack the creature", href: "#violent-end" },
    ". For the three plant endings you need the mixture. If you don't have it yet, load a save from before he died.",
  ],
  [
    "Monsters can kill him, so don't lead any to his camp. ",
    {
      text: "The developer explained this on Steam",
      href: "https://steamcommunity.com/app/1154960/discussions/0/695375393909353778/",
    },
    ".",
  ],
];

export const basis =
  "Based on the game files of Demo 0.0.10.91. We haven't checked every step in the game.";
