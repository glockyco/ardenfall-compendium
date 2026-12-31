// Whether every text, space and state of the finished pages keeps to the system of `app.css`. The lint rule `site/roles`
// refuses a raw size in a component. This finds what only the finished page shows, such as a role that a list gives to the
// sentences in it, or two rows that look alike although one is chosen.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { fullBuild, fullUrl, WIDER } from "../playwright.config.ts";
import { cutRings, headingSpaces, looksOff } from "./roles.ts";
import { mapTest, unfold } from "./support.ts";

/**
 * As few pages as show every component of the site. Each one leaves its class in the pages that hold it, so the rarest
 * parts are among them whatever the documents say.
 */
function sample(): string[] {
  const left = new Map(
    readdirSync(fullBuild, { recursive: true, encoding: "utf8" })
      .filter((file) => file.endsWith(".html"))
      .toSorted()
      .map((file) => {
        const html = readFileSync(join(fullBuild, file), "utf8");
        const path = `/${file.replace(/(^|\/)index\.html$|\.html$/, "")}`;
        const body = html.slice(html.indexOf("<body"));
        return [path, new Set(body.match(/svelte-[a-z0-9]+/g))] as const;
      }),
  );
  const missing = new Set([...left.values()].flatMap((parts) => [...parts]));
  const taken: string[] = [];
  while (missing.size > 0) {
    const gain = (parts: Set<string>) => [...parts].filter((part) => missing.has(part)).length;
    const [path, parts] = [...left].reduce((best, next) => (gain(next[1]) > gain(best[1]) ? next : best)); // prettier-ignore
    taken.push(path);
    for (const part of parts) missing.delete(part);
  }
  return taken;
}

// Each width has a page of its own. A second visit would begin where the first one had scrolled to.
for (const path of sample())
  for (const width of [390, 1280])
    test(`${path} keeps to the roles at ${width} px`, async ({ page }) => {
      test.slow();
      await page.setViewportSize({ width, height: 900 });
      await page.goto(fullUrl + path);
      // Before the scripts run, a press on the sliders would be lost and their button leaves a gap.
      await expect(page.locator("main .waiting")).toHaveCount(0);
      await unfold(page);
      expect.soft(await page.evaluate(looksOff)).toEqual([]);
      const spaces = await page.evaluate(headingSpaces);
      expect.soft(spaces.filter(({ above = 60, below = 28 }) => above < 48 || above > 92 || below < 20 || below > 44), "around headings").toEqual([]); // prettier-ignore
      expect.soft(await page.evaluate(cutRings)).toEqual([]);
      await page.addStyleTag({ content: WIDER });
      expect.soft(await page.evaluate(cutRings), "with wider text").toEqual([]);
    });

mapTest(
  "a chosen row, card or step never looks like the one under the pointer",
  async ({ page }) => {
    test.slow();
    const seen = new Set<string>();
    for (const path of sample()) {
      await page.goto(fullUrl + path);
      if ((await page.locator("main button.sign").count()) === 0) continue;
      await expect(page.locator("main button.sign").first()).toBeEnabled();
      const kinds = await page.evaluate(() => {
        const found = new Map<string, number[]>();
        for (const [at, sign] of [...document.querySelectorAll("main button.sign")].entries()) {
          const row = sign.closest("li")!;
          const kind = row.className.match(/svelte-\w+/)?.[0] ?? "";
          if (sign.checkVisibility({ visibilityProperty: true })) found.set(kind, [...(found.get(kind) ?? []), at]); // prettier-ignore
        }
        return [...found].filter(([, signs]) => signs.length > 1);
      });
      for (const [kind, [first, second]] of kinds) {
        if (seen.has(kind)) continue;
        seen.add(kind);
        const signs = page.locator("main button.sign");
        const look = (at: number) =>
          signs.nth(at).evaluate((sign) => {
            const row = sign.closest("li")!;
            const areas = [row, ...row.querySelectorAll(":scope > *")].map((one) => getComputedStyle(one, "::before").backgroundColor); // prettier-ignore
            return { areas: `${areas}`, sign: getComputedStyle(sign).color };
          });
        const rest = await look(second!);
        await signs.nth(first!).click();
        await expect(signs.nth(first!)).toHaveAttribute("aria-pressed", "true");
        await signs.nth(second!).hover();
        await expect.poll(() => look(second!)).not.toEqual(rest);
        // Both the area and the sign, because one of them can be out of sight.
        await expect.poll(async () => (await look(first!)).areas !== (await look(second!)).areas, `${kind} on ${path}`).toBe(true); // prettier-ignore
        expect((await look(first!)).sign, `${kind} on ${path}`).not.toBe(
          (await look(second!)).sign,
        );
      }
    }
    expect(seen.size).toBeGreaterThan(0);
  },
);
