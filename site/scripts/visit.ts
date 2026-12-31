// Opens every page of finished sites, without scripts and with them, and says what a sample of each kind can't show: a
// script that throws, a file that is missing and a page that is wider than a narrow phone. Each of them comes from what
// a single page holds. A word that breaks in the middle shows a text without room, although the page itself is no wider
// than the window. It also weighs what a phone loads for home.
//
//   bun run --cwd site visit <built site ...>
import { statSync } from "node:fs";
import { readdir } from "node:fs/promises";
import { join, resolve } from "node:path";
import { chromium, type Page } from "@playwright/test";
import { chromiumArgs } from "../playwright.config.ts";
import { weightFault } from "./weight.ts";

const WIDTHS = [390, 320];
/** Text of other systems is a little wider than here. GitHub's Linux found a row that only just fitted on a Mac. */
const WIDER = "* { letter-spacing: 0.013em !important; }";
/** Pages open at once. */
const TABS = 4;
const MISSING = "404.html";

/** Each fault with the page on which it is. */
export async function faultsOf(folder: string): Promise<string[]> {
  const files = await readdir(folder, { recursive: true });
  const pages = files.filter((file) => file.endsWith(".html")).toSorted();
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
            await page.setViewportSize({ width: WIDTHS[0]!, height: 800 });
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

/** A busy machine can take a while until the page listens, so this presses the key until then. */
async function opensSearch(page: Page): Promise<boolean> {
  const field = page.locator("input:focus");
  let isOpen = false;
  for (let tries = 0; tries < 20 && !isOpen; tries++) {
    await page.keyboard.press("/");
    isOpen = await field.waitFor({ timeout: 1000 }).then(
      () => true,
      () => false,
    );
  }
  await page.keyboard.press("Escape");
  return isOpen;
}

async function widthsOf(page: Page): Promise<string[]> {
  await page.evaluate(unfold);
  const found: string[] = [];
  const measure = async (how: string) => {
    const wide = await page.evaluate(widest);
    if (wide) found.push(`is wider than the window at ${how}: ${wide}`);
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

/** These run in the page. The first one opens what is folded and waits for the pictures further down. */
async function unfold() {
  for (const fold of document.querySelectorAll<HTMLDetailsElement>("main details"))
    fold.open = true;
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
