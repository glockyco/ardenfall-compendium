import { picture } from "../pictures.ts";

export interface Scene {
  src: string;
  srcset: string;
  /** What the picture shows, for readers who can't see it. It must not tell an outcome. */
  alt: string;
}

/** The large pictures of the guide, by the id of the section. All are captured in the Demo. */
export const scenes: Record<string, Scene> = {
  iago: {
    ...picture("scene-iago"),
    alt: "Iago, an old man with a white beard, kneels in front of his house beside a large yellow coral",
  },
  yogek: {
    ...picture("scene-yogek"),
    alt: "Yogek stands on a small wooden dock in the coral forest, in front of his tent",
  },
  creature: {
    ...picture("scene-pass"),
    alt: "The grassy path from Bisawa to the pass, which the Giant Creature fills from side to side",
  },
  "serene-end": {
    ...picture("scene-island"),
    alt: "The island with the blossom floats high above the coral forest and Bisawa",
  },
  "mysterious-end": {
    ...picture("scene-flower"),
    alt: "The Mysterious Flower: three glowing blue blossoms on the floor of a dark cave",
  },
  "chaotic-end": {
    ...picture("scene-vine"),
    alt: "The Vine of Chaos: purple blossoms on winding green stems in red grass",
  },
  "crushing-end": {
    ...picture("scene-store"),
    alt: "The food store, a cave with a leaning support beam, a shell lantern and barrels",
  },
  "violent-end": {
    ...picture("scene-creature"),
    alt: "The Giant Creature from the side, with its red horn and its open mouth",
  },
};
