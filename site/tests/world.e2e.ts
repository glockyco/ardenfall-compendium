// The map of the world, built from the invented documents in tests/full. Its ground is a grid with a line
// every 100 metres.
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import sharp from "sharp";
import { fullUrl } from "../playwright.config.ts";
import type { PlacesDocument } from "../../pipeline/src/publish/document.ts";
import { freezable } from "./drawn.ts";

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
  await expect(page.getByRole("button", { name: "Show the whole map" })).toBeVisible();
  await page.waitForTimeout(700);
}

async function pixels(page: Page) {
  const { data, info } = await sharp(
    await map(page).screenshot({ animations: "allow", scale: "css" }),
  )
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const like = (x: number, y: number, [r, g, b]: readonly [number, number, number]) => {
    const at = (y * info.width + x) * 3;
    return Math.abs(data[at]! - r) + Math.abs(data[at + 1]! - g) + Math.abs(data[at + 2]! - b) < 36;
  };
  return { ...info, like };
}
const ground = [40, 110, 80] as const;
const line = [90, 60, 220] as const;
/** The filling of the mark of a place. */
const place = [255, 241, 221] as const;

/** Where the mark of a place lies and where the lines of the grid next to it cross, in pixels. */
async function measure(page: Page) {
  const { width, height, like } = await pixels(page);
  // The bar, the buttons, the legend and an open panel have the same colours as the marks.
  const [all, over] = [await map(page).boundingBox(), await panel(page).boundingBox()];
  const isOpen = (await panel(page).getByRole("heading").count()) > 0 && over && all;
  const isLow = isOpen && over.width > width * 0.7;
  const from = isOpen && !isLow ? over.x + over.width - all.x : 0;
  const to = isLow ? over.y - all.y : height - 40;
  const filled: [x: number, y: number][] = [];
  const columns = Array.from<number>({ length: width }).fill(0);
  const rows = Array.from<number>({ length: height }).fill(0);
  for (let y = 70; y < to - 4; y++)
    for (let x = Math.ceil(from); x < width - 80; x++) {
      if (like(x, y, line)) {
        columns[x]!++;
        rows[y]!++;
      }
      // Letters are thin, and only the mark fills a square.
      const solid = [0, 3].every((dx) => [0, 3].every((dy) => like(x + dx, y + dy, place)));
      if (solid) filled.push([x + 1.5, y + 1.5]);
    }
  expect(filled.length, "a mark shows").toBeGreaterThan(40);
  // Thick letters fill a square here and there, so the mark is where most of them lie together.
  const close = ([x, y]: [number, number]) =>
    filled.filter(([a, b]) => Math.hypot(a - x, b - y) < (isOpen ? 20 : 15));
  const most = filled.map(close).reduce((a, b) => (b.length > a.length ? b : a));
  const middle = (values: number[]) => (Math.min(...values) + Math.max(...values)) / 2;
  const mark = { x: middle(most.map(([x]) => x)), y: middle(most.map(([, y]) => y)) };
  const near = (counts: number[], spot: number) => {
    const highest = Math.max(...counts);
    const [first, ...rest] = counts
      .flatMap((count, at) => (count > highest * 0.5 && Math.abs(at - spot) < 12 ? [at] : []))
      .sort((a, b) => a - b);
    return first === undefined ? Number.NaN : (first + (rest.at(-1) ?? first)) / 2;
  };
  return { mark, cross: { x: near(columns, mark.x), y: near(rows, mark.y) } };
}
async function together(page: Page, when: string) {
  const { mark, cross } = await measure(page);
  expect(Math.abs(mark.x - cross.x), `${when}, to the side`).toBeLessThan(2.5);
  expect(Math.abs(mark.y - cross.y), `${when}, up or down`).toBeLessThan(2.5);
  return { mark, cross };
}
const freeze = (page: Page, on: boolean) =>
  page.evaluate((is) => (window as unknown as { freezeMap(on: boolean): void }).freezeMap(is), on);

test("a mark stays on its spot while the reader moves the map", async ({ page }) => {
  test.slow();
  await freezable(page);
  await open(page, `show=places&${closer}`);
  const { mark: start } = await together(page, "at first");
  const box = (await map(page).boundingBox())!;
  const [x, y] = [box.x + 300, box.y + box.height - 120];
  await page.mouse.move(x, y);
  await page.mouse.down();
  for (let step = 1; step <= 5; step++) {
    await page.mouse.move(x + step * 31, y - step * 23);
    await page.waitForTimeout(40);
    await freeze(page, true);
    await together(page, `${step * 31} px along a drag`);
    await freeze(page, false);
  }
  await page.mouse.up();
  const { mark: end } = await together(page, "after the drag");
  expect(end.x - start.x).toBeCloseTo(155, -1);
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  for (let step = 0; step < 3; step++) {
    await page.mouse.wheel(0, -60);
    await page.waitForTimeout(60);
    await together(page, `after ${step + 1} turns of the wheel`);
  }
});

test("a mark opens without moving the map, and the address keeps it", async ({ page }) => {
  await open(page, `show=places&${closer}`);
  const before = await together(page, "before");
  await map(page).click({ position: before.mark });
  await expect(panel(page).getByRole("heading", { level: 2 })).toHaveText(crossing.name);
  await page.waitForTimeout(600);
  const after = await together(page, "after");
  expect(Math.hypot(after.cross.x - before.cross.x, after.cross.y - before.cross.y)).toBeLessThan(
    1,
  );
  await expect(page).toHaveURL(/mark=places/);
  await page.reload();
  await expect(panel(page).getByRole("heading", { level: 2 })).toHaveText(crossing.name);
  await page.keyboard.press("Escape");
  await expect(panel(page).getByRole("heading", { level: 2 })).toHaveCount(0);
  await expect(page).not.toHaveURL(/mark=/);
});

test("an arrow leads to a selected mark that is out of sight", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const id = `places/${crossing.address}`;
  await open(page, `at=${crossing.centre.x},${crossing.centre.z - 600},1&mark=${id}`);
  const arrow = page.getByRole("button", { name: `Show ${crossing.name} on the map` });
  await arrow.click();
  await expect(arrow).toHaveCount(0);
  const { mark } = await together(page, "after the arrow");
  const [over, all] = [await panel(page).boundingBox(), await map(page).boundingBox()];
  expect(mark.y).toBeLessThan(over!.y - all!.y);
});

test("kinds come with one tap, and the address and a reload keep them", async ({ page }) => {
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

test("a phone starts with fewer kinds", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page);
  await expect(kind(page, "Quests")).toHaveAttribute("aria-pressed", "true");
  await expect(kind(page, "Shops")).toHaveAttribute("aria-pressed", "false");
});

test("a search shows where to get an item, and the address keeps it", async ({ page }) => {
  for (const size of [
    { width: 1280, height: 800 },
    { width: 390, height: 844 },
  ]) {
    await page.setViewportSize(size);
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
  }
});

test("the list names the marks in view for the keyboard", async ({ page }) => {
  await open(page, `show=places&${closer}`);
  await page.getByRole("button", { name: "List of the marks in view" }).press("Enter");
  const row = panel(page).getByRole("button", { name: crossing.name });
  await row.press("Enter");
  await expect(panel(page).getByRole("heading", { level: 2 })).toHaveText(crossing.name);
});

test("unconfirmed marks show on demand and say why", async ({ page }) => {
  const lost = places.outdoors.find(({ unconfirmed }) => unconfirmed)!;
  const query = `show=places&at=${lost.centre.x},${lost.centre.z},1`;
  await open(page, query);
  // The view keeps to the map, so the spot isn't quite in the middle.
  const box = (await map(page).boundingBox())!;
  const [x, y] = new URL(page.url()).searchParams.get("at")!.split(",").map(Number);
  const middle = {
    position: {
      x: box.width / 2 + (lost.centre.x - x!) * 2,
      y: box.height / 2 - (lost.centre.z - y!) * 2,
    },
  };
  await map(page).click(middle);
  await expect(panel(page).getByRole("heading")).toHaveCount(0);
  await page.getByRole("button", { name: /^\??1 unconfirmed$/ }).click();
  await expect(page).toHaveURL(/unconfirmed=1/);
  await page.waitForTimeout(500);
  await map(page).click(middle);
  await expect(panel(page)).toContainText(lost.name);
  await expect(panel(page)).toContainText(lost.unconfirmed!);
});

test("the map can't be lost, and one button shows all of it", async ({ page }) => {
  await open(page, closer);
  const box = (await map(page).boundingBox())!;
  for (let time = 0; time < 5; time++) {
    await page.mouse.move(box.x + 200, box.y + box.height - 100);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width - 60, box.y + 90, { steps: 4 });
    await page.mouse.up();
  }
  const share = async () => {
    const { width, height, like } = await pixels(page);
    let count = 0;
    for (let y = 0; y < height; y += 4)
      for (let x = 0; x < width; x += 4) count += Number(like(x, y, ground));
    return (count * 16) / (width * height);
  };
  expect(await share()).toBeGreaterThan(0.05);
  await page.getByRole("button", { name: "Show the whole map" }).click();
  await expect(page).not.toHaveURL(/at=/);
  await expect.poll(share).toBeGreaterThan(0.1);
});

test.describe("without scripts", () => {
  test.use({ javaScriptEnabled: false });
  test("the map is a list", async ({ page }) => {
    await page.goto("/map");
    await expect(page.getByRole("listitem").filter({ hasText: crossing.name })).not.toHaveCount(0);
  });
});
