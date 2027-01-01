/** The name of the page about the rules. */
export const title = "Game Mechanics";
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
    /** Empty for one that only tells of a known bug. It goes away with the bug. */
    text: string;
  }[];
}
