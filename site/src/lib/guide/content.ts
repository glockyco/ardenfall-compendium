// The endings of "Between a rock and a hard place" and the places of the quest, as home shows them. The text about
// the quest is `pipeline/guides/between-a-rock-and-a-hard-place.md`, whose anchors the ids are.
import type { Pin, Tone } from "../map/pins.ts";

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

/** The colour of a place on home. */
export function toneOf(id: string): Tone {
  const pin = pins.find((candidate) => candidate.id === id);
  if (!pin) throw new Error(`the quest has no pin "${id}"`);
  return pin.tone;
}

export interface Ending {
  id: string;
  /** The place to go for it. */
  pin: string;
  /** Steam's name for the achievement. Players know the ending by it. */
  achievement: string;
  /** What to do, short enough for a tile. */
  action: string;
}

export const endings: Ending[] = [
  { id: "serene-end", pin: "blossom", achievement: "A Serene End", action: "Mix in the Blossom of Serenity" }, // prettier-ignore
  { id: "mysterious-end", pin: "flower", achievement: "A Mysterious End", action: "Mix in the Mysterious Flower" }, // prettier-ignore
  { id: "chaotic-end", pin: "vine", achievement: "A Chaotic End", action: "Mix in the Vine of Chaos" }, // prettier-ignore
  { id: "crushing-end", pin: "trapdoor", achievement: "A Crushing End", action: "Break the beam in the food store" }, // prettier-ignore
  { id: "violent-end", pin: "creature", achievement: "A Violent End", action: "Attack the creature" }, // prettier-ignore
];
