import { expect, test } from "@playwright/test";
import { aboutPath, demoRoute } from "../src/lib/site.ts";
import { mapTest } from "./support.ts";

mapTest(
  "the list of parts leads into the guide, and the map marks the part being read",
  async ({ page }) => {
    await page.goto(demoRoute);
    const map = page.getByRole("complementary", { name: "Map of the Demo" });
    await expect(map.getByRole("button", { name: "Zoom in" })).toBeVisible();
    const parts = page.getByRole("navigation", { name: "Parts of the guide" }).getByRole("link");
    const pins = map.locator(".map-number");
    await parts.last().click();
    await expect(page.getByRole("heading", { level: 2 }).last()).toBeInViewport();
    await pins.first().click();
    await expect(page.getByRole("heading", { level: 2 }).first()).toBeInViewport();
    await expect(pins.first()).toHaveClass(/picked/);
    await pins.nth(2).click();
    await expect(pins.nth(2)).toHaveClass(/picked/);
    await expect(pins.first()).not.toHaveClass(/picked/);
  },
);

mapTest("a link to a stop marks the same stop on the map", async ({ page }) => {
  await page.goto(demoRoute);
  const map = page.getByRole("complementary", { name: "Map of the Demo" });
  await expect(map.getByRole("button", { name: "Zoom in" })).toBeVisible();
  const stations = await page
    .getByRole("button", { name: /^Show \d+[a-z]? on the map$/ })
    .evaluateAll((all) =>
      all.flatMap((each) => {
        const id = each.closest("section")?.querySelector("h2, h3")?.id;
        return id ? [{ id, label: each.textContent!.trim() }] : [];
      }),
    );
  expect(stations.length).toBeGreaterThan(5);
  for (const { id, label } of stations) {
    await page.evaluate((to) => (location.hash = to), id);
    await expect(map.locator(".map-number.picked"), id).toHaveText(label);
  }
});

mapTest("the map shows the inside of a cave while the text leads through it", async ({ page }) => {
  await page.goto(demoRoute);
  const map = page.getByRole("complementary", { name: "Map of the Demo" });
  await expect(map.getByRole("button", { name: "Zoom in" })).toBeVisible();
  const pins = map.locator(".map-number");
  const outside = await pins.allTextContents();
  const stop = page
    .locator("h3")
    .filter({ has: page.locator("xpath=following-sibling::*") })
    .nth(1);
  await stop.evaluate((node) => node.scrollIntoView({ block: "start", behavior: "instant" }));
  await expect(map.locator(".map-number.picked")).toHaveText(/^\d[a-z]$/);
  await page.getByRole("heading", { level: 2 }).first().evaluate((node) => node.scrollIntoView({ block: "start", behavior: "instant" })); // prettier-ignore
  await expect(pins).toHaveText(outside);
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 } });
  test("the map stands once, before the first part", async ({ page }) => {
    await page.goto(demoRoute);
    const map = (await page.getByRole("complementary").boundingBox())!;
    const first = (await page.getByRole("heading", { level: 2 }).first().boundingBox())!;
    expect(map.y + map.height).toBeLessThan(first.y);
  });
});

test("the footer leads to About, and both say who the game belongs to", async ({ page }) => {
  await page.goto("/");
  const footer = page.getByRole("contentinfo");
  await expect(footer).toContainText("belong to Spellcast Studios");
  await footer.getByRole("link", { name: "About" }).click();
  await expect(page).toHaveURL(aboutPath);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("About");
});
