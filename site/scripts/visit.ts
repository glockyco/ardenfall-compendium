// Opens every page of finished sites, without scripts and with them, and says what a sample of each kind can't show: a
// script that throws, a file that is missing and a page that is wider than the window. Each of them comes from what
// a single page holds. A word that breaks in the middle shows a text without room, although the page itself is no wider
// than the window. The same goes for a text that something around it cuts off. It also weighs what a phone loads for home.
//
//   bun run --cwd site visit <built site ...>
import { statSync } from "node:fs";
import { readdir } from "node:fs/promises";
import { join, resolve } from "node:path";
import { chromium, type Page } from "@playwright/test";
import { chromiumArgs, WIDER } from "../playwright.config.ts";
import { isCard } from "../src/lib/guess.ts";
import { addressOf } from "./files.ts";
import { weightFault } from "./weight.ts";

/** Two phones, and the narrowest window in which the columns stand beside each other. */
const WIDTHS = [1024, 390, 320];
/** Pages open at once. Other work on the computer may need its processor, as for the workers of the tests. */
const TABS = Number(process.env.SITE_TEST_WORKERS ?? 4);
const MISSING = "404.html";
/** How long a cut-off text may take to go, in milliseconds. Only a real fault takes that long. */
const REDRAWN = 10_000;

/** Each fault with the page on which it is. */
export async function faultsOf(folder: string): Promise<string[]> {
  const files = await readdir(folder, { recursive: true });
  // The cards for a round of the game are not pages to read, and `guess.e2e.ts` opens one.
  const pages = files.filter((file) => file.endsWith(".html") && !isCard(addressOf(`/${file}`))).toSorted(); // prettier-ignore
  if (pages.length === 0) throw new Error(`${folder} holds no pages`);
  const fileAt = (path: string) =>
    [path, `${path}.html`, join(path, "index.html")]
      .map((each) => join(folder, each))
      .find((each) => statSync(each, { throwIfNoEntry: false })?.isFile());
  const server = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    fetch: (request) => {
      const file = fileAt(decodeURIComponent(new URL(request.url).pathname));
      return file ? new Response(Bun.file(file)) : new Response(null, { status: 404 });
    },
  });
  const found = new Set<string>();
  const browser = await chromium.launch({ args: chromiumArgs });
  try {
    const heavy = await weightFault(browser, server.url.href, fileAt);
    if (heavy) found.add(`index.html ${heavy}`);
    // Without scripts the versions and ways of a page all stand open, so this sees more than a reader does.
    for (const javaScriptEnabled of [false, true]) {
      const context = await browser.newContext({ javaScriptEnabled });
      const left = pages.values();
      await Promise.all(
        Array.from({ length: TABS }, async () => {
          for (const file of left) {
            // A tab keeps the memory of every map that it has shown, so each page gets its own.
            const page = await context.newPage();
            const add = (fault: string) => void found.add(`${file} ${fault}`);
            page.on("pageerror", ({ message }) => add(`throws: ${message.split("\n")[0]}`));
            page.on("response", (answer) => {
              if (answer.status() >= 400) add(`misses ${new URL(answer.url()).pathname}`);
            });
            await page.setViewportSize({ width: 390, height: 800 });
            await page.goto(new URL(file === MISSING ? file : file.replace(/(?:^|\/)?(?:index)?\.html$/, ""), server.url).href); // prettier-ignore
            // The search opens by its key only when the scripts of the page have run to their end.
            if (javaScriptEnabled && !(await opensSearch(page))) add("doesn't open the search");
            for (const fault of await widthsOf(page)) add(fault);
            await page.close();
          }
        }),
      );
      await context.close();
    }
  } finally {
    await browser.close();
    await server.stop(true);
  }
  return [...found].toSorted();
}

/** One press is enough, because the page keeps the keys that come before its scripts run. */
async function opensSearch(page: Page): Promise<boolean> {
  await page.keyboard.press("/");
  const isOpen = await page
    .locator("input:focus")
    .waitFor()
    .then(
      () => true,
      () => false,
    );
  await page.keyboard.press("Escape");
  return isOpen;
}

async function widthsOf(page: Page): Promise<string[]> {
  await page.evaluate(unfold);
  const found: string[] = [];
  const measure = async (how: string) => {
    const wide = await page.evaluate(widest);
    if (wide) found.push(`is wider than the window at ${how}: ${wide}`);
    const cut = await staysCut(page);
    if (cut.length > 0) found.push(`cuts off texts at ${how}: ${cut.join(", ")}`);
  };
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 800 });
    await measure(`${width} px`);
    const words = await page.evaluate(broken);
    if (words.length > 0) found.push(`breaks words at ${width} px: ${words.join(", ")}`);
  }
  await page.evaluate(widen, WIDER);
  await measure(`${WIDTHS.at(-1)} px with wider text`);
  return found;
}

/**
 * The texts that stay cut off. A map draws itself again some frames after its window changed, and until then its names
 * and marks stand where they were.
 */
async function staysCut(page: Page): Promise<string[]> {
  let cut = await page.evaluate(cutOff);
  const end = performance.now() + REDRAWN;
  while (cut.length > 0 && performance.now() < end) {
    await page.waitForTimeout(100);
    cut = await page.evaluate(cutOff);
  }
  return cut;
}

/** These run in the page. The first one opens what is folded and waits for the pictures further down. */
async function unfold() {
  for (const fold of document.querySelectorAll<HTMLDetailsElement>("main details"))
    fold.open = true;
  // The sliders of the reader's character, with the table of what a skill changes.
  const sliders = 'main .character [aria-expanded="false"]';
  for (const button of document.querySelectorAll<HTMLElement>(sliders)) button.click();
  await Promise.all(
    [...document.images].map((image) => {
      image.loading = "eager";
      return image.decode().catch(() => {});
    }),
  );
}
function widen(rule: string) {
  document.head.append(Object.assign(document.createElement("style"), { textContent: rule }));
}
/** Words with letters on two lines. A hyphen may end a line. */
function broken(): string[] {
  const texts = document.createTreeWalker(document.querySelector("main")!, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  const found = new Set<string>();
  for (let text = texts.nextNode(); text; text = texts.nextNode()) {
    const parent = text.parentElement!;
    // What only screen readers get is one pixel wide.
    if (!parent.checkVisibility() || parent.getBoundingClientRect().width <= 1) continue;
    for (const { 0: word, index } of text.nodeValue!.matchAll(/[\p{L}\d]{3,}/gu)) {
      range.setStart(text, index);
      range.setEnd(text, index + word.length);
      const lines = new Set([...range.getClientRects()].filter(({ width }) => width > 1).map(({ top }) => Math.round(top))); // prettier-ignore
      if (lines.size > 1) found.add(`${parent.localName} "${word}"`);
    }
  }
  return [...found].slice(0, 5);
}
/**
 * Texts that reach beyond something that hides what it has no room for, such as a fold or a panel. The page gets no wider
 * by them, and a reader can't scroll there.
 */
function cutOff(): string[] {
  const found = new Set<string>();
  const range = document.createRange();
  for (const one of document.querySelectorAll("main *")) {
    const holdsText = [...one.childNodes].some((node) => node.nodeType === Node.TEXT_NODE && node.nodeValue!.trim()); // prettier-ignore
    if (!holdsText || !one.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue; // prettier-ignore
    range.selectNodeContents(one);
    const { left, right } = range.getBoundingClientRect();
    for (let around: Element | null = one; around; around = around.parentElement) {
      const box = around.getBoundingClientRect();
      // What only screen readers get is one pixel wide.
      if (box.width <= 1) break;
      const [own, fold] = [getComputedStyle(around), getComputedStyle(around, "::details-content")];
      const { overflowX, overflowClipMargin } = around.localName === "details" ? fold : own;
      if (/auto|scroll/.test(overflowX)) break;
      if (overflowX === "visible" && own.clipPath === "none") continue;
      const room = 1 + (overflowX === "clip" ? parseFloat(overflowClipMargin) || 0 : 0);
      if (left < box.left - room || right > box.right + room) {
        found.add(`${one.localName} "${one.textContent.trim().slice(0, 50)}"`);
        break;
      }
    }
  }
  return [...found].slice(0, 5);
}
function widest(): string | null {
  const { clientWidth, scrollWidth } = document.documentElement;
  if (scrollWidth <= clientWidth) return null;
  const out = [...document.querySelectorAll("body *")].filter(
    (part) => part.checkVisibility() && part.getBoundingClientRect().right > clientWidth + 1,
  );
  const last = out.at(-1);
  return `${scrollWidth - clientWidth} px, ${last ? `${last.tagName.toLowerCase()} "${last.textContent.trim().slice(0, 50)}"` : "no part of its own"}`;
}

if (import.meta.main) {
  const folders = Bun.argv.slice(2);
  if (folders.length === 0) throw new Error("usage: visit <built site ...>");
  let count = 0;
  for (const folder of folders) {
    const start = performance.now();
    const found = await faultsOf(resolve(folder));
    if (found.length > 0) console.error(found.join("\n"));
    console.warn(`${folder}: ${found.length} faults, ${Math.round((performance.now() - start) / 1000)} s`); // prettier-ignore
    count += found.length;
  }
  if (count > 0) process.exit(1);
}
