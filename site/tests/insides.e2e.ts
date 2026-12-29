// The maps beside the pages show the interiors in which something of the page lies.
import { expect, type Page } from "@playwright/test";
import { fullUrl } from "../playwright.config.ts";
import { lineDistance } from "./drawn.ts";
import { mapTest } from "./support.ts";

mapTest.use({ baseURL: fullUrl });

const cellar = "Zorbleton Cellar";
const maps = (page: Page) => page.getByRole("group", { name: "Maps", exact: true });
const choice = (page: Page, name: string) => maps(page).getByRole("button", { name });
const largeMap = (page: Page) => page.getByRole("link", { name: "Large map" });

mapTest("an item that lies only in a cave shows that cave first", async ({ page }) => {
  await page.goto("/items/tinpot-cleaver");
  await expect(choice(page, cellar)).toHaveAttribute("aria-pressed", "true");
  await expect(choice(page, cellar)).toHaveText(/\(2\)/);
  await expect(largeMap(page)).toHaveAttribute("href", /inside=zorbleton-cellar/);
  await expect(choice(page, "World map")).toBeEnabled();
  await choice(page, "World map").focus();
  await page.keyboard.press("Enter");
  await expect(choice(page, "World map")).toHaveAttribute("aria-pressed", "true");
  await expect(largeMap(page)).toHaveAttribute("href", /^\/map(?!.*inside=)/);
});

mapTest("an item that lies outside too starts with the world", async ({ page }) => {
  await page.goto("/items/draught-of-gloamlight");
  await expect(choice(page, "World map")).toHaveAttribute("aria-pressed", "true");
  // A press on a row inside opens the cave.
  await page
    .getByRole("button", { name: `Show ${cellar} on the map` })
    .first()
    .click();
  await expect(choice(page, cellar)).toHaveAttribute("aria-pressed", "true");
});

mapTest("the page of a cave shows its levels", async ({ page }) => {
  await page.goto("/places/zorbleton-cellar");
  const level = (name: string) => page.getByRole("button", { name, exact: true });
  await expect(level("Upper floor")).toHaveAttribute("aria-pressed", "true");
  await level("Lower floor").click();
  await expect(level("Lower floor")).toHaveAttribute("aria-pressed", "true");
  await expect(level("Upper floor")).toHaveAttribute("aria-pressed", "false");
});

mapTest("the choice of maps stays in one line on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto("/items/draught-of-gloamlight");
  await page
    .getByRole("button", { name: `Show ${cellar} on the map` })
    .first()
    .click();
  const box = await maps(page).boundingBox();
  expect(box!.height).toBeLessThan(60);
  // The one that shows is in sight, and the page itself doesn't scroll to the side.
  await expect(choice(page, cellar)).toBeInViewport({ ratio: 0.9 });
  const beyond = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  expect(beyond).toBeLessThanOrEqual(0);
});

mapTest("a fold that opens shows its rows on the map, until it closes", async ({ page }) => {
  await page.goto("/items/draught-of-gloamlight");
  const world = choice(page, "World map");
  const marks = async () => Number(/\((\d+)\)/.exec(await world.innerText())?.[1]);
  await expect(world).toBeEnabled();
  const before = await marks();
  const fold = page.getByText(/^\d+ more$/).filter({ visible: true });
  await fold.click();
  await expect.poll(marks).toBeGreaterThan(before);
  await fold.click();
  await expect.poll(marks).toBe(before);
});

mapTest(
  "a map that the reader has moved stays, and says how much lies outside",
  async ({ page }) => {
    await page.goto("/items/draught-of-gloamlight");
    const closer = page.getByRole("button", { name: "Zoom in" });
    const outside = page.getByRole("button", { name: /^\d+ more outside$/ });
    await closer.click();
    await expect(outside).toBeHidden();
    await page
      .getByText(/^\d+ more$/)
      .filter({ visible: true })
      .click();
    // The map would show them all, if it had not stayed.
    await outside.click();
    await expect(outside).toBeHidden();
  },
);

mapTest("the button for the whole map also shows the marks of a chosen row", async ({ page }) => {
  await page.goto("/items/draught-of-gloamlight");
  const pane = page.getByRole("region", { name: "Map" }).locator(".live");
  const whole = page.getByRole("button", { name: "Show every source" });
  await expect(whole).toBeVisible();
  let first = 0;
  await expect.poll(async () => (first = await lineDistance(pane))).toBeGreaterThan(0);
  // The chests lie much farther apart than what the first view holds.
  await page.getByRole("button", { name: "Show Chests on the map" }).click();
  await page.getByRole("button", { name: "Zoom in" }).click();
  await whole.click();
  await expect.poll(() => lineDistance(pane)).toBeLessThan(first * 0.8);
});
