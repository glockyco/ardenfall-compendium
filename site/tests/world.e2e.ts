// The map of the world, built from the invented documents in tests/full. Its ground is a grid with a line
// every 100 metres.
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { fullUrl } from "../playwright.config.ts";
import type { PlacesDocument } from "../../pipeline/src/publish/document.ts";
import type { WorldMap } from "../../pipeline/src/map/world.ts";
import { mapTest } from "./support.ts";

test.use({ baseURL: fullUrl });

const file = join(import.meta.dirname, "full/documents/places.json");
const places = JSON.parse(await readFile(file, "utf8")) as PlacesDocument;
/** A place that a player gets to and whose spot lies where two lines of the grid cross. */
const crossing = places.outdoors.find(
  ({ isRegion, unconfirmed, centre }) =>
    !isRegion && !unconfirmed && centre.x % 100 === 0 && centre.z % 100 === 0,
)!;
const map = (page: Page) => page.getByRole("application", { name: /^Map/ });
const kind = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const panel = (page: Page) => page.locator(".panel");
const closer = `at=${crossing.centre.x},${crossing.centre.z},1`;

async function open(page: Page, query = "") {
  await page.goto(`/map${query && `?${query}`}`);
  await expect(page.getByRole("button", { name: /^Show (the whole map|all of)/ })).toBeVisible();
  await expect(page.locator(".pane.ready")).toBeVisible();
}

/** The view that the address names. */
const viewOf = (page: Page) => {
  const [x, z, zoom] = new URL(page.url()).searchParams.get("at")!.split(",").map(Number);
  return { x: x!, z: z!, scale: 2 ** zoom! };
};
/** Where a spot of the game stands in the map, as the address says. */
async function spotOf(page: Page, { x, z }: { x: number; z: number }) {
  await expect(page).toHaveURL(/at=/);
  const box = (await map(page).boundingBox())!;
  const view = viewOf(page);
  return {
    x: box.width / 2 + (x - view.x) * view.scale,
    y: box.height / 2 - (z - view.z) * view.scale,
  };
}

mapTest("a mark opens without moving the map, and the address keeps it", async ({ page }) => {
  await open(page, `show=places&${closer}`);
  const before = await spotOf(page, crossing.centre);
  await map(page).click({ position: before });
  await expect(panel(page).getByRole("heading", { level: 2 })).toHaveText(crossing.name);
  await expect(page).toHaveURL(/mark=places/);
  expect(await spotOf(page, crossing.centre)).toEqual(before);
  await page.reload();
  await expect(panel(page).getByRole("heading", { level: 2 })).toHaveText(crossing.name);
  await page.keyboard.press("Escape");
  await expect(panel(page).getByRole("heading", { level: 2 })).toHaveCount(0);
  await expect(page).not.toHaveURL(/mark=/);
});

mapTest("an arrow leads to a selected mark that is out of sight", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const id = `places/${crossing.address}`;
  await open(page, `at=${crossing.centre.x},${crossing.centre.z - 600},1&mark=${id}`);
  const arrow = page.getByRole("button", { name: `Show ${crossing.name} on the map` });
  await arrow.click();
  await expect(arrow).toHaveCount(0);
  // The address follows when the map has come to rest.
  const top = (await map(page).boundingBox())!.y;
  await expect
    .poll(async () => {
      const { y } = await spotOf(page, crossing.centre);
      return y > 0 && y < (await panel(page).boundingBox())!.y - top;
    })
    .toBe(true);
});

mapTest("kinds come with one tap, and the address and a reload keep them", async ({ page }) => {
  let asked = 0;
  page.on("request", (request) => (asked += Number(request.url().endsWith("marks.json"))));
  await open(page);
  expect(asked).toBe(0);
  for (const name of ["Quests", "Shops", "Travel", "Interiors", "Places"])
    await expect(kind(page, name)).toHaveAttribute("aria-pressed", "true");
  await kind(page, "Creatures").click();
  await expect.poll(() => asked).toBe(1);
  await expect(page).toHaveURL(/show=[^&]*creatures/);
  await page.reload();
  await expect(kind(page, "Creatures")).toHaveAttribute("aria-pressed", "true");
  await expect(kind(page, "Plants")).toHaveAttribute("aria-pressed", "false");
});

mapTest("a search shows where to get an item, and the address keeps it", async ({ page }) => {
  await open(page);
  await page.getByRole("combobox", { name: "Search the map" }).fill("gloamlight");
  await expect(page.getByRole("option").first()).toContainText("Draught of Gloamlight");
  await page.keyboard.press("Enter");
  const heading = panel(page).getByRole("heading", { level: 2 });
  await expect(heading).toHaveText("Draught of Gloamlight");
  await expect(heading.getByRole("link")).toHaveAttribute("href", "/items/draught-of-gloamlight");
  await panel(page).getByRole("button", { name: "Shops", exact: true }).click();
  const rows = panel(page).getByRole("listitem");
  await expect(rows.filter({ hasText: "Odo Pennywhistle" })).not.toHaveCount(0);
  await expect(rows.filter({ hasText: "Loose item" })).toHaveCount(0);
  await expect(page).toHaveURL(/item=draught-of-gloamlight/);
  await page.reload();
  await expect(heading).toHaveText("Draught of Gloamlight");
  await panel(page).getByRole("listitem").getByRole("button").first().click();
  await page.getByRole("button", { name: "Back to the list" }).click();
  await expect(heading).toHaveText("Draught of Gloamlight");
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await expect(page).not.toHaveURL(/item=/);
});

mapTest("the list names the marks in view for the keyboard", async ({ page }) => {
  await open(page, `show=places&${closer}`);
  await page.getByRole("button", { name: "List of the marks in view" }).press("Enter");
  const row = panel(page).getByRole("button", { name: crossing.name });
  await row.press("Enter");
  await expect(panel(page).getByRole("heading", { level: 2 })).toHaveText(crossing.name);
});

mapTest("unconfirmed marks show on demand and say why", async ({ page }) => {
  const lost = places.outdoors.find(({ unconfirmed }) => unconfirmed)!;
  await open(page, `show=places&at=${lost.centre.x},${lost.centre.z},1`);
  // The view keeps to the map, so the spot isn't quite in the middle.
  const position = await spotOf(page, lost.centre);
  await map(page).click({ position });
  await expect(panel(page).getByRole("heading")).toHaveCount(0);
  await page.getByRole("button", { name: /^\??1 unconfirmed$/ }).click();
  await expect(page).toHaveURL(/unconfirmed=1/);
  await map(page).click({ position });
  await expect(panel(page)).toContainText(lost.name);
  await expect(panel(page)).toContainText(lost.unconfirmed!);
});

mapTest("the map can't be lost, and one button shows all of it", async ({ page }) => {
  await open(page, closer);
  const box = (await map(page).boundingBox())!;
  for (let time = 0; time < 5; time++) {
    await page.mouse.move(box.x + 200, box.y + box.height - 100);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width - 60, box.y + 90, { steps: 4 });
    await page.mouse.up();
  }
  // The five drags are longer than the land is wide, but its edge still stands in the middle.
  const land = (await (await page.request.get("/map/map.json")).json()) as WorldMap;
  await expect.poll(() => Math.round(viewOf(page).x)).toBe(Math.round(land.west));
  expect(viewOf(page).z).toBeGreaterThanOrEqual(Math.round(land.south));
  await page.getByRole("button", { name: "Show the whole map" }).click();
  await expect(page).not.toHaveURL(/at=/);
});

test.describe("without scripts", () => {
  test.use({ javaScriptEnabled: false });
  test("the map is a list", async ({ page }) => {
    await page.goto("/map");
    await expect(page.getByRole("listitem").filter({ hasText: crossing.name })).not.toHaveCount(0);
  });
});
