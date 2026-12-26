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
  /** Where a band across the page has its middle, in percent from the top, when it isn't that of the picture. */
  focus?: number;
}

/** What a picture shows: a place or someone in it, the figure in front of nothing, or the spot of someone alone. */
export const slots = ["scene", "cutout", "spot"] as const;
export type Slot = (typeof slots)[number];
export type Photos = { [S in Slot]?: Photo };

/** The same few seconds twice, for browsers that differ in what they play. */
export interface Clip {
  webm: string;
  mp4: string;
}

/** Something so long, such as a rod, is only a line when it stands upright. */
export const isLong = ({ width, height }: Photo): boolean =>
  Math.min(width, height) / Math.max(width, height) < 0.3;
/** A picture as a row shows it: the smallest file, and whether the thing has to lie across. */
export interface Thumb {
  src: string;
  isAcross: boolean;
  /** It shows a place, and fills its frame instead of standing before a sun. */
  isScene?: true;
  /** How much of its height is empty sky, which a frame leaves out. */
  sky?: number;
  /** Whom it shows before a round sun of their colour. */
  figure?: "person" | "creature";
}
/** How a row shows something: as it looks in the game, or by the address of the game's symbol when it has no picture. */
export type Look = Thumb | string;
/** A weapon lies across its sun with the blade up, whether slim or broad, so that all of them look alike. */
export const thumbOf = (photo: Photo | undefined, isWeapon: boolean): Thumb | null =>
  photo
    ? {
        src: photo.srcset.split(" ")[0]!,
        isAcross: isLong(photo) || (isWeapon && photo.width / photo.height < 0.75),
      }
    : null;
/** A place in a row. Places without a picture keep their mark. */
export const viewOf = (scene: Photo | undefined): Thumb | undefined =>
  scene && {
    src: scene.srcset.split(" ")[0]!,
    isAcross: false,
    isScene: true,
    ...(scene.sky ? { sky: scene.sky } : {}),
  };
/** Someone in a row. Without a figure cut out of its background, they keep their mark. */
export const figureOf = (kind: "person" | "creature", cutout: Photo | undefined) =>
  cutout && { src: cutout.srcset.split(" ")[0]!, isAcross: false, figure: kind };
export const isView = (look: Look | undefined): boolean =>
  typeof look === "object" && look.isScene === true;
/** Something that fills its frame or its sun. In a row beside a map, the mark takes its corner. */
export const isFilling = (look: Look | undefined): boolean =>
  typeof look === "object" && (look.isScene === true || look.figure !== undefined);
