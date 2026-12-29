// What holds for every map: the picture and the marks move together, and a browser without WebGL shows something
// that a reader can use.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import type { ItemDocument, PlacesDocument } from "../../pipeline/src/publish/document.ts";
import { fullUrl } from "../playwright.config.ts";
import { expectOnCrossing } from "./drawn.ts";
import { everywhere, mapTest, withoutWebGL } from "./support.ts";

const documents = join(import.meta.dirname, "full/documents");
const read = <T>(path: string) => JSON.parse(readFileSync(join(documents, path), "utf8")) as T;
const isCrossing = ({ x, z }: { x: number; z: number }) => x % 100 === 0 && z % 100 === 0;
/** A place on a crossing of the invented ground, and an item that lies only there. */
const place = read<PlacesDocument>("places.json").outdoors.find(
  ({ isRegion, unconfirmed, centre }) => !isRegion && !unconfirmed && isCrossing(centre),
)!;
const item = readdirSync(join(documents, "items"))
  .map((file) => read<ItemDocument>(`items/${file}`))
  .find(({ versions }) => {
    const spots = versions.flatMap(({ sources }) => sources.flatMap((source) => source.spots));
    return spots.length === 1 && spots.every(isCrossing);
  })!;

const zoomIn = (page: Page) => page.getByRole("button", { name: "Zoom in" });

mapTest("the marks and the ground of an item map move together", everywhere, async ({ page }) => {
  await page.goto(`${fullUrl}/items/${item.address}`);
  await zoomIn(page).waitFor();
  const pane = page.getByRole("region", { name: "Map" });
  await pane.scrollIntoViewIfNeeded();
  const box = (await pane.boundingBox())!;
  // The only mark lies in the middle, a bit left of the buttons.
  const middle = { x: box.width / 2 - 26, y: box.height / 2 };
  await page.mouse.move(box.x + 60, box.y + 60);
  await page.mouse.down();
  await page.mouse.move(box.x + 130, box.y + 20, { steps: 4 });
  await page.mouse.up();
  await expect(() =>
    expectOnCrossing(pane, "--tone-vine", { x: middle.x + 70, y: middle.y - 40 }),
  ).toPass({ timeout: 10_000 });
});

mapTest("the marks and the ground of the world map move together", everywhere, async ({ page }) => {
  await page.goto(`${fullUrl}/map?show=places&at=${place.centre.x},${place.centre.z},1`);
  await zoomIn(page).waitFor();
  const pane = page.getByRole("application");
  const box = (await pane.boundingBox())!;
  await page.mouse.move(box.x + 300, box.y + box.height - 120);
  await page.mouse.down();
  await page.mouse.move(box.x + 455, box.y + box.height - 235, { steps: 5 });
  await page.mouse.up();
  await expect(() =>
    expectOnCrossing(pane, "--ink", { x: box.width / 2 + 155, y: box.height / 2 - 115 }),
  ).toPass({ timeout: 10_000 });
});

/** Opens a page as a reader without WebGL sees it, and collects what goes wrong on it. */
async function openWithout(page: Page, address: string) {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await withoutWebGL(page);
  await page.goto(address);
  return errors;
}
const sentence = "This map needs WebGL, which isn't available in your browser.";

test("without WebGL, an item page says so and has no buttons for a map", async ({ page }) => {
  const errors = await openWithout(page, `${fullUrl}/items/${item.address}`);
  await page.getByRole("heading", { name: "Where to get it" }).scrollIntoViewIfNeeded();
  await expect(page.getByText(sentence)).toBeVisible();
  await expect(page.getByRole("link", { name: "Large map" })).toBeVisible();
  await expect(page.getByRole("button", { name: /on the map$/ })).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("without WebGL, the world map is a list that opens at the place of a link", async ({
  page,
}) => {
  const errors = await openWithout(page, `${fullUrl}/map?mark=places/${place.address}`);
  await expect(page.getByText(sentence)).toBeVisible();
  const row = page.locator(".chosen").filter({ hasText: place.name });
  await expect(row).toBeInViewport();
  expect(errors).toEqual([]);
});

test("the map of a guide names the whirlpools where a step warns of them, and only there", async ({
  page,
}) => {
  await page.goto("/achievements");
  const guides = await page.locator('main a[href^="/achievements/"]').evaluateAll((links) => [...new Set(links.map((link) => link.getAttribute("href")!))]); // prettier-ignore
  const seen = new Set<boolean>();
  for (const guide of guides) {
    await page.goto(guide);
    const isTold = (await page.locator('main li a[href$="#whirlpools"]').count()) > 0;
    await expect(page.locator("figcaption").getByText("Whirlpools", { exact: true })).toHaveCount(isTold ? 1 : 0); // prettier-ignore
    seen.add(isTold);
  }
  expect(seen).toEqual(new Set([true, false]));
});
