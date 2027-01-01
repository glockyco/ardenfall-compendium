// The screens of the game at the top of "Game Mechanics". Each mark stands beside something whose meaning the screen doesn't
// say, and its words are sentences of the topic that it leads to. `scripts/pictures.ts` draws the pictures from here.
import type { RuleId } from "./rules.ts";

/** The units of all places here, in which the game lays out its windows. */
export const SCREEN = { width: 1920, height: 1080 };
/** A point of the screen, or of a picture in percent. */
export type At = readonly [x: number, y: number];
export interface Cut {
  left: number;
  top: number;
  width: number;
  height: number;
}
export interface ScreenText {
  id: "world" | "conversation" | "inventory";
  name: string;
  /** What can be seen and read in the picture. */
  alt: string;
  /** What a phone shows of it, one below the other, because the words of the whole screen would be too small there. */
  cuts: readonly Cut[];
  marks: readonly {
    name: string;
    at: At;
    /** Where it stands on a phone, if the thing is so small there that the mark would cover it. */
    atOnPhone?: At;
    topic: RuleId;
    /** The note of the topic that explains it. */
    note?: string;
    /** How its sentence there begins, and how many it takes from there on. */
    begins: string;
    sentences?: number;
  }[];
}

/** The space between two cuts, as a part of their width. */
const GAP = 0.024;
/** Where each cut begins and how high the picture of a phone is, as parts of its width. */
export function stacked(cuts: readonly Cut[]): { tops: number[]; height: number } {
  const tops: number[] = [];
  let height = 0;
  for (const cut of cuts) {
    tops.push(height);
    height += cut.height / cut.width + GAP;
  }
  return { tops, height: height - GAP };
}
/** The place of a mark in the picture of a phone, in percent. */
export function onPhone([x, y]: At, cuts: readonly Cut[]): At {
  const { tops, height } = stacked(cuts);
  const at = cuts.findIndex(({ left, top, width, height: high }) => x >= left && x <= left + width && y >= top && y <= top + high); // prettier-ignore
  const cut = cuts[at];
  if (!cut) throw new Error(`a phone doesn't show the point ${x}, ${y}`);
  return [
    (100 * (x - cut.left)) / cut.width,
    (100 * (tops[at]! + (y - cut.top) / cut.width)) / height,
  ];
}

export const screens: readonly ScreenText[] = [
  {
    id: "world",
    name: "World",
    alt: 'A merchant behind her stall by the sea in Bisawa. The name "Potion of Lesser Restore Health" stands below a bottle on the table, with "Steal" in red. Below are a green, a red and a blue bar, the quickslots with a torch in the second one, and a flame in a circle beside the small map.',
    cuts: [
      { left: 780, top: 150, width: 680, height: 560 },
      { left: 446, top: 868, width: 1320, height: 207 },
    ],
    marks: [
      { name: "Red text", at: [1043, 685], topic: "bounty", begins: "An action is a crime" },
      {
        name: "Stamina",
        at: [518, 952],
        atOnPhone: [512, 950],
        topic: "fighting",
        note: "stamina",
        begins: "You can't attack with",
      },
      { name: "Health", at: [960, 921], topic: "healing", begins: "Your health doesn't" },
      {
        name: "Mana",
        at: [1402, 952],
        atOnPhone: [1437, 940],
        topic: "spells",
        note: "mana",
        begins: "Your Mana",
      },
      {
        name: "Quickslots",
        at: [1337, 1012],
        atOnPhone: [1360, 1038],
        topic: "resting",
        note: "night",
        begins: "To hold a torch",
      },
      {
        name: "Status effect",
        at: [1672, 1021],
        atOnPhone: [1700, 931],
        topic: "effects",
        begins: "Open your inventory",
      },
    ],
  },
  {
    id: "conversation",
    name: "Conversation",
    alt: 'Yugen the Silk, with a face beside his name. Two of the replies begin with a symbol and with "(Speech)" and "(Akaga Reputation)".',
    cuts: [
      { left: 850, top: 290, width: 660, height: 370 },
      { left: 385, top: 652, width: 640, height: 243 },
    ],
    marks: [
      {
        name: "Symbol and brackets",
        at: [408, 765],
        topic: "levels",
        note: "replies",
        begins: "A reply that begins",
        sentences: 2,
      },
      {
        name: "Face beside the name",
        at: [1470, 590],
        topic: "reputation",
        note: "first-impression",
        begins: "In a conversation",
      },
    ],
  },
  {
    id: "inventory",
    name: "Inventory",
    alt: 'A list of items, in which "SK" with a red arrow follows three of the names, and the window of the Shell Katana with its damage and durability.',
    cuts: [
      { left: 95, top: 230, width: 640, height: 290 },
      { left: 690, top: 680, width: 640, height: 310 },
    ],
    marks: [
      {
        name: "SK with an arrow",
        at: [365, 289],
        topic: "levels",
        note: "skills",
        begins: "If your skill is too low for a weapon",
      },
      {
        name: "Damage",
        at: [794, 850],
        topic: "fighting",
        note: "inventory-numbers",
        begins: "The damage and armor that your inventory shows",
        sentences: 2,
      },
      { name: "Durability", at: [994, 797], topic: "durability", begins: "Weapons, armor" },
    ],
  },
];
