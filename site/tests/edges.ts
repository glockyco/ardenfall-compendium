import type { Page } from "@playwright/test";

/**
 * The parts of a page that stand beside the lines of its frame in `Page.svelte`, and headings of parts in several sizes.
 * Such a page looks thrown together. Home, the map and the page for a missing one have no frame.
 */
export const strayOf = (page: Page) =>
  page.evaluate(() => {
    const frame = document.querySelector<HTMLElement>("main .page");
    if (!frame) return [];
    const style = getComputedStyle(frame);
    const columns = style.gridTemplateColumns.split(" ").map(parseFloat);
    const gap = parseFloat(style.columnGap);
    const left = frame.getBoundingClientRect().left + parseFloat(style.paddingLeft);
    /** The first pixel of a column, counted from one. */
    const start = (column: number) =>
      columns.slice(0, column - 1).reduce((sum, width) => sum + width + gap, left);
    const end = (column: number) => start(column) + columns[column - 1]!;
    const isWide = columns.length === 12;
    const lines = isWide
      ? { starts: [start(1), start(8)], ends: [end(7), end(12)], text: start(5) }
      : { starts: [left], ends: [end(1)], text: null };
    const isOn = (at: number, all: readonly number[]) =>
      all.some((line) => Math.abs(line - at) <= 1);
    const seen = (element: Element) => element.checkVisibility();
    // What lies in a row, a card, a table, a map or a pair has its place from them. A row of buttons scrolls sideways.
    const isInner = (element: Element) =>
      element.parentElement!.closest("li, table, figure, dl, nav, [role=group]");
    const parts = [...frame.querySelectorAll("h2, h3, table, ul, ol, dl, details, .map")];
    const stray = parts
      .filter((part) => seen(part) && !isInner(part))
      .flatMap((part) => {
        const { right: to } = part.getBoundingClientRect();
        // A heading that stays in view starts with the picture of its topic, and that of a region on its own ground.
        const first =
          (part.tagName === "H2" && (part.closest(".heading")?.firstElementChild ?? part.closest("header"))) || part; // prettier-ignore
        const { left: from } = first.getBoundingClientRect();
        // Cards take two columns each, and short groups of them share a line.
        const isCard = isWide && part.closest(".groups") !== null;
        const starts = isCard ? [1, 3, 5, 7, 9, 11].map(start) : lines.starts;
        const ends = isCard ? [2, 4, 6, 8, 10, 12].map(end) : lines.ends;
        const name = `${part.tagName.toLowerCase()} "${part.textContent!.trim().slice(0, 30)}"`;
        return [
          ...(isOn(from, starts) ? [] : [`${name} starts at ${Math.round(from)}`]),
          ...(isOn(to, ends) || /^H/.test(part.tagName) ? [] : [`${name} ends at ${Math.round(to)}`]), // prettier-ignore
        ];
      });
    // Beside a figure, the name and the facts start on the same line of every page.
    const banner = document.querySelector("main header .row:has(.figure) > .title h1");
    const facts = document.querySelector("main header .row:has(.figure) > .text dl");
    if (lines.text !== null)
      for (const part of [banner, facts])
        if (part && !isOn(part.getBoundingClientRect().left, [lines.text]))
          stray.push(`${part.tagName} beside the figure starts at ${Math.round(part.getBoundingClientRect().left)}`); // prettier-ignore
    const headings = [...frame.querySelectorAll("h2")].filter(seen);
    const sizes = new Set(headings.map((part) => getComputedStyle(part).fontSize));
    if (sizes.size > 1) stray.push(`headings of parts have the sizes ${[...sizes].join(" and ")}`);
    return stray;
  });
