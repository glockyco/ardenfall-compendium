// How every kind of page looks: nothing covers a text or touches it, everything fits the window and stands on the lines
// of the frame, and everyone can read it. One page of each kind stands for the others, and `visit.ts` opens all of them.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { fullUrl } from "../playwright.config.ts";
import { aboutPath, demoRoute, guidePath, rulesRoute } from "../src/lib/site.ts";
import { cavernPath, islandsPath } from "../src/lib/guide/islands.ts";
import { coveredAlong, crampedLists, deadOnes, marksOnTexts } from "./covered.ts";
import { strayOf } from "./edges.ts";
import { everywhere, unfold } from "./support.ts";

const missing = "/no-such-page";
/** All of these share the frame of `Page.svelte`. A part that begins or ends beside its lines looks thrown together. */
const framed = [
  rulesRoute,
  aboutPath,
  demoRoute,
  "/achievements",
  "/achievements/island-hopper",
  "/achievements/well-trained",
  // The Demo has written pages for its places and one for its only faction.
  "/places",
  "/places/bisawa",
  "/places/sinang-hollow",
  "/places/katsowa-coastal-cavern",
  "/places/underground-preservium",
  islandsPath,
  cavernPath,
  "/factions",
  "/items/enchantments",
  ...[
    "/items",
    "/people",
    "/creatures",
    "/spells",
    "/places",
    "/factions",
    "/words",
    "/lore",
    "/lore/how-deep-is-the-marsh",
    "/items/enchantments",
    "/items/moorhen-sabre",
    "/items/kinds/weapons",
    "/items/draught-of-gloamlight",
    "/items/coot-rapier",
    "/people/merla-thistlewick",
    "/creatures/snorfblatt",
    "/spells/glimmerbolt",
    rulesRoute,
    "/achievements",
    "/character",
    "/character/light-weapon",
    "/places/zorbleton",
    "/places/zorbleton-cellar",
    "/quests",
    // With an ending chosen, which fades the steps of the others.
    "/quests/between-a-rock-and-a-hard-place#mysterious-end",
  ].map((path) => fullUrl + path),
];
const others = [
  "/",
  guidePath,
  missing,
  ...[
    "/map",
    "/items/the-ledger-of-snorfblatts",
    "/places/invented-fens",
    "/factions/snorf-moot",
    "/quests/the-missing-teapot",
    "/quests/a-hat-for-nobody",
  ].map((path) => fullUrl + path),
];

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

const inaccessible = async (page: Page) =>
  (await new AxeBuilder({ page }).analyze()).violations.map(({ id, nodes }) => [
    id,
    ...nodes.map(({ html }) => html),
  ]);
/** What a change of the width alone can break. It takes milliseconds. */
async function expectFitting(page: Page, width: number, isFramed: boolean) {
  const over = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect.soft(over, `wider than ${width} px`).toBe(0);
  expect.soft(await page.evaluate(marksOnTexts), `marks at ${width} px`).toEqual([]);
  expect.soft(await page.evaluate(crampedLists), `cramped at ${width} px`).toEqual([]);
  if (!isFramed) return;
  const { stray, sizes } = await strayOf(page);
  expect.soft(stray, `beside the lines at ${width} px`).toEqual([]);
  expect.soft(sizes.length, `sizes of a part's heading at ${width} px`).toBeLessThan(2);
}

for (const address of [...framed, ...others])
  test(`the look of ${address.replace(fullUrl, "the full ")}`, async ({ page }) => {
    // The check of the accessibility takes several seconds on a busy machine.
    test.slow();
    const isFramed = framed.includes(address);
    for (const [first, height, ...widths] of [
      [320, 740, 390],
      [1440, 900, 1024, 1280, 1920],
    ] as const) {
      await page.setViewportSize({ width: first, height });
      await page.goto(address);
      await expectLive(page);
      expect.soft(await coveredAlong(page), `covered at ${first} px`).toEqual([]);
      await unfold(page);
      expect.soft(await page.evaluate(deadOnes), `takes no click at ${first} px`).toEqual([]);
      expect.soft(await inaccessible(page), `at ${first} px`).toEqual([]);
      await expectFitting(page, first, isFramed);
      for (const width of widths) {
        await page.setViewportSize({ width, height });
        await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))); // prettier-ignore
        await expectFitting(page, width, isFramed);
      }
    }
  });

test("each kind of page opens without errors", everywhere, async ({ context, browserName }) => {
  test.skip(browserName === "chromium", "`visit.ts` opens every page in Chromium");
  test.slow();
  const errors: string[] = [];
  for (const address of [...framed, ...others]) {
    // Firefox keeps the memory of every page that one tab has opened.
    const page = await context.newPage();
    const own = errorsOf(page);
    await page.goto(address);
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    await expectLive(page);
    errors.push(...own);
    await page.close();
  }
  expect(errors).toEqual([]);
});
