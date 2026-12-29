/** A box in the window, in pixels. */
export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}
type Side = "right" | "left" | "below" | "above";
/** What a card stands at, and the sides in the order in which they hide the least. */
export interface Anchor {
  /** What it never covers: the words of the link, or a picture with its name. */
  link: Box;
  /** The line of a list or a table around the link, whose numbers stay in view too. */
  row?: Box | undefined;
  order: readonly Side[];
}

/** Between the link and the card. The mouse crosses it before the card goes. */
const GAP = 8;
/** Between the card and the edge of the window. */
const EDGE = 8;

/**
 * Where a card stands: at the first side with room for all of it, or else at the one that hides least. It never covers
 * its link. At a row it stands above or below the whole row and beside the name, so that the way to the names above
 * and below stays free. `free` is the window without the header. A high card may cover the header rather than the
 * numbers of a row, and `whole` is the window for that.
 */
export function placeCard(
  anchor: Anchor,
  size: { width: number; height: number },
  free: Box,
  whole = free,
): { left: number; top: number; side: Side } {
  const [{ link, row, order }, { width, height }] = [anchor, size];
  const line = row ?? { top: link.top - GAP, bottom: link.bottom + GAP };
  const most = free.right - EDGE - width;
  const room: Record<Side, number> = {
    right: most - (link.right + GAP),
    left: link.left - GAP - width - (free.left + EDGE),
    below: free.bottom - EDGE - line.bottom - height,
    above: line.top - (free.top + EDGE) - height,
  };
  if (row && whole.top < free.top && room.below < 0 && room.above < 0) return placeCard(anchor, size, whole); // prettier-ignore
  const side = order.find((each) => room[each] >= 0) ?? order.toSorted((a, b) => room[b] - room[a])[0]!; // prettier-ignore
  const within = (value: number, from: number, to: number) => Math.max(from, Math.min(value, to));
  if (side === "right" || side === "left")
    return {
      side,
      left: side === "right" ? link.right + GAP : link.left - GAP - width,
      top: within(link.top, free.top + EDGE, free.bottom - EDGE - height),
    };
  const beside =
    room.right >= 0 ? link.right + GAP : room.left >= 0 ? link.left - GAP - width : link.left;
  return {
    side,
    left: within(row ? beside : link.left, free.left + EDGE, most),
    top: side === "below" ? line.bottom : line.top - height,
  };
}
