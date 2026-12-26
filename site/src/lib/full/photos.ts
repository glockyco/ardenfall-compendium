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

/** What a picture shows: a place or someone in it, or the figure in front of nothing. */
export const slots = ["scene", "cutout"] as const;
export type Slot = (typeof slots)[number];
export type Photos = { [S in Slot]?: Photo };

/** Something so long, such as a sword or a stave, is only a line when it stands upright. */
export const isLong = ({ width, height }: Photo): boolean =>
  Math.min(width, height) / Math.max(width, height) < 0.3;
/** A picture as a row shows it: the smallest file, and whether the thing has to lie across. */
export interface Thumb {
  src: string;
  isLong: boolean;
}
/** How a row shows an item: as it looks in the game, or by the address of the game's symbol when it has no picture. */
export type Look = Thumb | string;
export const thumbOf = (photo: Photo | undefined): Thumb | null =>
  photo ? { src: photo.srcset.split(" ")[0]!, isLong: isLong(photo) } : null;
