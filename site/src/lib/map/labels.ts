export type Side = "left" | "right" | "above" | "below";

export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** Whether two boxes come closer than `apart`. */
export const meet = (a: Box, b: Box, apart: number) =>
  a.right + apart > b.left &&
  a.left - apart < b.right &&
  a.bottom + apart > b.top &&
  a.top - apart < b.bottom;

/**
 * How visible a mark is near the edge of the pane, from 0 to 1. It fades over its last 20 pixels, so that
 * the edge never cuts through it.
 */
export function visibilityAt(
  { x, y }: { x: number; y: number },
  radius: number,
  { width, height }: { width: number; height: number },
) {
  const room = Math.min(x, y, width - x, height - y) - radius;
  return Math.max(0, Math.min(1, room / 20));
}

interface Label {
  id: string;
  /** The middle of the mark. */
  x: number;
  y: number;
  /** The size of the name. */
  width: number;
  height: number;
  /** The sides to try, the best first. */
  sides: Side[];
}

/** The room between a mark and its name. */
const gap = 4;
/** Names and marks keep this distance from each other. */
const clear = 3;

function boxAt({ x, y, width, height }: Label, side: Side, radius: number): Box {
  const reach = radius + gap;
  const left = {
    right: x + reach,
    left: x - reach - width,
    above: x - width / 2,
    below: x - width / 2,
  }[side];
  const top = {
    right: y - height / 2,
    left: y - height / 2,
    above: y - reach - height,
    below: y + reach,
  }[side];
  return { left, top, right: left + width, bottom: top + height };
}

/**
 * Finds a free side for each name, in the order given. A name that fits nowhere gets none, because
 * a missing name is better than two that cover each other. The mark still has its number.
 */
export function placeLabels(labels: Label[], radius: number, taken: Box[], within: Box) {
  const marks = labels.map(({ x, y }) => ({
    left: x - radius,
    top: y - radius,
    right: x + radius,
    bottom: y + radius,
  }));
  const busy = [...taken, ...marks];
  const sides = new Map<string, Side>();
  for (const label of labels) {
    for (const side of label.sides) {
      const box = boxAt(label, side, radius);
      const inside =
        box.left >= within.left &&
        box.right <= within.right &&
        box.top >= within.top &&
        box.bottom <= within.bottom;
      const free = !busy.some((other) => meet(box, other, clear));
      if (!inside || !free) continue;
      busy.push(box);
      sides.set(label.id, side);
      break;
    }
  }
  return sides;
}

/**
 * The middle of a name above its mark, moved so that the edge of the pane and its buttons don't cut it. Where there is no
 * room above, or where it would cover something `busy` there and not below, it stands below. `away` is the way from the
 * middle of the mark to that of the name.
 */
export function placeAbove(
  mark: { x: number; y: number },
  { width, height }: { width: number; height: number },
  away: number,
  within: Box,
  buttons: Box,
  busy: readonly Box[],
): { x: number; y: number } {
  const at = (y: number) => {
    const right = y - height / 2 < buttons.bottom ? Math.min(within.right, buttons.left) : within.right; // prettier-ignore
    return { x: Math.max(within.left + width / 2, Math.min(mark.x, right - width / 2)), y };
  };
  const covers = ({ x, y }: { x: number; y: number }) => {
    const box = { left: x - width / 2, right: x + width / 2, top: y - height / 2, bottom: y + height / 2 }; // prettier-ignore
    return busy.some((other) => meet(box, other, 0));
  };
  const [above, below] = [at(mark.y - away), at(mark.y + away)];
  if (above.y - height / 2 < within.top) return below;
  const isFreeBelow = below.y + height / 2 <= within.bottom && !covers(below);
  return covers(above) && isFreeBelow ? below : above;
}

/**
 * Finds room for a name that belongs to a wide area rather than to one mark: as close to the spot as nothing
 * is covered, and at most `reach` pixels away. Returns how far its middle moves, and nothing when there is no
 * room.
 */
export function placeNear(
  { x, y, width, height }: Pick<Label, "x" | "y" | "width" | "height">,
  reach: { x: number; y: number },
  busy: readonly Box[],
  within: Box,
  /** Where the name was before, so that it stays there while it can. */
  before?: [number, number],
): [number, number] | undefined {
  const step = 8;
  const moves: [number, number][] = [];
  for (let right = -reach.x; right <= reach.x; right += step)
    for (let down = -reach.y; down <= reach.y; down += step) moves.push([right, down]);
  // What counts is the gap between the spot and the edge of the name, and then the way of its middle.
  const away = ([right, down]: [number, number]) =>
    Math.hypot(Math.max(0, Math.abs(right) - width / 2), Math.max(0, Math.abs(down) - height / 2)) +
    Math.hypot(right, down) / 8;
  moves.sort((a, b) => away(a) - away(b));
  if (before) moves.unshift(before);
  return moves.find(([right, down]) => {
    const box = {
      left: x + right - width / 2,
      right: x + right + width / 2,
      top: y + down - height / 2,
      bottom: y + down + height / 2,
    };
    return (
      box.left >= within.left &&
      box.right <= within.right &&
      box.top >= within.top &&
      box.bottom <= within.bottom &&
      !busy.some((other) => meet(box, other, clear))
    );
  });
}
