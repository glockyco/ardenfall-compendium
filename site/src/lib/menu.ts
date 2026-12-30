import type { Photo } from "./full/photos.ts";

/** What stands for a page in the menu. */
export interface MenuArt {
  /** The landscape that fills the tile. */
  scene?: Photo;
  /** Only the middle of the scene, because its edges fade out, as those of the map do. */
  isClose?: true;
  /** Who or what stands before it. */
  cutout?: Photo;
  /** The colour of the sun behind them. */
  sun?: "person" | "creature" | "thing";
  /** People stand on the lower edge. Everything else floats before its sun. */
  isStanding?: true;
  /** The game's own symbol, for a kind of item without a picture. */
  symbol?: string;
  /** Three icons of achievements. */
  medals?: string[];
  /** The colour behind a cutout without a scene and a sun. */
  tone?: string;
}
export interface MenuEntry {
  name: string;
  href: string;
  art: MenuArt;
}
export interface MenuParts {
  /** They stand in the bar itself. */
  first: MenuEntry[];
  /** The regions, from the start of the game outward. They stand beside the pages of the world. */
  regions: { name: string; href: string; scene?: Photo }[];
  groups: { id: "world" | "items" | "character"; name: string; entries: MenuEntry[] }[];
}
