import type { Anchor, Box } from "./tipplace.ts";

/** A row that is higher holds a text of its own, and its name stands in one line of it. */
const HIGHEST_ROW = 160;
/** So many letters around a link make it a part of a sentence. In a row, some stand beside a mere name, such as `(2)`. */
const SENTENCE = { alone: 3, inRow: 40 };

const holds = ({ left, top, right, bottom }: Box, { x, y }: { x: number; y: number }) =>
  x >= left - 2 && x <= right + 2 && y >= top - 2 && y <= bottom + 2;

/** Whether the link is only a part of the text around it. The name of a row has its line nearly for itself. */
function isInText(link: HTMLAnchorElement): boolean {
  let block = link.parentElement;
  while (block && getComputedStyle(block).display.startsWith("inline")) block = block.parentElement;
  const least = link.closest("li, dl > div") ? SENTENCE.inRow : SENTENCE.alone;
  return block !== null && block.textContent.length - link.textContent.length > least;
}
/** Whether a press on the middle of a part follows the link, as on a picture with its name. */
function isAllLink({ left, top, right, bottom }: Box, link: HTMLAnchorElement): boolean {
  return document.elementFromPoint((left + right) / 2, (top + bottom) / 2)?.closest("a") === link;
}

/**
 * What a card has to leave in view for a link, by what surrounds it. In a sentence that is the line of the link, and
 * the card hides what the reader has read already. In a list it is the row with its numbers, and at a picture all of it.
 * `mouse` is where the mouse rests on the link. Without one, the keyboard is there.
 */
export function anchorOf(
  link: HTMLAnchorElement,
  mouse: { x: number; y: number } | undefined,
): Anchor {
  const lines = [...link.getClientRects()];
  const pointed = mouse && lines.find((line) => holds(line, mouse));
  const line = pointed ?? lines[0] ?? link.getBoundingClientRect();
  const block = link.closest("tr, li, dl > div");
  if (!link.closest("tr") && isInText(link))
    return { link: line, order: ["above", "below", "right", "left"] };
  if (block) {
    const row = block.getBoundingClientRect();
    const [width, height] = [row.right - row.left, row.bottom - row.top];
    const isAll = isAllLink(row, link);
    if (isAll && width < 2.5 * height && height < innerHeight / 2)
      return { link: row, order: ["above", "below", "right", "left"] };
    // A result of the search is a link as a whole, and only its name is what the reader looks for.
    const name = isAll ? (link.querySelector("strong") ?? link).getBoundingClientRect() : line;
    if (height <= HIGHEST_ROW)
      return { link: name, row, order: ["above", "below", "right", "left"] };
  }
  // A link can reach over a whole part of the page, far beyond its words. The card then stands where the mouse is.
  const spot = mouse && !pointed ? { left: mouse.x - 8, right: mouse.x + 8, top: mouse.y - 8, bottom: mouse.y + 8 } : line; // prettier-ignore
  return { link: spot, order: ["right", "left", "below", "above"] };
}
