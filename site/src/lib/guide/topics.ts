/** What the game itself shows of a rule, drawn as a part of the page. */
export type Sign =
  | {
      kind: "replies";
      /** What the check is about, as the game writes it in brackets, and its symbol: a stat by its id, or a reputation. */
      replies: readonly { of: string; check: string; says: string }[];
    }
  | { kind: "symbol"; symbol: string; alt: string; text: string };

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
  /** Words in these texts that the game writes in red. */
  crime?: string;
  /** What the drawing leaves open. */
  notes: readonly {
    id: string;
    title: string;
    /** Empty for one that only tells of a known bug. It goes away with the bug. */
    text: string;
    sign?: Sign;
  }[];
}
