/** A box in the window, in pixels. */
export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}
type Side = "right" | "left" | "below" | "above";

/** Between the link and the card. The mouse crosses it before the card goes. */
const GAP = 8;
/** Between the card and the edge of the window. */
const EDGE = 8;

/**
 * Where a card stands: at the first side with room for all of it, or else at the one that hides least. It never covers
 * its link. `free` is the window without the header.
 */
export function placeCard(
  link: Box,
  size: { width: number; height: number },
  free: Box,
  order: readonly Side[],
): { left: number; top: number; side: Side } {
  const { width, height } = size;
  const room: Record<Side, number> = {
    right: free.right - EDGE - (link.right + GAP) - width,
    left: link.left - GAP - (free.left + EDGE) - width,
    below: free.bottom - EDGE - (link.bottom + GAP) - height,
    above: link.top - GAP - (free.top + EDGE) - height,
  };
  const side = order.find((each) => room[each] >= 0) ?? order.toSorted((a, b) => room[b] - room[a])[0]!; // prettier-ignore
  const within = (value: number, from: number, to: number) => Math.max(from, Math.min(value, to));
  const isBeside = side === "right" || side === "left";
  return {
    side,
    left: isBeside
      ? side === "right"
        ? link.right + GAP
        : link.left - GAP - width
      : within(link.left, free.left + EDGE, free.right - EDGE - width),
    top: isBeside
      ? within(link.top, free.top + EDGE, free.bottom - EDGE - height)
      : side === "below"
        ? link.bottom + GAP
        : link.top - GAP - height,
  };
}
