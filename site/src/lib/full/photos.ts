/** A picture that was taken in the game, in several widths. */
export interface Photo {
  src: string;
  srcset: string;
  width: number;
  height: number;
  /** How much brighter a dark figure has to be to stand out from the dark page. */
  lift?: number;
  /** How dense the veil over a creature's home has to be, so that the words on both sides stay readable. */
  veil?: number;
  /** How much of the height is nothing but white sky, from the top. A small tile leaves it out. */
  sky?: number;
}

/** What a picture shows: a place, the face of someone or the whole figure in front of nothing. */
export const slots = ["scene", "portrait", "cutout"] as const;
export type Slot = (typeof slots)[number];
export type Photos = { [S in Slot]?: Photo };
