// Opens every page of a finished site at the widths of narrow phones and says which one is wider than the window. A
// sample of each kind isn't enough, because what is too wide comes from what a single page holds.
//
//   bun run --cwd site widths <built site>
import { existsSync } from "node:fs";
import { readdir } from "node:fs/promises";
import { join, resolve } from "node:path";
import { chromium } from "@playwright/test";

const WIDTHS = [390, 320];
/** Text of other systems is a little wider than here. GitHub's Linux found a row that only just fitted on a Mac. */
const WIDER = "* { letter-spacing: 0.013em !important; }";
/** Pages open at once. */
const TABS = 4;

/** Each page that is too wide, with the innermost part that sticks out. */
export async function tooWide(folder: string): Promise<string[]> {
  const files = await readdir(folder, { recursive: true });
  const pages = files.filter((file) => file.endsWith(".html")).toSorted();
  if (pages.length === 0) throw new Error(`${folder} holds no pages`);
  const server = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    fetch: (request) => {
      const file = join(folder, decodeURIComponent(new URL(request.url).pathname));
      return existsSync(file) ? new Response(Bun.file(file)) : new Response(null, { status: 404 });
    },
  });
  const found: string[] = [];
  // Without scripts the versions and ways of a page all stand open, so this sees more than a reader does.
  const browser = await chromium.launch();
  const context = await browser.newContext({ javaScriptEnabled: false });
  const left = pages.values();
  try {
    await Promise.all(
      Array.from({ length: TABS }, async () => {
        const page = await context.newPage();
        for (const file of left) {
          await page.setViewportSize({ width: WIDTHS[0]!, height: 800 });
          await page.goto(new URL(file, server.url).href, { waitUntil: "load" });
          for (const width of WIDTHS) {
            await page.setViewportSize({ width, height: 800 });
            const wide = await page.evaluate(widest);
            if (wide) found.push(`${file} at ${width} px: ${wide}`);
          }
          await page.evaluate(widen, WIDER);
          const wide = await page.evaluate(widest);
          if (wide) found.push(`${file} at ${WIDTHS.at(-1)} px with wider text: ${wide}`);
        }
      }),
    );
  } finally {
    await browser.close();
    await server.stop(true);
  }
  return found.toSorted();
}

/** Both run in the page. */
function widen(rule: string) {
  document.head.append(Object.assign(document.createElement("style"), { textContent: rule }));
}
function widest(): string | null {
  for (const fold of document.querySelectorAll<HTMLDetailsElement>("main details"))
    fold.open = true;
  const { clientWidth, scrollWidth } = document.documentElement;
  if (scrollWidth <= clientWidth) return null;
  const out = [...document.querySelectorAll("body *")].filter(
    (part) => part.checkVisibility() && part.getBoundingClientRect().right > clientWidth + 1,
  );
  const last = out.at(-1);
  return `${scrollWidth - clientWidth} px too wide, ${last ? `${last.tagName.toLowerCase()} "${last.textContent.trim().slice(0, 50)}"` : "no part of its own"}`;
}

if (import.meta.main) {
  const [folder, ...rest] = Bun.argv.slice(2);
  if (!folder || rest.length > 0) throw new Error("usage: widths <built site>");
  const found = await tooWide(resolve(folder));
  if (found.length > 0) {
    console.error(found.join("\n"));
    console.error(`${found.length} times a page is wider than a phone`);
    process.exit(1);
  }
}
