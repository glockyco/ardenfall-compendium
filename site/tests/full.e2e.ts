// The full compendium, built from the invented documents in tests/full by playwright.config.ts.
import { execFile } from "node:child_process";
import { readdir } from "node:fs/promises";
import { join } from "node:path";
import { promisify } from "node:util";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { fullBuild, fullUrl } from "../playwright.config.ts";
import { leaks } from "../scripts/leaks.ts";

test.use({ baseURL: fullUrl });

const site = join(import.meta.dirname, "..");
const documents = join(site, "tests/full/documents");
const potion = "/items/draught-of-gloamlight";
const itemPages = [
  "/items",
  potion,
  `${potion}/all`,
  "/items/gloamgate-key",
  "/items/hat-of-the-moot",
  "/items/quibblewort",
  "/items/the-ledger-of-snorfblatts",
];
const table = (page: Page) => page.getByRole("table", { name: /Where to get/ });
const versions = (page: Page) =>
  page.getByRole("heading", { level: 2, name: /Draught of Gloamlight/ });
const mapNumbers = (page: Page) => page.getByRole("region", { name: "Map" }).locator(".map-number");

test("the public build shows nothing of the documents, and the check would notice", async () => {
  expect(await leaks(join(site, "build"), documents)).toEqual([]);
  const found = (await leaks(join(site, fullBuild), documents)).join("\n");
  for (const trace of ["is a page", "is a picture", "names Gloamgate Key", "links to"])
    expect(found).toContain(trace);
});

test("the full build stops without its folders", async () => {
  const run = promisify(execFile);
  const build = (...folders: string[]) =>
    run("bun", ["scripts/build-full.ts", ...folders], { cwd: site });
  await expect(build("tests/no-such-folder", "tests/full/images")).rejects.toThrow("no folder");
  await expect(build("tests/full/documents", "tests/no-such-folder")).rejects.toThrow("no folder");
  await expect(build("tests/full/documents")).rejects.toThrow("usage");
});

test("every page of the full build keeps search engines away", async ({ page }) => {
  const files = await readdir(join(site, fullBuild), { recursive: true });
  const pages = files.filter((file) => file.endsWith(".html"));
  expect(pages.length).toBeGreaterThan(itemPages.length);
  for (const file of pages) {
    const response = await page.goto(`/${file.replace(/(index)?\.html$/, "")}`);
    await expect(page.locator('meta[name="robots"]'), file).toHaveAttribute("content", "noindex");
    expect(response?.headers()["x-robots-tag"], file).toBe("noindex");
  }
});

test("a reader picks a version and sees its sources", async ({ page }) => {
  await page.goto(potion);
  await expect(versions(page)).toHaveText("Lesser Draught of Gloamlight");
  await page
    .getByRole("navigation", { name: "Versions" })
    .getByRole("link", { name: /^Greater/ })
    .click();
  await expect(versions(page)).toHaveText("Greater Draught of Gloamlight");
  await expect(table(page).getByRole("row")).toHaveCount(2);
  await expect(mapNumbers(page)).toHaveText(["1"]);
  await page.reload();
  await expect(versions(page)).toHaveText("Greater Draught of Gloamlight");
});

test("a page opens with the first version that a player can get", async ({ page }) => {
  await page.goto("/items/hat-of-the-moot");
  await expect(page.getByRole("heading", { level: 2, name: /Moot/ })).toHaveText(
    "Greater Hat of the Moot",
  );
  const lesser = page.getByRole("link", { name: /^Lesser/ });
  await expect(lesser).toContainText("No known source");
  await lesser.click();
  await expect(page.getByText("We found no way to get this")).toBeVisible();
});

test("a long list opens in place and says how much it left out", async ({ page }) => {
  await page.goto(potion);
  await expect(table(page).getByText("best 4 of 12")).toBeVisible();
  await expect(table(page).getByRole("cell", { name: "Invented Hollow 11" })).toHaveCount(0);
  await page.getByRole("link", { name: "Show all 18 sources" }).click();
  await expect(table(page).getByRole("cell", { name: "Invented Hollow 11" })).toBeVisible();
  await expect(table(page).getByText("best 4 of 12")).toHaveCount(0);
  expect(new URL(page.url()).pathname).toBe(potion);
});

test("a row says what the source costs the reader", async ({ page }) => {
  await page.goto(potion);
  const row = (name: string) => table(page).getByRole("row").filter({ hasText: name });
  await expect(row("Quaggy End").first()).toContainText("Theft");
  await expect(row("Merla Thistlewick")).toContainText("Always in stock");
  await expect(row("Odo Pennywhistle")).toContainText("In stock on 44% of days");
  await expect(row("Invented Hollow 1")).toContainText("Gloamgate Key or lockpick: Hard");
  await expect(row("Invented Hollow 0")).toContainText("60%");
  await expect(row("Invented Hollow 0")).toContainText("1 in 50 to 1 in 20 each");
});

test("an item without a source says so and shows no map", async ({ page }) => {
  await page.goto("/items/quibblewort");
  await expect(page.getByText("We found no way to get this")).toBeVisible();
  await expect(page.getByRole("region", { name: "Map" })).toHaveCount(0);
});

test("the numbers of the table and of the map lead to each other", async ({ page }) => {
  await page.goto(potion);
  await mapNumbers(page).first().waitFor();
  const inTable = await table(page).getByRole("button").allTextContents();
  const unique = [...new Set(inTable.map((text) => text.trim()))].sort();
  expect((await mapNumbers(page).allTextContents()).sort()).toEqual(unique);
  await table(page).getByRole("button", { name: "4, show on map" }).first().press("Enter");
  await expect(page.getByRole("button", { name: /^4: Invented Hollow 0/ })).toHaveClass(/picked/);
  await page.getByRole("button", { name: /^5: Invented Hollow 1/ }).press("Enter");
  await expect(table(page).getByRole("button", { name: "5, show on map" })).toBeFocused();
});

test("no number or name on the map covers another", async ({ page }) => {
  for (const width of [320, 390, 768, 1280, 1920]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto(potion);
    await page.getByRole("region", { name: "Map" }).scrollIntoViewIfNeeded();
    await mapNumbers(page).first().waitFor();
    for (const press of ["", "Zoom out", "Zoom out", "Zoom in", "Zoom in", "Zoom in"]) {
      const button = page.getByRole("button", { name: press });
      if (press && (await button.isEnabled())) await button.press("Enter");
      const covered = () =>
        page.locator(".map-number, .map-name").evaluateAll((marks) => {
          const boxes = marks
            .filter((mark) => getComputedStyle(mark).visibility === "visible")
            .map((mark) => ({ mark, box: mark.getBoundingClientRect() }));
          return boxes.flatMap(({ mark, box }, index) =>
            boxes.slice(index + 1).flatMap(({ mark: other, box: next }) => {
              const round = mark.matches("button") && other.matches("button");
              const apart = Math.hypot(box.x - next.x, box.y - next.y);
              const free = round
                ? apart >= box.width - 0.5
                : box.right <= next.left ||
                  next.right <= box.left ||
                  box.bottom <= next.top ||
                  next.bottom <= box.top;
              return free ? [] : [`${mark.textContent} and ${other.textContent}`];
            }),
          );
        });
      await expect.poll(covered, `${press} at ${width} px`).toEqual([]);
    }
  }
});

test("item pages have no accessibility faults and fit every width", async ({ page }) => {
  for (const path of itemPages) {
    for (const width of [320, 390, 768, 1024, 1920]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(path);
      await page.evaluate(() =>
        document.querySelectorAll("details").forEach((part) => (part.open = true)),
      );
      const over = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(over, `${path} at ${width} px`).toBe(0);
    }
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(
      violations.map(({ id, nodes }) => [id, nodes[0]?.html]),
      path,
    ).toEqual([]);
  }
});

test.describe("without scripts", () => {
  test.use({ javaScriptEnabled: false });

  test("every version and every source can be read", async ({ page }) => {
    await page.goto(potion);
    await expect(versions(page)).toHaveCount(2);
    await page.goto(`${potion}/all`);
    await expect(page.getByRole("cell", { name: "Invented Hollow 11" })).toBeVisible();
  });
});
