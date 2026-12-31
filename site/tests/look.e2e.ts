// How the finished pages look: nothing covers a text, everyone can read and press everything, and each part keeps to the
// lines, roles and spaces of the site. `visit.ts` opens every page for what depends on its content, such as its width.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { fullUrl, WIDER } from "../playwright.config.ts";
import { coveredAlong, crampedLists, deadOnes, marksOnTexts } from "./covered.ts";
import { strayOf } from "./edges.ts";
import { cutRings, strandedHeadings, looksOff } from "./roles.ts";
import { sample } from "./sample.ts";
import { everywhere, expectLive, mapTest, unfold } from "./support.ts";

const inaccessible = async (page: Page) =>
  (await new AxeBuilder({ page }).analyze()).violations.map(({ id, nodes }) => [
    id,
    ...nodes.map(({ html }) => html),
  ]);

/** With an ending chosen, which fades the steps of the others. */
const chosen = `${fullUrl}/quests/between-a-rock-and-a-hard-place#mysterious-end`;
for (const address of [...sample(), chosen])
  for (const [screen, height, width, ...others] of [
    ["a phone", 740, 320, 390],
    ["a wide screen", 900, 1440, 1024, 1920, 1280],
  ] as const)
    test(`the look of ${address.replace(fullUrl, "the full ")} on ${screen}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.goto(address);
      await expectLive(page);
      expect.soft(await coveredAlong(page), "texts under something else").toEqual([]);
      await unfold(page);
      expect.soft(await page.evaluate(deadOnes), "links that take no click").toEqual([]);
      expect.soft(await inaccessible(page), "faults of accessibility").toEqual([]);
      for (const own of [width, ...others]) {
        await page.setViewportSize({ width: own, height });
        await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))); // prettier-ignore
        expect.soft(await page.evaluate(marksOnTexts), `marks on texts at ${own} px`).toEqual([]);
        expect.soft(await page.evaluate(crampedLists), `lists close to their heading at ${own} px`).toEqual([]); // prettier-ignore
        expect
          .soft(
            await page.evaluate(strandedHeadings),
            `headings that don't stand by their part at ${own} px`,
          )
          .toEqual([]);
        expect.soft(await strayOf(page), `parts beside the lines at ${own} px`).toEqual([]);
        expect
          .soft(await page.evaluate(looksOff), `texts beside their role at ${own} px`)
          .toEqual([]);
      }
      // Letters of another system are a little wider and cut a ring that only just fits here.
      await page.addStyleTag({ content: WIDER });
      expect.soft(await page.evaluate(cutRings), "rings of focus that are cut off").toEqual([]);
    });

mapTest(
  "a chosen row, card or step never looks like the one under the pointer",
  async ({ page }) => {
    const seen = new Set<string>();
    const signs = page.locator("main button.sign").filter({ visible: true });
    for (const address of sample()) {
      const html = await (await page.request.get(address)).text();
      if (!/<button[^>]* class="sign\b/.test(html)) continue;
      await page.goto(address);
      await expect(signs.first()).toBeVisible();
      /** Rows, cards and steps are components of their own. */
      const kinds = await signs.evaluateAll((all) => {
        const kindOf = (sign: Element) =>
          sign.closest("li")!.className.match(/svelte-\w+/)?.[0] ?? "";
        return [...Map.groupBy(all.keys(), (at) => kindOf(all[at]!))].filter(([, own]) => own.length > 1); // prettier-ignore
      });
      for (const [kind, [first, second]] of kinds) {
        if (seen.has(kind)) continue;
        seen.add(kind);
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
        await expect(async () => {
          const [own, other] = [await look(first!), await look(second!)];
          expect(own.areas, `the area of ${kind} on ${address}`).not.toBe(other.areas);
          expect(own.sign, `the sign of ${kind} on ${address}`).not.toBe(other.sign);
        }).toPass();
      }
    }
    expect(seen.size).toBeGreaterThan(0);
  },
);

test("each kind of page opens without errors", everywhere, async ({ context, browserName }) => {
  test.skip(browserName === "chromium", "`visit.ts` opens every page in Chromium");
  test.slow();
  const errors: string[] = [];
  for (const address of sample()) {
    // Firefox keeps the memory of every page that one tab has opened.
    const page = await context.newPage();
    page.on("pageerror", ({ message }) => errors.push(`${address}: ${message}`));
    page.on("response", (answer) => {
      if (answer.status() >= 400) errors.push(`${address}: ${answer.url()} ${answer.status()}`);
    });
    await page.goto(address);
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    await expectLive(page);
    await page.close();
  }
  expect(errors).toEqual([]);
});
