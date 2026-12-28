import { expect, test } from "bun:test";
import { placeCard } from "../src/lib/full/tipplace.ts";

const free = { left: 0, top: 64, right: 1000, bottom: 700 };
const size = { width: 300, height: 200 };
const linkAt = (left: number, top: number, width = 100) => ({ left, top, right: left + width, bottom: top + 20 }); // prettier-ignore
const beside = ["right", "left", "below", "above"] as const;
const inText = ["above", "below", "right", "left"] as const;

test("a card stands on its first side, and on the next one at an edge of the window", () => {
  expect(placeCard(linkAt(100, 300), size, free, beside).side).toBe("right");
  expect(placeCard(linkAt(850, 300), size, free, beside).side).toBe("left");
  expect(placeCard(linkAt(100, 600), size, free, inText).side).toBe("above");
  expect(placeCard(linkAt(100, 200), size, free, inText).side).toBe("below");
});

test("a card stays in the window below the header and never lies over its link", () => {
  for (const order of [beside, inText])
    for (let left = 0; left <= 900; left += 50)
      for (let top = 64; top <= 680; top += 28) {
        const link = linkAt(left, top);
        const card = placeCard(link, size, free, order);
        const [right, bottom] = [card.left + size.width, card.top + size.height];
        expect(card.left >= 0 && right <= free.right && card.top >= free.top && bottom <= free.bottom).toBe(true); // prettier-ignore
        expect(right <= link.left || card.left >= link.right || bottom <= link.top || card.top >= link.bottom).toBe(true); // prettier-ignore
      }
});
