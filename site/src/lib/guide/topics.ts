/** The name of the page about the rules. */
export const title = "Game Mechanics";
/** A capture beside a note, by its name in `src/lib/assets`. */
export interface NotePicture {
  name: string;
  alt: string;
  caption: string;
}
/** One topic of the page "Game Mechanics". The ids are parts of addresses. */
export interface TopicText<Id extends string = string> {
  id: Id;
  title: string;
  /** What it is called below its symbol, where all names take one line. */
  short?: string;
  /** What a player should do or know first. */
  advice: string;
  /** What else helps to read the drawing. */
  lead: string;
  /** What the drawing leaves open. */
  notes: readonly {
    id: string;
    title: string;
    text: string;
    pictures?: readonly NotePicture[];
  }[];
}
