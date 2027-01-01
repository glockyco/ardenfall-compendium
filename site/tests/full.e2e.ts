// The full compendium, built from the invented documents in tests/full.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { fullUrl } from "../playwright.config.ts";
import type { ItemDocument } from "../../pipeline/src/publish/document.ts";
import { reached } from "../src/lib/full/character/steps.ts";
import { damageOf, perSecondOf } from "../src/lib/full/shots.ts";
import { pixelsNear } from "./drawn.ts";
import { forNewcomer, newcomer } from "./newcomer.ts";
import { everywhere, mapTest, waysOn } from "./support.ts";

test.use({ baseURL: fullUrl });

const potion = "/items/draught-of-gloamlight";
const draught = JSON.parse(
  readFileSync(join(import.meta.dirname, "full/documents", `${potion}.json`), "utf8"),
) as ItemDocument;
const source = (page: Page, name: string) =>
  waysOn(page).getByRole("listitem").filter({ hasText: name, visible: true });

/** The version in the table of an item, by its whole name. */
const version = (page: Page, name: string) =>
  page.getByRole("table").getByRole("rowheader").getByRole("link", { name });

test("a reader compares the versions, picks one and sees where it is", async ({ page }) => {
  await page.goto(potion);
  await expect(version(page, "Lesser")).toHaveAttribute("aria-current", "true");
  const greater = draught.versions.find(({ label }) => label === "Greater")!;
  const [restored] = /\d+/.exec(forNewcomer(greater.facts.effects[0]!))!;
  await expect(page.getByRole("row", { name: "Greater" })).toContainText(restored);
  await expect(source(page, "Merla Thistlewick")).toBeVisible();
  await version(page, "Greater").click();
  await expect(waysOn(page).getByRole("listitem")).toHaveCount(1);
  await expect(source(page, "Quaggy End")).toContainText("Crate");
  await expect(source(page, "Quaggy End")).toBeInViewport();
  await page.reload();
  await expect(version(page, "Greater")).toHaveAttribute("aria-current", "true");
  await expect(source(page, "Merla Thistlewick")).toHaveCount(0);
});

test("the rest of the sources unfolds in place", async ({ page }) => {
  await page.goto(potion);
  // A place that always has it stays in view beside the chests, which are one row.
  await expect(source(page, "Zorbleton Cellar").first()).toBeVisible();
  await expect(source(page, "Invented Hollow").first()).toBeVisible();
  const rows = waysOn(page).getByRole("listitem").filter({ visible: true });
  const few = await rows.count();
  await page.getByText(/^\d+ more$/).click();
  await expect.poll(() => rows.count()).toBeGreaterThan(few);
});

mapTest(
  "the sources and the marks of the map lead to each other, also by key",
  async ({ page }) => {
    await page.goto("/items/gander-axe");
    const map = page.getByRole("region", { name: "Map" });
    await map.getByRole("button", { name: "Zoom in" }).waitFor();
    const mark = page.getByRole("button", { name: "Map: Quaggy End" });
    // The only mark lies in the middle of the map, a bit left of the buttons.
    const frame = map.locator(".live");
    await frame.scrollIntoViewIfNeeded();
    const box = (await frame.boundingBox())!;
    const spot = { x: box.width / 2 - 21, y: box.height / 2 };
    const ring = () => pixelsNear(frame, "--ink", spot);
    const row = page.getByRole("listitem").filter({ has: mark });
    const ground = () => row.evaluate((node) => getComputedStyle(node, "::before").backgroundColor);
    const plain = await ground();
    // Pointing at one lights the other.
    expect(await ring()).toBe(0);
    await row.hover();
    await expect.poll(ring).toBeGreaterThan(50);
    await page.mouse.move(box.x + 30, box.y + 30);
    await expect.poll(ring).toBe(0);
    await expect.poll(ground).toBe(plain);
    await page.mouse.move(box.x + spot.x, box.y + spot.y);
    await expect.poll(ground).not.toBe(plain);
    await page.mouse.move(box.x + 30, box.y + 30);
    await page.keyboard.press("Tab");
    await mark.focus();
    await expect.poll(ring).toBeGreaterThan(50);

    await mark.press("Enter");
    await expect(mark).toHaveAttribute("aria-pressed", "true");
    await mark.press("Enter");
    await expect(mark).toHaveAttribute("aria-pressed", "false");
    await page.mouse.click(box.x + spot.x, box.y + spot.y);
    await expect(mark).toHaveAttribute("aria-pressed", "true");
    await expect(mark).toBeFocused();
    // A press on the ground beside it is mostly a slip.
    await page.mouse.click(box.x + 30, box.y + 30);
    await expect(mark).toHaveAttribute("aria-pressed", "true");
  },
);

/** The names in a list. The line below a name can link a skill. */
const rows = (page: Page) =>
  page.getByRole("table").getByRole("rowheader").locator('a[href^="/items/"]');

const folder = join(import.meta.dirname, "full/documents/items");
/** Every version of the weapons that a player can get, from the one that does the most damage for a new character. */
const versions = readdirSync(folder)
  .map((file) => JSON.parse(readFileSync(join(folder, file), "utf8")) as ItemDocument)
  .flatMap(({ address, obtainable, versions }) =>
    versions.flatMap(({ name, facts }) => {
      const damage = damageOf(facts);
      const { scale, weight } = facts;
      if (damage === null || !obtainable) return [];
      const own = (number: number) => Number(reached(number, scale, newcomer));
      return [{ name, address, weight, damage: own(damage), perSecond: own(perSecondOf(facts) ?? 0) }]; // prettier-ignore
    }),
  )
  .toSorted((a, b) => b.damage - a.damage);
const onceEach = (all: typeof versions) =>
  all.filter(({ address }, at) => all.findIndex((other) => other.address === address) === at);
/** Each weapon in its strongest version, and in its weakest one from the lowest damage on. */
const weapons = onceEach(versions);
const weakest = onceEach(versions.toSorted((a, b) => a.damage - b.damage));

test("a list has the numbers of the item's page, and both follow the reader's character", async ({
  page,
}) => {
  const [best] = weapons;
  const onPage = page.getByRole("definition").first();
  // The damage per second stands before it.
  const inList = page.getByRole("row", { name: best!.name }).getByRole("cell").nth(1);
  await page.goto("/items/kinds/weapons");
  await expect(inList).toContainText(`${best!.damage}`);
  await page.getByText("Change", { exact: true }).click();
  await expect(page.getByRole("spinbutton").first()).toBeVisible();
  for (const field of await page.getByRole("spinbutton").all()) {
    await field.fill("100");
    await field.press("Tab");
  }
  await expect(inList).not.toContainText(`${best!.damage}`);
  const grown = /[\d.]+/.exec(await inList.innerText())![0];
  await page.goto(`/items/${best!.address}`);
  await expect(onPage).toHaveText(grown);
});

test("a list opens with the strongest things that a player can get", async ({ page }) => {
  const [fastest] = versions.toSorted((a, b) => b.perSecond - a.perSecond);
  await page.goto("/items/kinds/weapons");
  await expect(rows(page).first()).toHaveText(fastest!.name);
  await expect(rows(page)).toHaveCount(weapons.length);
  await page.getByRole("button", { name: "Show 1 more that you can't get" }).click();
  await expect(rows(page)).toHaveCount(weapons.length + 1);
  const row = page.getByRole("row", { name: "Dream Glaive" });
  await expect(row).toContainText("You can't get it.");
  await expect(page.getByRole("columnheader", { name: "Damage per second" })).toHaveAttribute(
    "aria-sort",
    "descending",
  );
});

test("the keyboard sorts and filters a list, and the address keeps both", async ({ page }) => {
  await page.goto("/items/kinds/weapons");
  // A press by key doesn't wait until the script runs, as a click does.
  const byDamage = page.getByRole("button", { name: "Damage", exact: true });
  await expect(byDamage).toBeEnabled();
  await byDamage.press("Enter");
  await expect(rows(page).first()).toHaveText(weapons[0]!.name);
  await byDamage.press("Enter");
  await expect(rows(page).first()).toHaveText(weakest[0]!.name);
  await expect(rows(page).last()).toHaveText(weakest.at(-1)!.name);
  await page.getByRole("combobox", { name: "Kind" }).selectOption("Shortbow");
  await expect(rows(page)).toHaveText(["Willow Shortbow", "Teasel Shortbow"]);
  await page.getByLabel("Name or effect").fill("teas");
  await expect(rows(page)).toHaveText(["Teasel Shortbow"]);
  await expect(page).toHaveURL(/\?q=teas&type=Shortbow&sort=damage$/);
  await page.reload();
  await expect(rows(page)).toHaveText(["Teasel Shortbow"]);
  await page.getByRole("button", { name: "Clear filters" }).press("Enter");
  await expect(rows(page)).toHaveCount(weapons.length);
  await expect(page).toHaveURL(/weapons\?sort=damage$/);
  // The name of a version finds that version.
  await page.getByLabel("Name or effect").fill("hurried");
  await expect(rows(page)).toHaveText(["Hurried Moorhen Sabre"]);
  // The button says that the list has something of this name, but nothing that a player can get.
  await page.getByLabel("Name or effect").fill("dream glaive");
  await page.getByRole("button", { name: "Show 1 more that you can't get" }).press("Enter");
  await expect(rows(page)).toHaveText(["Dream Glaive"]);
});

test("a filter for one way to get things shows that way in each row", async ({ page }) => {
  const seller = draught.versions[0]!.sources.find(({ kind }) => kind === "shop")!.from!;
  const row = page.getByRole("row", { name: draught.name });
  await page.goto("/items/kinds/potions");
  await expect(row).not.toContainText(seller);
  await page.goto("/items/kinds/potions?from=From+merchants");
  await expect(row).toContainText(seller);
});

test("a phone sorts a list above its rows and says there which number they show", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/items/kinds/weapons");
  await expect(page.getByRole("columnheader", { name: "Damage per second" })).toBeInViewport();
  await page.getByLabel("Sort by").selectOption("Weight, lowest first");
  const [lightest] = weapons.toSorted((a, b) => a.weight - b.weight);
  await expect(rows(page).first()).toHaveText(lightest!.name);
  const row = page.getByRole("row", { name: lightest!.name });
  await expect(row.getByText(`${lightest!.weight}`, { exact: true })).toBeVisible();
  // The rows show bare numbers, so far down the list too the head has to say what they are.
  await rows(page).last().scrollIntoViewIfNeeded();
  await expect(page.getByRole("columnheader", { name: "Weight", exact: true })).toBeInViewport();
  await expect(page.getByRole("columnheader", { name: "Damage per second" })).toBeHidden();
});

const search = (page: Page) => page.getByRole("dialog", { name: "Search" });
const first = (page: Page) => search(page).getByRole("option").first();

test("a key opens the search, which finds a name in spite of typos", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Search", exact: true })).toBeVisible();
  await page.keyboard.press("/");
  const field = search(page).getByRole("combobox");
  await expect(field).toBeFocused();
  await field.fill("draugt gloamlihgt");
  await expect(first(page).locator("strong")).toHaveText("Draught of Gloamlight");
  await expect(first(page)).toHaveAttribute("href", potion);
});

test("a press opens the menu, and its pictures load only then", everywhere, async ({ page }) => {
  const asked: string[] = [];
  page.on("request", (request) => asked.push(new URL(request.url()).pathname));
  await page.goto("/people");
  const menu = page.getByRole("navigation", { name: "Site" });
  const world = menu.locator("summary").filter({ hasText: "World" });
  const places = menu.getByRole("link", { name: "Places" });
  await world.hover();
  await expect(places).toBeHidden();
  expect(asked.filter((path) => path.startsWith("/photos/menu/"))).toEqual([]);

  await world.press("Enter");
  await expect(places).toBeVisible();
  await expect.poll(() => asked.some((path) => path.startsWith("/photos/menu/"))).toBe(true);
  await expect(menu.getByRole("link", { name: "People" })).toHaveAttribute("aria-current", "page");
  // The menu opens before the scripts of the page run, and the key works only then.
  await expect(async () => {
    await page.keyboard.press("Escape");
    await expect(places).toBeHidden({ timeout: 1000 });
  }).toPass();
  await expect(world).toBeFocused();

  // Only one is open at a time, and following a link closes it.
  await world.click();
  await menu.locator("summary").filter({ hasText: "Items" }).click();
  await expect(places).toBeHidden();
  await menu.getByRole("link", { name: "All items" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Items");
  await expect(menu.getByRole("link", { name: "All items" })).toBeHidden();
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test(
    "the menu leads on, and a search result opens the page at its version",
    everywhere,
    async ({ page }) => {
      await page.goto("/people");
      const menu = page.getByRole("navigation", { name: "Site" });
      await menu.getByText("Menu").click();
      await expect(menu.getByRole("link", { name: "Creatures" })).toBeVisible();
      const { violations } = await new AxeBuilder({ page }).include("header").analyze();
      expect(violations.map(({ id, nodes }) => [id, nodes.map(({ html }) => html)])).toEqual([]);
      await menu.getByRole("link", { name: "Creatures" }).click();
      await expect(page.getByRole("heading", { level: 1 })).toHaveText("Creatures");

      const searchFor = async (query: string) => {
        await page.getByRole("button", { name: "Search", exact: true }).click();
        await search(page).getByRole("combobox").fill(query);
        await first(page).click();
        await expect(search(page)).toBeHidden();
      };
      await searchFor("greater gloamlight");
      await expect(version(page, "Greater")).toHaveAttribute("aria-current", "true");
      // Also from the page that is open already.
      await searchFor("lesser gloamlight");
      await expect(version(page, "Lesser")).toHaveAttribute("aria-current", "true");
      // Another item must not keep the version that was open here.
      await searchFor("gloamgate");
      await expect(page.getByRole("heading", { level: 1 })).toHaveText("Gloamgate Key");
      await expect(source(page, "Snorfblatt")).toContainText("Zorbleton Cellar");
    },
  );
});

test("the arrows move through the results of a search", async ({ page }) => {
  await page.goto(potion);
  await page.getByRole("button", { name: "Search" }).press("Enter");
  const field = search(page).getByRole("combobox");
  await field.fill("moorhen");
  await field.fill("the");
  await field.fill("gloam");
  const results = search(page).getByRole("option");
  await expect(results.filter({ hasText: "Gloamgate Key" })).toBeVisible();
  const count = await results.count();
  expect(count).toBeGreaterThan(1);
  for (let at = 1; at < count; at++) {
    await field.press("ArrowDown");
    await expect(results.nth(at)).toHaveAttribute("aria-selected", "true");
    await expect(field).toHaveAttribute("aria-activedescendant", `search-${at}`);
  }
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map(({ id, nodes }) => [id, nodes[0]?.html])).toEqual([]);
  // While the card of the result is open, the first press closes only the card.
  await expect(async () => {
    await page.keyboard.press("Escape");
    await expect(search(page)).toBeHidden({ timeout: 1000 });
  }).toPass();
});

test.describe("without scripts", () => {
  test.use({ javaScriptEnabled: false });

  test("every version and every source can be read", async ({ page }) => {
    await page.goto(potion);
    await expect(page.locator("main .ways")).toHaveCount(2);
    await expect(page.locator("main .ways").last()).toBeVisible();
    await expect(page.locator("main")).toContainText("Invented Hollow 11");
  });
});

const part = (page: Page, name: string) => page.getByRole("region", { name, exact: true });

test(
  "a fade that the browser gives up leaves the page and its search alone",
  everywhere,
  async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", ({ name, message }) => errors.push(`${name}: ${message}`));
    await page.addInitScript(() => {
      addEventListener("DOMContentLoaded", () => {
        void Promise.reject(new DOMException("Transition was aborted", "InvalidStateError"));
      });
    });
    await page.goto("/");
    await page
      .getByRole("main")
      .getByRole("button", { name: /^Search/ })
      .click();
    await expect(page.getByRole("dialog", { name: "Search" }).getByRole("combobox")).toBeFocused();
    await expect(page.locator("html")).not.toHaveClass("scriptless");
    expect(errors.filter((error) => !error.includes("Transition was aborted"))).toEqual([]);
  },
);

for (const path of ["/places/zorbleton", "/map"]) {
  // Each browser reports a script that is missing in its own way.
  test(`a missing script leaves ${path} as it came`, everywhere, async ({ browser }) => {
    const plain = await browser.newPage({ javaScriptEnabled: false, baseURL: fullUrl });
    await plain.goto(path);
    const links = await plain.locator("main a").count();
    const files = await plain
      .locator('link[rel="modulepreload"][href*="/nodes/"]')
      .evaluateAll((all) => all.map((link) => link.getAttribute("href")!));
    await plain.close();
    expect(links).toBeGreaterThan(5);
    // The first is of every page, the last of this one.
    for (const file of [files.at(0)!, files.at(-1)!]) {
      // A page of its own, because WebKit takes a file that it has seen from its memory, and then none is missing.
      const page = await browser.newPage({ baseURL: fullUrl });
      const main = page.locator("main");
      await page.route(`**${file}`, (route) => route.abort());
      await page.goto(path);
      await expect(page.locator("html")).toHaveClass("scriptless");
      await expect(main.locator("a")).toHaveCount(links);
      await expect(main.getByText("The map didn't load.")).toBeVisible();
      await expect(page.getByRole("button", { name: "Search" })).toBeHidden();
      await page.unroute(`**${file}`);
      await main.getByRole("link", { name: "Quaggy End" }).first().click();
      await expect(page.getByRole("heading", { level: 1 })).toHaveText("Quaggy End");
      await page.close();
    }
  });
}

test("a place page leads to its maps", async ({ page }) => {
  await page.goto("/places/zorbleton-cellar");
  const large = page.getByRole("link", { name: "Large map" });
  await expect(large).toHaveAttribute("href", /inside=zorbleton-cellar/);
  // The other map shows the way in.
  await page.getByRole("button", { name: "World map" }).click();
  await expect(large).toHaveAttribute("href", /mark=interiors\/zorbleton-cellar/);
});

test("an address shows the people of a region or of a place in it", async ({ page }) => {
  const main = page.getByRole("main");
  await page.goto("/people?place=quaggy-end");
  await expect(page.getByRole("status")).toContainText("1 person");
  await expect(main.getByRole("link", { name: "Old Wimble" })).toBeVisible();
  await expect(main.getByRole("link", { name: "Merla Thistlewick" })).toHaveCount(0);
  await page.goto("/people?place=invented-fens");
  await expect(main.getByRole("link", { name: "Old Wimble" })).toBeVisible();
  await expect(main.getByRole("link", { name: "Merla Thistlewick" })).toBeVisible();
});

test("the list of places finds a place by a part of its name", async ({ page }) => {
  const main = page.getByRole("main");
  await page.goto("/places");
  await page.getByRole("searchbox", { name: "Name" }).fill("zorbleton c");
  await expect(main.getByRole("link", { name: "Quaggy End" })).toHaveCount(0);
  await main.getByRole("link", { name: "Zorbleton Cellar" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Zorbleton Cellar");
});

test("a search with many results offers all of them, and the arrows go through the kinds", async ({
  page,
}) => {
  await page.goto("/people");
  await page.getByRole("button", { name: "Search" }).press("Enter");
  const field = search(page).getByRole("combobox");
  await field.fill("s");
  const options = search(page).getByRole("option");
  await expect(options).toHaveCount(8);
  const all = search(page).getByRole("button", { name: /^Show all \d+ results$/ });
  const count = Number(/\d+/.exec((await all.textContent())!)![0]);
  await all.click();
  await expect(options).toHaveCount(count);
  await expect(search(page).getByRole("group").first()).toBeVisible();
  await expect(field).toBeFocused();
  await field.press("ArrowUp");
  await expect(options.last()).toHaveAttribute("aria-selected", "true");
  await expect(options.last()).toBeInViewport();
  const { violations } = await new AxeBuilder({ page }).include("#search").analyze();
  expect(violations.map(({ id, nodes }) => [id, nodes[0]?.html])).toEqual([]);
});

test("a region shows its places beside the map", async ({ page }) => {
  await page.goto("/places/invented-fens");
  const places = part(page, "Places");
  const show = places.getByRole("button", { name: "Map: Zorbleton" });
  await show.click();
  await expect(show).toHaveAttribute("aria-pressed", "true");
  await places.getByRole("link", { name: "Zorbleton" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Zorbleton");
});

mapTest("a phone reaches the map from every part of a long page", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 640 });
  await page.goto(potion);
  const button = page.getByRole("button", { name: "Map", exact: true });
  const canvas = page.locator("#map");
  await canvas.scrollIntoViewIfNeeded();
  await expect(button).toHaveCount(0);
  await page.evaluate(() => scrollTo(0, 0));
  await button.click();
  await expect(page.getByRole("dialog").getByRole("button", { name: "Zoom in" })).toBeInViewport();
  await page.goBack();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(await page.evaluate(() => scrollY)).toBe(0);
});

const overPage = (page: Page) => page.getByRole("dialog");
const firstMark = (page: Page) => page.getByRole("button", { name: /^Map: / }).first();
mapTest("a phone opens the map over a page, and leaves it at the row", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 640 });
  await page.goto(potion);
  const mark = firstMark(page);
  await mark.click();
  await expect(overPage(page).getByRole("button", { name: "Zoom in" })).toBeInViewport();
  await page.keyboard.press("Escape");
  await expect(overPage(page)).toHaveCount(0);
  await expect(mark).toBeFocused();
  await expect(mark).toBeInViewport();
});
mapTest("Back closes the map over a page and returns to the row", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 640 });
  await page.goto(potion);
  const mark = firstMark(page);
  await mark.click();
  await expect(overPage(page)).toBeVisible();
  await page.goBack();
  await expect(overPage(page)).toHaveCount(0);
  await expect(page).toHaveURL(new RegExp(`${potion}$`));
  await expect(mark).toBeInViewport();
});
