import type { TalkView } from "./talk.ts";

/**
 * About how high things are in a column of the page on a computer, in pixels. They only have to tell which column is the
 * shorter one, so nothing measures them again when a row gets another line.
 */
const HIGH = { part: 105, row: 60, line: 45, map: 480 } as const;

/** A part with so many rows, and lines of text around them. */
export const partOf = (rows: number, lines = 0) =>
  rows + lines === 0 ? 0 : HIGH.part + rows * HIGH.row + lines * HIGH.line;
export const mapHeight = HIGH.map;

/** What stands open of a dialogue. */
export const dialogueOf = (talks: readonly TalkView[]) =>
  talks.reduce((sum, { first, questions, others, quests, isShort }) => {
    const said = first.reduce((lines, beat) => lines + 1 + (beat.kind === "replies" ? beat.replies.length : 0), 0); // prettier-ignore
    return sum + partOf(0, said + questions.length * (isShort ? 3 : 1) + others.length * 2 + quests.length); // prettier-ignore
  }, 0);

/** The parts that stand beside the map, when each of them in its turn goes where the page is shorter by then. */
export function besideMap<Id extends string>(
  main: number,
  side: number,
  parts: readonly (readonly [id: Id, height: number])[],
): ReadonlySet<Id> {
  const beside = new Set<Id>();
  for (const [id, height] of parts)
    if (side <= main) {
      beside.add(id);
      side += height;
    } else main += height;
  return beside;
}
