// What a phone loads for home. Its pictures come from the documents, so each finished site needs its own look.
import { readFileSync } from "node:fs";
import { extname } from "node:path";
import type { Browser } from "@playwright/test";

const LIMIT = 600_000;
/** Cloudflare sends these compressed. */
const TEXTS = [".html", ".js", ".css", ".svg", ".json"];

/** The fault, or undefined for a home that is light enough. `fileAt` names the file behind an address. */
export async function weightFault(
  browser: Browser,
  origin: string,
  fileAt: (path: string) => string | undefined,
): Promise<string | undefined> {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true }); // prettier-ignore
  const sizes = new Map<string, number>();
  page.on("requestfinished", (request) => {
    const path = decodeURIComponent(new URL(request.url()).pathname);
    const file = fileAt(path);
    if (!file) return;
    const bytes = readFileSync(file);
    sizes.set(path, TEXTS.includes(extname(file)) ? Bun.gzipSync(bytes).length : bytes.length);
  });
  // Home counts with whatever it loads by itself, and only a quiet network says that nothing more comes.
  await page.goto(origin, { waitUntil: "networkidle" });
  await page.close();
  if (sizes.size < 10) throw new Error(`home loaded only ${sizes.size} files`);
  const total = sizes.values().reduce((sum, size) => sum + size, 0);
  const largest = [...sizes].toSorted(([, a], [, b]) => b - a).slice(0, 5).map(([path, size]) => `${path} ${Math.round(size / 1000)} KB`); // prettier-ignore
  console.warn(`home loads ${Math.round(total / 1000)} KB on a phone`);
  if (total < LIMIT) return undefined;
  return `loads ${Math.round(total / 1000)} KB on a phone instead of at most ${LIMIT / 1000} KB, most of it for ${largest.join(", ")}`; // prettier-ignore
}
