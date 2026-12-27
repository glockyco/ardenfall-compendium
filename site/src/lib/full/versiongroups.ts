import type { Measure } from "./effects.ts";
import type { VersionSources } from "./itemsources.ts";
import type { Piece } from "./links.ts";

/** One version as a page shows it, with the numbers of the reader's character. */
export interface VersionView {
  id: string;
  name: string;
  /** `Lesser`, where the page says the rest of the name already. */
  short: string;
  /** What sets it apart in words. */
  texts: readonly { when: string | null; text: string | readonly Piece[] }[];
  /** What sets it apart in numbers, in columns that all versions share. */
  numbers: readonly (Measure & { isLack?: boolean })[];
  /** Where to get it in a few words. */
  way: readonly Piece[];
  sources: VersionSources;
  /** Why no source is known. */
  withoutSource?: string | null;
  /** The page of the thing itself, when this one is about something else. */
  page?: string;
}
export interface VersionGroup {
  id: string;
  title?: string;
  note?: string;
  list: readonly VersionView[];
}
