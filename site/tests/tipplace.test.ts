import { expect, test } from "bun:test";
import { type Anchor, type Box, placeCard } from "../src/lib/full/tipplace.ts";

const free = { left: 0, top: 64, right: 1000, bottom: 700 };
const size = { width: 300, height: 200 };
const linkAt = (left: number, top: number, width = 100): Box => ({ left, top, right: left + width, bottom: top + 20 }); // prettier-ignore
const beside = (link: Box): Anchor => ({ link, order: ["right", "left", "below", "above"] });
const inText = (link: Box): Anchor => ({ link, order: ["above", "below", "right", "left"] });
/** The name of a row that is as wide as the page and a little higher than the name. */
const inRow = (link: Box): Anchor => ({
  ...inText(link),
  row: { left: 20, right: 980, top: link.top - 10, bottom: link.bottom + 10 },
});
const isApart = (a: Box, b: Box) => a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom; // prettier-ignore
const cardAt = (anchor: Anchor): Box => {
  const { left, top } = placeCard(anchor, size, free);
  return { left, top, right: left + size.width, bottom: top + size.height };
};

test("a card stands on its first side, and on the next one at an edge of the window", () => {
  expect(placeCard(beside(linkAt(100, 300)), size, free).side).toBe("right");
  expect(placeCard(beside(linkAt(850, 300)), size, free).side).toBe("left");
  expect(placeCard(inText(linkAt(100, 600)), size, free).side).toBe("above");
  expect(placeCard(inText(linkAt(100, 200)), size, free).side).toBe("below");
});

test("a card leaves the whole row of its link in view, and the names above and below it", () => {
  for (let top = 90; top <= 660; top += 30)
    for (const left of [20, 300, 600, 880]) {
      const link = linkAt(left, top);
      const card = cardAt(inRow(link));
      expect(isApart(card, inRow(link).row!)).toBe(true);
      expect(card.right <= link.left || card.left >= link.right).toBe(true);
    }
});

test("a high card covers the header before it covers the numbers of a row", () => {
  const link = linkAt(100, 360);
  const high = { width: 300, height: 315 };
  const { top, side } = placeCard(inRow(link), high, free, { ...free, top: 0 });
  expect(side).toBe("above");
  expect(top).toBeGreaterThanOrEqual(0);
  expect(top + high.height).toBeLessThanOrEqual(inRow(link).row!.top);
});

test("a card stays in the window below the header and never lies over its link", () => {
  for (const anchor of [beside, inText, inRow])
    for (let left = 20; left <= 880; left += 50)
      for (let top = 74; top <= 670; top += 28) {
        const link = linkAt(left, top);
        const card = cardAt(anchor(link));
        expect(card.left >= 0 && card.right <= free.right && card.top >= free.top && card.bottom <= free.bottom).toBe(true); // prettier-ignore
        expect(isApart(card, link)).toBe(true);
      }
});
