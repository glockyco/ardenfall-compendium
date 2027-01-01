import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Locator, type Page } from "@playwright/test";
import type { ItemDocument } from "../../pipeline/src/publish/document.ts";
import { fullUrl } from "../playwright.config.ts";
import { forNewcomer } from "./newcomer.ts";
import { everywhere } from "./support.ts";

/** A page with links to things in its texts. */
const path = `${fullUrl}/quests/between-a-rock-and-a-hard-place`;
const card = (page: Page) => page.getByRole("tooltip");
/** The links in the texts of a page that lead to a thing and stand open. */
const links = (page: Page) =>
  page.locator('main :is(p, dd) a:is([href^="/items/"], [href^="/people/"], [href^="/places/"]):not([href*="/kinds/"])').filter({ visible: true }); // prettier-ignore
/** Puts the mouse on a link and leaves it there until its card is open. A page doesn't listen from its first moment on. */
async function rest(link: Locator) {
  const page = link.page();
  await link.scrollIntoViewIfNeeded();
  await expect(async () => {
    await page.mouse.move(2, 300);
    await link.hover();
    await expect(card(page)).toBeVisible({ timeout: 2000 });
  }).toPass();
}
interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}
/** Browsers round where something lies, so two edges at the same place can differ a little. */
const isApart = (a: Rect, b: Rect) => a.x > b.x + b.width - 0.5 || a.x + a.width < b.x + 0.5 || a.y > b.y + b.height - 0.5 || a.y + a.height < b.y + 0.5; // prettier-ignore
const boxOf = async (part: Locator) => (await part.boundingBox())!;

/**
 * From here on, time passes on the page only in `later`. A slow computer then can't turn a crossing into a rest, and what
 * must not happen gets its time without a wait. The page needs `page.clock.install()` before it opens.
 */
const stopClock = async (page: Page) =>
  page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1000);
/** Longer than a card takes to open or to leave. */
const later = (page: Page) => page.clock.runFor(400);

test(
  "a card opens beside its link, stays under the mouse and goes with it",
  everywhere,
  async ({ page }) => {
    await page.clock.install();
    await page.goto(path);
    const link = links(page).first();
    await rest(link);
    await stopClock(page);
    await expect(link).toHaveAttribute("aria-describedby", "tip");
    const box = await boxOf(card(page));
    expect(isApart(box, await boxOf(link))).toBe(true);
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 10 });
    await later(page);
    await expect(card(page)).toBeVisible();
    await page.mouse.move(2, 300);
    await later(page);
    await expect(card(page)).toBeHidden();
    await expect(link).not.toHaveAttribute("aria-describedby");
  },
);

test("a mouse that only crosses a link opens nothing", async ({ page }) => {
  await page.clock.install();
  await page.goto(path);
  const link = links(page).first();
  // Its card is loaded now, so nothing but the short stay keeps it closed.
  await rest(link);
  await page.mouse.move(2, 300);
  await expect(card(page)).toBeHidden();
  await stopClock(page);
  const { x, y, width, height } = await boxOf(link);
  await page.evaluate(() => {
    const tip = document.querySelector("#tip")!;
    tip.addEventListener("beforetoggle", () => (document.body.dataset.opened = "yes"));
  });
  for (let at = x - 40; at < x + width + 40; at += 8) {
    await page.mouse.move(at, y + height / 2);
    await page.clock.runFor(16);
  }
  await later(page);
  await expect(page.locator("body")).not.toHaveAttribute("data-opened");
});

test("Escape closes a card alone, and it stays closed until the mouse comes back", async ({
  page,
}) => {
  await page.clock.install();
  await page.goto(path);
  const link = links(page).first();
  await rest(link);
  await page.keyboard.press("Escape");
  await expect(card(page)).toBeHidden();
  const { x, y, height } = await boxOf(link);
  await page.mouse.move(x + 8, y + height / 2, { steps: 3 });
  await later(page);
  await expect(card(page)).toBeHidden();
  await rest(link);
});

test("the keyboard opens a card and leaves it, also when the page scrolls to the link", async ({
  page,
}) => {
  await page.goto(path);
  // The page listens once a card has opened. Before that, it would look for the focus only at its start.
  await rest(links(page).first());
  await page.mouse.move(2, 300);
  await expect(card(page)).toBeHidden();
  const link = links(page).last();
  await expect(link).not.toBeInViewport();
  await page.keyboard.press("Tab");
  await link.focus();
  await expect(card(page)).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(link).not.toHaveAttribute("aria-describedby");
});

test("a link to a version shows the card of that version", async ({ page }) => {
  const file = join(import.meta.dirname, "full/documents/items/draught-of-gloamlight.json");
  const { versions } = JSON.parse(readFileSync(file, "utf8")) as ItemDocument;
  const [lesser, greater] = versions.map(({ name, facts }) => ({ name, restored: /\d+/.exec(forNewcomer(facts.effects[0]!))![0] })); // prettier-ignore
  await page.goto(`${fullUrl}/people/merla-thistlewick`);
  await rest(page.getByRole("link", { name: greater!.name, exact: true }));
  await expect(card(page)).toContainText(greater!.name);
  await expect(card(page)).toContainText(greater!.restored);
  await expect(card(page)).not.toContainText(lesser!.restored);
});

test("a picture in a list has a card that leaves all of it in view", async ({ page }) => {
  await page.goto(`${fullUrl}/creatures`);
  const picture = page.getByRole("main").getByRole("listitem").filter({ has: page.locator('a[href^="/creatures/"]') }).first(); // prettier-ignore
  await rest(picture);
  await expect(card(page)).toContainText(await picture.getByRole("link").innerText());
  expect(isApart(await boxOf(picture), await boxOf(card(page)))).toBe(true);
});

test("a card in a table leaves the numbers of its row in view", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto(`${fullUrl}/items/kinds/weapons`);
  const row = page.getByRole("row").filter({ has: page.getByRole("cell") }).nth(2); // prettier-ignore
  await rest(row.getByRole("cell").getByRole("link").first());
  expect(isApart(await boxOf(row), await boxOf(card(page)))).toBe(true);
});

test("the arrow keys show the card of a result, and typing takes it away", async ({ page }) => {
  await page.clock.install();
  await page.goto(`${fullUrl}/about`);
  await page.keyboard.press("/");
  const search = page.getByRole("dialog", { name: "Search" });
  const field = search.getByRole("combobox");
  await field.fill("gloa");
  const second = search.getByRole("option").nth(1);
  await expect(second).toBeVisible();
  await page.keyboard.press("ArrowDown");
  await expect(card(page)).toContainText(await second.locator("strong").innerText());
  await expect(field).toBeFocused();
  expect(isApart(await boxOf(field), await boxOf(card(page)))).toBe(true);
  await page.keyboard.type("m");
  await expect(card(page)).toBeHidden();
  await later(page);
  await expect(card(page)).toBeHidden();
  await expect(field).toHaveValue("gloam");
});

test("a card tells a screen reader its name only when the link has not just said it", async ({
  page,
}) => {
  await page.clock.install();
  await page.goto(path);
  const seen = new Set<boolean>();
  for (const link of await links(page).all()) {
    await rest(link);
    const name = await card(page).locator(".name").innerText();
    const isSaid = (await link.innerText()).includes(name);
    if (seen.has(isSaid)) continue;
    seen.add(isSaid);
    const kind = await card(page).locator(".soft").first().innerText();
    const begin = RegExp.escape(isSaid ? kind : name);
    await expect(link).toHaveAccessibleDescription(new RegExp(`^${begin}`));
    if (seen.size === 2) break;
  }
  expect(seen.size).toBe(2);
});
