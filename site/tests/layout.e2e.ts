// What holds for every page: it opens without errors, fits the window, covers none of its texts and can be read by
// everyone. One page of each kind stands for the others.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { fullUrl } from "../playwright.config.ts";
import { guidePath } from "../src/lib/site.ts";
import { coveredAlong } from "./covered.ts";
import { everywhere, unfold } from "./support.ts";

const missing = "/no-such-page";
const full = [
  "/map",
  "/items",
  "/items/kinds/weapons",
  "/items/draught-of-gloamlight",
  "/items/the-ledger-of-snorfblatts",
  "/places",
  "/places/invented-fens",
  "/places/zorbleton",
  "/places/zorbleton-cellar",
  "/people",
  "/people/merla-thistlewick",
  "/creatures/snorfblatt",
  "/spells",
  "/spells/glimmerbolt",
  "/factions",
  "/factions/snorf-moot",
  "/quests",
  "/quests/the-missing-teapot",
].map((path) => fullUrl + path);
/** The public site has the same kinds of pages. Only these don't stand on the other one, too. */
const pages = ["/", guidePath, missing, ...full];

const faultsOf = async (page: Page) =>
  (await new AxeBuilder({ page }).analyze()).violations.map(({ id, nodes }) => [
    id,
    ...nodes.map(({ html }) => html),
  ]);

for (const address of pages)
  test(`${address.replace(fullUrl, "")} fits, covers no text and has no accessibility faults`, async ({
    page,
  }) => {
    for (const [width, height] of [
      [320, 740],
      [900, 800],
      [1440, 900],
    ] as const) {
      await page.setViewportSize({ width, height });
      await page.goto(address);
      expect(await coveredAlong(page), `covered at ${width} px`).toEqual([]);
      await unfold(page);
      const over = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(over, `wider than ${width} px`).toBe(0);
      if (width !== 900) expect(await faultsOf(page), `at ${width} px`).toEqual([]);
    }
  });

test("each kind of page opens without errors", everywhere, async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(`${page.url()}: ${error.message}`));
  page.on("response", (answer) => {
    if (answer.status() >= 400) errors.push(`${page.url()}: ${answer.url()} ${answer.status()}`);
  });
  for (const address of pages.filter((each) => each !== missing)) {
    await page.goto(address, { waitUntil: "networkidle" });
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  }
  expect(errors).toEqual([]);
});

test("the header stands in the same place on every page", async ({ page }) => {
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    const places = new Map<string, string>();
    for (const address of full) {
      await page.goto(address);
      const boxes = await page
        .getByRole("banner")
        .locator(":is(.brand img, .name, nav > a, nav > button)")
        .evaluateAll((parts) =>
          parts.map((part) => {
            const { x, y, width: w, height } = part.getBoundingClientRect();
            return [x, y, w, height];
          }),
        );
      expect(boxes.length).toBeGreaterThan(2);
      places.set(JSON.stringify(boxes), address);
    }
    expect([...places.values()], `at ${width} px`).toHaveLength(1);
    await page.mouse.wheel(0, 500);
    await expect(page.locator("header .brand img")).toBeInViewport();
  }
});
