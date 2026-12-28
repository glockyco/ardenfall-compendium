/**
 * Spreads things over as few lines as possible, so that no line has more than one less than another. 13 with room for
 * 12 make 7 and 6, not 12 and a single one. `shorter` holds the first thing of each line that has one less.
 */
export function linesOf(count: number, most: number): { across: number; shorter: Set<number> } {
  const lines = Math.ceil(count / most);
  const across = Math.ceil(count / lines);
  const full = count - lines * (across - 1);
  return {
    across,
    shorter: new Set(
      Array.from({ length: lines - full }, (_, at) => full * across + at * (across - 1)),
    ),
  };
}
