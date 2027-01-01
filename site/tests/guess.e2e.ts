// A player who can't finish a round has lost all five guesses.
import { expect, test, type Page } from "@playwright/test";
import { fullUrl } from "../playwright.config.ts";
import { guessPath } from "../src/lib/site.ts";
import { expectLive, mapTest } from "./support.ts";

const press = (page: Page, name: string | RegExp) => page.getByRole("button", { name }).press("Enter"); // prettier-ignore
const guessButton = (page: Page) => page.getByRole("button", { name: "Guess", exact: true });
/** Enter marks the middle of the map, as soon as the map is there. */
async function markMiddle(page: Page) {
  const map = page.getByRole("group", { name: /^Map\./ });
  await map.waitFor();
  await expect(async () => {
    await map.press("Enter");
    await expect(guessButton(page)).toBeVisible({ timeout: 500 });
  }).toPass();
}
async function guess(page: Page) {
  await markMiddle(page);
  await press(page, /^Guess$/);
}

const round = "a1a.c3c.b2b.d4d.f6f";

mapTest(
  "a round from a friend goes on to both scores with the keyboard alone",
  async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.goto(`${fullUrl}/about`);
    await page.goto(`${fullUrl}${guessPath}/310?round=${round}`);
    await expect(page.getByText("got 310 points")).toBeVisible();
    // The small page with the card isn't on the way back, or it would send the player here again.
    await page.goBack();
    await expect(page).toHaveURL(/\/about$/);
    await page.goForward();
    await expectLive(page);
    await press(page, "Play");
    for (let at = 1; at <= 5; at++) {
      await guess(page);
      await press(page, at < 5 ? "Next picture" : "See your score");
    }
    const title = page.getByRole("heading", { level: 1 });
    await expect(title).toHaveText(/^[1-9]\d* of 500 points$/);
    // The tab remembers the points of the friend with the round.
    await page.reload();
    await expect(page.getByText("Your friend got 310 points")).toBeVisible();
    // The way back to the friend holds the same round with the own points.
    const own = (await title.innerText()).split(" ")[0]!;
    await press(page, "Copy a link");
    await expect(page.getByText("Copied.")).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      `${fullUrl}${guessPath}/${own}?round=${round}`,
    );
    await press(page, "Play again");
    await expect(page.getByText("Picture 1 of 5")).toBeVisible();
  },
);

test("a broken address of a round leads to the start of the game", async ({ page }) => {
  for (const broken of ["/501", "/many", "/310?round=gone.a1a", "/310"]) {
    await page.goto(`${fullUrl}${guessPath}${broken}`);
    await expect(page).toHaveURL(new RegExp(`${guessPath}(\\?|$)`));
    await expect(page.getByRole("button", { name: "Play", exact: true })).toBeVisible();
  }
});

mapTest("a player who cancels a round can still go on with it", async ({ page }) => {
  await page.goto(fullUrl + guessPath);
  await expectLive(page);
  await press(page, "Play");
  await guess(page);
  await press(page, "Next picture");
  await press(page, "Cancel round");
  await expect(page.getByRole("button", { name: "Play", exact: true })).toBeFocused();
  await page.reload();
  await press(page, "Go on with your last round");
  await expect(page.getByText("Picture 2 of 5")).toBeVisible();
  await press(page, "Cancel round");
  await press(page, "Play");
  await expect(page.getByText("Picture 1 of 5")).toBeVisible();
});

mapTest("a player who leaves the round of a friend finds it as it was", async ({ page }) => {
  // Like a phone, where the answer stands below the picture and the map.
  await page.setViewportSize({ width: 390, height: 740 });
  await page.goto(`${fullUrl}${guessPath}?round=e5e.c3c.b2b.d4d.a1a`);
  await expectLive(page);
  await press(page, "Play");
  await guess(page);
  await press(page, "Next picture");
  await guess(page);
  const title = page.getByRole("heading", { level: 1 });
  const more = page.getByRole("link", { name: /^More about/ });
  const facts = page.locator("main dl");
  // Once it has the focus, the page moves no more before it is followed.
  await expect(async () => {
    await more.focus();
    const at = await page.evaluate(() => scrollY);
    await page.waitForTimeout(200);
    expect(await page.evaluate(() => scrollY)).toBe(at);
  }).toPass();
  const top = await page.evaluate(() => scrollY);
  const seen = [await title.textContent(), await facts.textContent()];
  const expectSame = async () => {
    await expect(page.getByText("Picture 2 of 5")).toBeVisible();
    await expect(title).toHaveText(seen[0]!);
    await expect(facts).toHaveText(seen[1]!);
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(top);
    await expect(page.getByText("Your mark", { exact: true }).last()).toBeVisible();
  };
  await more.press("Enter");
  await expect(page).toHaveURL(/\/places\//);
  await page.goBack();
  await expectSame();
  await page.reload();
  await expectSame();

  await press(page, "Next picture");
  await markMiddle(page);
  await page.reload();
  // The mark is still there, so the player can guess at once.
  await expect(page.getByText("Picture 3 of 5")).toBeVisible();
  await press(page, /^Guess$/);
  await expect(page.getByRole("button", { name: "Next picture" })).toBeVisible();

  // Another friend's round is a new one.
  await page.goto(`${fullUrl}${guessPath}?round=a1a.b2b.c3c.d4d.f6f`);
  await expect(page.getByRole("button", { name: "Play", exact: true })).toBeVisible();
});
