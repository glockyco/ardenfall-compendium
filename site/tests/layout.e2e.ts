// What holds for every page: it opens without errors, fits the window, covers none of its texts and can be read by
// everyone. One page of each kind stands for the others.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { fullUrl } from "../playwright.config.ts";
import { guidePath, rulesRoute } from "../src/lib/site.ts";
import { cavernPath, islandsPath } from "../src/lib/guide/islands.ts";
import { coveredAlong, crampedLists, deadOnes, marksOnTexts } from "./covered.ts";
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
  "/character",
  "/character/light-weapon",
  "/factions",
  "/factions/snorf-moot",
  "/quests",
  "/quests/the-missing-teapot",
  "/quests/a-hat-for-nobody",
  // With an ending chosen, which fades the steps of the others.
  "/quests/between-a-rock-and-a-hard-place#mysterious-end",
].map((path) => fullUrl + path);
/** The public site has the same kinds of pages. Only these don't stand on the other one, or look different there. */
const places = [
  "/places",
  "/places/bisawa",
  "/places/katsowa-coastal-cavern",
  "/places/underground-preservium",
  islandsPath,
  cavernPath,
  "/achievements",
  "/achievements/island-hopper",
  "/achievements/well-trained",
  "/factions",
];
const pages = ["/", guidePath, rulesRoute, ...places, missing, ...full];

/** What goes wrong while a page is open: an error of a script, or a file such as a picture that is missing. */
function errorsOf(page: Page): string[] {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(`${page.url()}: ${error.message}`));
  page.on("response", (answer) => {
    const isExpected = new URL(answer.url()).pathname === missing;
    if (answer.status() >= 400 && !isExpected)
      errors.push(`${page.url()}: ${answer.url()} ${answer.status()}`);
  });
  return errors;
}
/** Opens the search by key, which works only when the scripts of the page have run without an error. */
async function expectLive(page: Page) {
  await page.keyboard.press("/");
  await expect(page.locator("input:focus")).toBeVisible();
  await page.keyboard.press("Escape");
}

const faultsOf = async (page: Page) =>
  (await new AxeBuilder({ page }).analyze()).violations.map(({ id, nodes }) => [
    id,
    ...nodes.map(({ html }) => html),
  ]);

for (const address of pages)
  test(`${address.replace(fullUrl, "the full ")} opens without errors, fits, covers no text and has no accessibility faults`, async ({
    page,
  }) => {
    // The check of the accessibility takes several seconds at each width on a busy machine.
    test.slow();
    const errors = errorsOf(page);
    for (const [width, height] of [
      [320, 740],
      [900, 800],
      [1440, 900],
      [1920, 1080],
    ] as const) {
      await page.setViewportSize({ width, height });
      await page.goto(address);
      await expectLive(page);
      expect(await coveredAlong(page), `covered at ${width} px`).toEqual([]);
      await unfold(page);
      expect(await page.evaluate(marksOnTexts), `marks at ${width} px`).toEqual([]);
      expect(await page.evaluate(crampedLists), `cramped at ${width} px`).toEqual([]);
      if (width !== 900) expect(await page.evaluate(deadOnes), `takes no click at ${width} px`).toEqual([]); // prettier-ignore
      const over = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(over, `wider than ${width} px`).toBe(0);
      if (width !== 900) expect(await faultsOf(page), `at ${width} px`).toEqual([]);
    }
    expect(errors).toEqual([]);
  });

test("each kind of page opens without errors", everywhere, async ({ page, browserName }) => {
  test.skip(browserName === "chromium", "the tests above open every page in Chromium");
  test.slow();
  const errors = errorsOf(page);
  for (const address of pages) {
    await page.goto(address);
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    await expectLive(page);
  }
  expect(errors).toEqual([]);
});
