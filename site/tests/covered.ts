import type { Page } from "@playwright/test";

/**
 * Lists the texts in the window that something is painted over, such as a brush edge, the footer or a picture. It runs
 * in the page. It asks for the middle of a line, because at its ends the next part can begin on the same pixel. What
 * paints nothing, such as the link that makes a whole card answer, covers nothing.
 */
function coveredTexts(): string[] {
  const style = document.createElement("style");
  // Decoration lets clicks through. For this check it has to answer like everything else.
  style.textContent = "*, *::before, *::after { pointer-events: auto !important }";
  document.head.append(style);
  const paints = (part: Element) => {
    if (part.matches("img, video, canvas, svg, svg *")) return true;
    return [null, "::before", "::after"].some((pseudo) => {
      const { backgroundColor, backgroundImage, content } = getComputedStyle(part, pseudo);
      if (pseudo && content === "none") return false;
      return backgroundImage !== "none" || !/^(?:transparent|rgba\(.*, 0\)|.* \/ 0\))$/.test(backgroundColor); // prettier-ignore
    });
  };
  const clipped = (part: Element, x: number, y: number) => {
    for (let box = part.parentElement; box && box !== document.body; box = box.parentElement) {
      if (getComputedStyle(box).overflow === "visible") continue;
      const { left, right, top, bottom } = box.getBoundingClientRect();
      if (x < left || x > right || y < top || y > bottom) return true;
    }
    return false;
  };
  const hidden = (part: Element | null): boolean =>
    part !== null &&
    (getComputedStyle(part).clipPath === "inset(50%)" || hidden(part.parentElement));
  /** The part that stays in the window while the page scrolls, such as the header or the heads of a table. */
  const staying = (part: Element | null): Element | null =>
    !part || /sticky|fixed/.test(getComputedStyle(part).position)
      ? part
      : staying(part.parentElement);
  const found = new Set<string>();
  const texts = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let node = texts.nextNode(); node; node = texts.nextNode()) {
    const owner = node.parentElement;
    if (!owner || !node.textContent?.trim() || owner.closest("script, style, noscript")) continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    // Most texts of a long page are out of the window, and the questions below cost much more than this one.
    const lines = [...range.getClientRects()].filter(({ top, height }) => top + height / 2 >= 0 && top + height / 2 < innerHeight); // prettier-ignore
    if (lines.length === 0) continue;
    if (!owner.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    // Text for screen readers is cut to a single pixel or clipped away.
    if (owner.closest(".skip") || owner.getBoundingClientRect().width < 2 || hidden(owner))
      continue;
    for (const line of lines)
      for (const across of [0.15, 0.5, 0.85]) {
        const [x, y] = [line.left + line.width * across, line.top + line.height / 2];
        if (x < 0 || x >= innerWidth || clipped(owner, x, y)) continue;
        const parts = document.elementsFromPoint(x, y);
        const above = parts.slice(0, Math.max(0, parts.indexOf(owner)));
        const over: Element | undefined = above.find((part) => !owner.contains(part) && !part.contains(owner) && part.checkVisibility({ opacityProperty: true }) && paints(part)); // prettier-ignore
        // A text that scrolls below what stays comes out again on the other side.
        if (!over || staying(over)?.contains(owner) === false) continue;
        found.add(`"${node.textContent.trim().slice(0, 50)}" lies under ${over.tagName.toLowerCase()}.${over.classList[0] ?? ""}`); // prettier-ignore
      }
  }
  style.remove();
  return [...found];
}

/** Scrolls through the page from top to end and collects what is covered on the way. It ends at the top again. */
export async function coveredAlong(page: Page): Promise<string[]> {
  const found = new Set<string>();
  const { height, total } = await page.evaluate(() => ({
    height: innerHeight,
    total: document.documentElement.scrollHeight,
  }));
  for (let top = 0; ; top += Math.round(height * 0.75)) {
    await page.evaluate((y) => {
      scrollTo({ top: y, behavior: "instant" });
      return new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    }, top);
    if ((await page.evaluate(coveredTexts)).length > 0) {
      // A name on the map may still be on its way out, so only what stays covered counts.
      let stays = new Set(await page.evaluate(coveredTexts));
      for (const start = Date.now(); stays.size > 0 && Date.now() - start < 5000;)
        stays = stays.intersection(new Set(await page.evaluate(coveredTexts)));
      for (const text of stays) found.add(text);
    }
    if (top >= total - height) break;
  }
  await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
  return [...found];
}

/** The marks in the lists of a page that touch the text beside them. It runs in the page. */
export function marksOnTexts(): string[] {
  /** What of a picture is to be seen. The face of someone is cut to its round. */
  const shownOf = (mark: Element, row: Element) => {
    let { left, right, top, bottom } = mark.getBoundingClientRect();
    // A picture that lies across fills its middle, and the corners of its turned box are empty.
    const turn = (parseFloat(getComputedStyle(mark).rotate) * Math.PI) / 180;
    if (turn && mark instanceof HTMLElement) {
      const [x, y, half] = [(left + right) / 2, (top + bottom) / 2, mark.offsetHeight / 2];
      const [wide, high] = [half * Math.abs(Math.sin(turn)), half * Math.abs(Math.cos(turn))];
      [left, right, top, bottom] = [x - wide, x + wide, y - high, y + high];
    }
    for (let box = mark.parentElement; box && box !== row; box = box.parentElement) {
      if (getComputedStyle(box).overflow === "visible") continue;
      const edge = box.getBoundingClientRect();
      [left, right] = [Math.max(left, edge.left), Math.min(right, edge.right)];
      [top, bottom] = [Math.max(top, edge.top), Math.min(bottom, edge.bottom)];
    }
    return { left, right, top, bottom };
  };
  /** What fills its card, a photo or the painted art of the menu, is the ground of the name and no mark beside it. */
  const isGround = (mark: Element, row: Element) => {
    if (mark.closest(".art")) return true;
    const [own, whole] = [shownOf(mark, row), row.getBoundingClientRect()];
    return own.right - own.left > whole.width * 0.9 && own.bottom - own.top > whole.height * 0.9;
  };
  /** The closest part around a text that paints a ground for it within the row. */
  const groundOf = (part: Element, row: Element): Element | undefined => {
    for (let box: Element | null = part; box && box !== row; box = box.parentElement)
      if (getComputedStyle(box).backgroundColor !== "rgba(0, 0, 0, 0)") return box;
    return undefined;
  };
  return [...document.querySelectorAll("main li")].flatMap((row) => {
    if (!row.checkVisibility()) return [];
    const marks = [...row.querySelectorAll("svg, img")].filter(
      (mark) => mark.closest("li") === row && mark.checkVisibility() && !isGround(mark, row),
    );
    const texts = document.createTreeWalker(row, NodeFilter.SHOW_TEXT);
    const found: string[] = [];
    for (let node = texts.nextNode(); node; node = texts.nextNode()) {
      const text = node.textContent!.trim();
      if (!text || node.parentElement!.closest("li") !== row) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      const ground = groundOf(node.parentElement!, row);
      for (const line of range.getClientRects())
        for (const mark of marks) {
          // A button on a picture has a ground of its own.
          if (ground && !ground.contains(mark)) continue;
          const box = shownOf(mark, row);
          const across = Math.min(box.right, line.right) - Math.max(box.left, line.left);
          const down = Math.min(box.bottom, line.bottom) - Math.max(box.top, line.top);
          if (across > 1 && down > 1) found.push(`a mark lies on "${text.slice(0, 40)}"`);
        }
    }
    return found;
  });
}

/**
 * The links and buttons on which a click where their text stands does nothing or presses something else. It runs in the
 * browser. Each is brought to the middle of the window, where no bar covers it.
 */
export function deadOnes(): string[] {
  const dead: string[] = [];
  const top = scrollY;
  for (const one of document.querySelectorAll<HTMLElement>("main :is(a[href], button)")) {
    if (!one.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) continue;
    one.scrollIntoView({ block: "center", inline: "center", behavior: "instant" });
    const text = document.createRange();
    text.selectNodeContents(one);
    const box = [...text.getClientRects()].find(({ width, height }) => width > 1 && height > 1);
    if (!box) continue;
    const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
    if (hit && hit !== one && !one.contains(hit)) dead.push(`${one.textContent?.trim()} (${one.getAttribute("href") ?? "button"}) under ${hit.tagName}.${hit.className}`); // prettier-ignore
  }
  scrollTo({ top, behavior: "instant" });
  return dead;
}

/** The lists whose first row stands closer to the heading or text above them than the rows stand to each other. Runs in the page. */
export function crampedLists(): string[] {
  const cramped: string[] = [];
  for (const list of document.querySelectorAll("ul")) {
    const rows = [...list.children].filter(
      (row) => row.querySelector(":scope > .text > .head") && row.getClientRects().length > 0,
    );
    if (rows.length < 2) continue;
    /** The upper and lower edge of what a row holds, without its padding. */
    const inner = (row: Element) => {
      const { left, top, bottom } = row.getBoundingClientRect();
      const { paddingTop, paddingBottom } = getComputedStyle(row);
      return {
        left,
        top: top + parseFloat(paddingTop),
        bottom: bottom - parseFloat(paddingBottom),
      };
    };
    const [first, ...others] = rows.map(inner);
    const next = others.find(({ left, top }) => left === first!.left && top > first!.top);
    // What isn't drawn, such as the short line of a version that stands open, has no edge to measure from.
    let above: Element | null = list;
    do above = above.previousElementSibling ?? above.parentElement;
    while (above && (above.contains(list) || above.getClientRects().length === 0));
    const heading = above?.matches("h2, h3, h4, p") ? above : above?.querySelector(":scope > :is(h2, h3, h4)"); // prettier-ignore
    if (!next || !above || !heading) continue;
    const below = first!.top - above.getBoundingClientRect().bottom;
    const between = next.top - first!.bottom;
    if (below < between)
      cramped.push(`${heading.textContent}: ${below} px below, ${between} px between`);
  }
  return cramped;
}
