// The pages that stand for all others in the tests that look at every kind of page.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fullBuild, fullUrl } from "../playwright.config.ts";

/** What each page of a finished site is made of: its kind and the components that leave their class in it. */
function partsIn(build: string, origin: string): [address: string, parts: Set<string>][] {
  const folder = join(import.meta.dirname, "..", build);
  return readdirSync(folder, { recursive: true, encoding: "utf8" })
    .filter((file) => file.endsWith(".html"))
    .toSorted()
    .map((file) => {
      const html = readFileSync(join(folder, file), "utf8");
      const path = `/${file.replace(/(^|\/)index\.html$|\.html$/, "")}`;
      return [
        origin + path,
        new Set(html.match(/(?<=class="[^"]*)svelte-[a-z0-9]+|\/nodes\/\d+/g)),
      ];
    });
}

/**
 * As few pages as show every kind of page and every component, so that a new one is among them by itself. The invented
 * documents come first, and the Demo adds what only it has, such as its written pages.
 */
export function sample(): string[] {
  const taken: string[] = [];
  const seen = new Set<string>();
  for (const pages of [partsIn(fullBuild, fullUrl), partsIn("build", "")])
    for (;;) {
      const gains = pages.map(([address, parts]) => ({ address, parts, gain: parts.difference(seen).size })); // prettier-ignore
      const best = gains.reduce((one, other) => (other.gain > one.gain ? other : one));
      if (best.gain === 0) break;
      taken.push(best.address);
      for (const part of best.parts) seen.add(part);
    }
  return taken;
}
