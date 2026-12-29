// The map of a cave shows the entrance by which the reader came. It needs an invented cave with several.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, type Page } from "@playwright/test";
import type { PlaceDocument, PlacesDocument } from "../../pipeline/src/publish/document.ts";
import { fullUrl } from "../playwright.config.ts";
import { mapTest } from "./support.ts";

mapTest.use({ baseURL: fullUrl });

const documents = join(import.meta.dirname, "full/documents");
const read = <T>(file: string) => JSON.parse(readFileSync(join(documents, file), "utf8")) as T;
const cave = read<PlacesDocument>("places.json").interiors.find(({ entrances }) => entrances.length > 1)!; // prettier-ignore
const { ways } = read<PlaceDocument>(`places/${cave.address}.json`);
/** Each entrance with its mark on the world map and the name of the way out that it leads to. */
const entrances = cave.entrances.map(({ spot }, at) => ({
  mark: `interiors/${cave.address}${at === 0 ? "" : `/${at + 1}`}`,
  exit: ways.find(({ there }) => there.map === "world" && there.x === spot.x && there.z === spot.z)!.to.name, // prettier-ignore
}));
const [first, second] = entrances as [(typeof entrances)[number], (typeof entrances)[number]];

const world = (page: Page) => page.getByRole("application", { name: "Map of Ardenfall" });
const inside = (page: Page) => page.getByRole("application", { name: `Map of ${cave.name}` });
const enteredBy = (exit: string) => new RegExp(`You enter here: ${exit}\\.`);
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
async function open(page: Page, query: string) {
  await page.goto(`/map?${query}`);
  await expect(page.locator(".pane.ready")).toBeVisible();
}
async function goIn(page: Page, mark: string) {
  await open(page, `mark=${mark}`);
  await button(page, `Map of ${cave.name}`).press("Enter");
  await expect(inside(page)).toBeFocused();
}

mapTest("a cave keeps the entrance on a reload, back and forward", async ({ page }) => {
  const { mark, exit } = first;
  await goIn(page, mark);
  await expect(inside(page)).toHaveAccessibleName(enteredBy(exit));
  await page.reload();
  await expect(inside(page)).toHaveAccessibleName(enteredBy(exit));
  await page.goBack();
  await expect(world(page)).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`mark=${mark}$`));
  await page.goForward();
  await expect(inside(page)).toHaveAccessibleName(enteredBy(exit));
});

// Someone else opens the copied address, without a way that lies behind them.
mapTest("the address of a cave holds the entrance, and leads back to it", async ({ page }) => {
  const { mark, exit } = second;
  await goIn(page, mark);
  const copied = page.url();
  await page.goto("/about");
  await page.goto(copied);
  await expect(inside(page)).toHaveAccessibleName(enteredBy(exit));
  await expect(page.locator(".pane.ready")).toBeVisible();
  await button(page, "World map").click();
  await expect(world(page)).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`mark=${mark}(?:&|$)`));
});
mapTest("another way out of a cave leads to its own entrance", async ({ page }) => {
  await goIn(page, first.mark);
  await button(page, "List of the marks in view").click();
  const panel = page.locator(".panel");
  await panel.getByRole("button", { name: second.exit }).first().click();
  await expect(panel).not.toContainText("You enter here.");
  await button(page, "Show on the world map").click();
  await expect(world(page)).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`mark=${second.mark}(?:&|$)`));
});

mapTest("a cave that opens by its name marks no entrance", async ({ page }) => {
  await open(page, "");
  await page.getByRole("combobox", { name: "Search the map" }).fill(cave.name);
  await page.getByRole("option").filter({ hasText: cave.name }).first().click();
  await expect(inside(page)).toBeVisible();
  await expect(inside(page)).not.toHaveAccessibleName(/You enter here/);
  await expect(page).not.toHaveURL(/from=/);
});
