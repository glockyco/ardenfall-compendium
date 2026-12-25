// What holds for every map: the picture and the marks move together, and a browser without WebGL shows something
// that a reader can use.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import type { ItemDocument, PlacesDocument } from "../../pipeline/src/publish/document.ts";
import { fullUrl } from "../playwright.config.ts";
import { guidePath } from "../src/lib/site.ts";
import { expectGuideTogether, expectOnCrossing } from "./drawn.ts";
import { everywhere, everywhereWithMap, hasWebGL, mapTest, withoutWebGL } from "./support.ts";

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

const guide = (page: Page) => page.getByRole("region", { name: "Map of the quest" });
const zoomIn = (page: Page) => page.getByRole("button", { name: "Zoom in" });

mapTest("the guide's pins, ways and ground move together", everywhereWithMap, async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1500, height: 900 });
  await page.goto(guidePath);
  await zoomIn(page).click();
  // Below the header, the map fills the window beside the text.
  await page.evaluate(() => scrollTo({ top: 700, behavior: "instant" }));
  const pin = guide(page).getByRole("link", { name: "Hermit Yogek" });
  const start = (await pin.boundingBox())!;
  const [x, y] = [start.x + start.width / 2, start.y + start.height / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 60, y + 30, { steps: 6 });
  await page.mouse.up();
  await expect.poll(async () => (await pin.boundingBox())!.x).toBeCloseTo(start.x + 60, 0);
  // A drag that begins on a pin doesn't follow its link.
  expect(new URL(page.url()).hash).toBe("");
  expect(await expectGuideTogether(page), "ways in sight").toBeGreaterThan(0);
  // A reader turns their phone. Its map is too small to judge the ways, but not the ground.
  for (const size of [
    { width: 390, height: 844 },
    { width: 844, height: 390 },
  ]) {
    await page.setViewportSize(size);
    await expect(() => expectGuideTogether(page)).toPass({ timeout: 10_000 });
  }
});

mapTest(
  "the marks and the ground of an item map move together",
  everywhereWithMap,
  async ({ page }) => {
    await page.goto(`${fullUrl}/items/${item.address}`);
    await zoomIn(page).waitFor();
    const pane = page.getByRole("region", { name: "Map" });
    await pane.scrollIntoViewIfNeeded();
    const box = (await pane.boundingBox())!;
    // The only mark lies in the middle, a bit left of the buttons.
    const middle = { x: box.width / 2 - 21, y: box.height / 2 };
    await page.mouse.move(box.x + 60, box.y + 60);
    await page.mouse.down();
    await page.mouse.move(box.x + 130, box.y + 20, { steps: 4 });
    await page.mouse.up();
    await expect(() =>
      expectOnCrossing(pane, "--tone-vine", { x: middle.x + 70, y: middle.y - 40 }),
    ).toPass({ timeout: 10_000 });
  },
);

mapTest(
  "the marks and the ground of the world map move together",
  everywhereWithMap,
  async ({ page }) => {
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
  },
);

/** Opens a page as a reader without WebGL sees it, and collects what goes wrong on it. */
async function openWithout(page: Page, address: string) {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  if (await hasWebGL(page.context().browser()!)) await withoutWebGL(page);
  await page.goto(address);
  return errors;
}
const sentence = "This map needs WebGL, which isn't available in your browser.";

/** The still map with its picture and its links. */
async function expectStill(page: Page) {
  await expect(guide(page).locator("canvas")).toHaveCount(0);
  await expect(zoomIn(page)).toHaveCount(0);
  await expect(guide(page).locator("img")).toBeVisible();
  await guide(page).getByRole("link", { name: "Vine of Chaos" }).click();
  await expect(page).toHaveURL(/#chaotic-end$/);
}

test("without WebGL, the guide keeps its still map", everywhere, async ({ page }) => {
  const given = page.waitForEvent("console", (said) => said.text().includes("The map can't move"));
  const errors = await openWithout(page, guidePath);
  await given;
  await expectStill(page);
  expect(errors).toEqual([]);
});

test(
  "without WebGL, an item page says so and has no buttons for a map",
  everywhere,
  async ({ page }) => {
    const errors = await openWithout(page, `${fullUrl}/items/${item.address}`);
    await page.getByRole("heading", { name: "Where to get it" }).scrollIntoViewIfNeeded();
    await expect(page.getByText(sentence)).toBeVisible();
    await expect(page.getByRole("link", { name: "Large map" })).toBeVisible();
    await expect(page.getByRole("button", { name: /on the map$/ })).toHaveCount(0);
    expect(errors).toEqual([]);
  },
);

test(
  "without WebGL, the world map is a list that opens at the place of a link",
  everywhere,
  async ({ page }) => {
    const errors = await openWithout(page, `${fullUrl}/map?mark=places/${place.address}`);
    await expect(page.getByText(sentence)).toBeVisible();
    const row = page.locator(".chosen").filter({ hasText: place.name });
    await expect(row).toBeInViewport();
    expect(errors).toEqual([]);
  },
);

mapTest("the still map comes back when the browser takes WebGL away", async ({ page }) => {
  await page.goto(guidePath);
  await zoomIn(page).waitFor();
  await guide(page)
    .locator("canvas")
    .evaluate((canvas: HTMLCanvasElement) =>
      canvas.getContext("webgl2")!.getExtension("WEBGL_lose_context")!.loseContext(),
    );
  await expectStill(page);
});

mapTest("the map's code loads only when the map comes near", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 500 });
  const sizes: Promise<number>[] = [];
  page.on("response", (answer) => {
    if (answer.url().endsWith(".js")) sizes.push(answer.body().then(({ length }) => length));
  });
  const largest = async () => Math.max(...(await Promise.all(sizes)));
  await page.goto(guidePath, { waitUntil: "networkidle" });
  expect(await largest()).toBeLessThan(200_000);
  await guide(page).evaluate((node) => node.scrollIntoView());
  await zoomIn(page).waitFor();
  expect(await largest()).toBeGreaterThan(200_000);
});
