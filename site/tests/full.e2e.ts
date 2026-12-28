// The full compendium, built from the invented documents in tests/full.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { fullUrl } from "../playwright.config.ts";
import type { ItemDocument } from "../../pipeline/src/publish/document.ts";
import { reached } from "../src/lib/full/character/steps.ts";
import { damageOf } from "../src/lib/full/shots.ts";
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

test("a page opens with the first version that a player can get", async ({ page }) => {
  await page.goto("/items/hat-of-the-moot");
  await expect(version(page, "Greater")).toHaveAttribute("aria-current", "true");
  await version(page, "Lesser").click();
  await expect(page.getByText("No known source.")).toBeVisible();
});

test("a source says who has it, where, for how much and what it takes", async ({ page }) => {
  await page.goto(potion);
  await expect(source(page, "Merla Thistlewick")).toContainText("42 Diyuul");
  await expect(source(page, "Merla Thistlewick")).toContainText("Always in stock");
  // All chests are one row, which names the one that has it most often.
  await expect(source(page, "Invented Hollow 0")).toContainText("60% chance");
  await page.getByText(/^\d+ more$/).click();
  await expect(source(page, "Quaggy End").first()).toContainText("Theft");
  await expect(source(page, "Odo Pennywhistle")).toContainText("In stock on 44% of days");
  await expect(waysOn(page)).toContainText("2% to 5% chance each");
  await expect(source(page, "Invented Hollow 1").first().getByRole("link", { name: "Gloamgate Key" })).toHaveAttribute("href", "/items/gloamgate-key"); // prettier-ignore
});

test("the rest of the sources unfolds in place, and what is unconfirmed says why", async ({
  page,
}) => {
  await page.goto(potion);
  await expect(source(page, "Invented Hollow 11")).toHaveCount(0);
  await page.getByText(/^\d+ more$/).click();
  await expect(source(page, "Invented Hollow 11")).toBeVisible();
  await page.getByText(/^\d+ unconfirmed$/).click();
  await expect(waysOn(page)).toContainText("It stands on ground that no known way leads to.");
});

test("a recipe shows what goes into it", async ({ page }) => {
  await page.goto(potion);
  const recipe = page.getByRole("region", { name: "Recipe" });
  await expect(recipe.getByRole("link", { name: "Quibblewort" }).first()).toBeVisible();
});

test("the containers of one place are one row, and a locked one says so in its own", async ({
  page,
}) => {
  await page.goto("/items/bramble-club");
  const rows = waysOn(page).getByRole("listitem");
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText(/Crate\s+48% chance/);
  await expect(rows.first()).toContainText(/Barrel \(2\)\s+10% chance each/);
  // One of four can give it: 1 - 0.522 * 0.81 * 0.95.
  await expect(rows.first()).toContainText("You have a 60% chance if you search all of them.");
  await expect(rows.last()).toContainText("Lockpick: Easy");
});

test("an item without a source says so and shows no map", async ({ page }) => {
  await page.goto("/items/quibblewort");
  await expect(page.getByText("No known source.")).toBeVisible();
  await expect(page.getByRole("region", { name: "Map" })).toHaveCount(0);
});

mapTest(
  "the sources and the marks of the map lead to each other, also by key",
  async ({ page }) => {
    await page.goto("/items/gander-axe");
    const map = page.getByRole("region", { name: "Map" });
    await map.getByRole("button", { name: "Zoom in" }).waitFor();
    const mark = page.getByRole("button", { name: "Show Quaggy End on the map" });
    await mark.press("Enter");
    await expect(mark).toHaveAttribute("aria-pressed", "true");
    await mark.press("Enter");
    await expect(mark).toHaveAttribute("aria-pressed", "false");
    // The only mark lies in the middle of the map, a bit left of the buttons.
    const frame = map.locator(".live");
    await frame.scrollIntoViewIfNeeded();
    const box = (await frame.boundingBox())!;
    await page.mouse.click(box.x + box.width / 2 - 21, box.y + box.height / 2);
    await expect(mark).toHaveAttribute("aria-pressed", "true");
    await expect(mark).toBeFocused();
  },
);

/** The names in a list. The line below a name can link a skill. */
const rows = (page: Page) =>
  page.getByRole("table").getByRole("rowheader").locator('a[href^="/items/"]');

const folder = join(import.meta.dirname, "full/documents/items");
/** The weapons that a player can get, from the one that does the most damage for a new character. */
const weapons = readdirSync(folder)
  .map((file) => JSON.parse(readFileSync(join(folder, file), "utf8")) as ItemDocument)
  .flatMap(({ name, address, unconfirmed, versions: [first] }) => {
    const damage = damageOf(first!.facts);
    const { scale, addsToBow, weight } = first!.facts;
    if (damage === null || unconfirmed) return [];
    return [{ name, address, weight, damage: Number(reached(damage, scale, newcomer, addsToBow)) }];
  })
  .toSorted((a, b) => b.damage - a.damage);

test("a list has the numbers of the item's page, and both follow the reader's character", async ({
  page,
}) => {
  const [best] = weapons;
  const onPage = page.getByRole("definition").first();
  const inList = page.getByRole("row", { name: best!.name }).getByRole("cell").first();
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
  await page.goto("/items/kinds/weapons");
  await expect(rows(page).first()).toHaveText(weapons[0]!.name);
  await expect(rows(page)).toHaveCount(weapons.length);
  await page.getByRole("button", { name: "Show 1 unconfirmed" }).click();
  await expect(rows(page).last()).toHaveText("Dream Glaive");
  const row = page.getByRole("row", { name: "Dream Glaive" });
  await expect(row).toContainText("Unconfirmed. We know no way to get it.");
  await expect(page.getByRole("columnheader", { name: "Damage" })).toHaveAttribute(
    "aria-sort",
    "descending",
  );
});

test("the keyboard sorts and filters a list, and the address keeps both", async ({ page }) => {
  await page.goto("/items/kinds/weapons");
  await page.getByRole("button", { name: "Damage" }).press("Enter");
  await expect(rows(page).first()).toHaveText(weapons.at(-1)!.name);
  await expect(rows(page).last()).toHaveText(weapons[0]!.name);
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
});

test("a list finds an item by the name of a version", async ({ page }) => {
  await page.goto("/items/kinds/weapons?q=hurried");
  await expect(rows(page)).toHaveText(["Moorhen Sabre"]);
});

test("a phone unfolds the filters and shows the number that the list is sorted by", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/items/kinds/weapons");
  await expect(page.getByLabel("Sort by")).toBeHidden();
  await page.getByRole("button", { name: "Filter and sort" }).press("Enter");
  await page.getByLabel("Sort by").selectOption("Weight, lowest first");
  const [lightest] = weapons.toSorted((a, b) => a.weight - b.weight);
  await expect(rows(page).first()).toHaveText(lightest!.name);
  const row = page.getByRole("row", { name: lightest!.name });
  await expect(row.getByText("Weight")).toBeVisible();
  await expect(row.getByText("Damage")).toBeHidden();
});

const search = (page: Page) => page.getByRole("dialog", { name: "Search" });
const first = (page: Page) => search(page).getByRole("option").first();

test("the search finds names in spite of typos", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Search", exact: true })).toBeVisible();
  await page.keyboard.press("/");
  const field = search(page).getByRole("combobox");
  await expect(field).toBeFocused();
  for (const [query, name, address] of [
    ["draugt gloamlihgt", "Draught of Gloamlight", "/items/draught-of-gloamlight"],
    ["gloamlight greter", "Greater Draught of Gloamlight", "/items/draught-of-gloamlight#greater"],
    ["gloamgatekey", "Gloamgate Key", "/items/gloamgate-key"],
    ["quibb", "Quibblewort", "/items/quibblewort"],
    ["snorfblats", "Snorfblatt", "/creatures/snorfblatt"],
    ["leger of snorfblatts", "The Ledger of Snorfblatts", "/items/the-ledger-of-snorfblatts"],
    ["frostbiet sabre", "Moorhen Sabre of Frostbite", "/items/moorhen-sabre#moorhen-sabre-of-frostbite"], // prettier-ignore
    ["zorbleton celar", "Zorbleton Cellar", "/places/zorbleton-cellar"],
    ["glimerbolt", "Glimmerbolt", "/spells/glimmerbolt"],
    ["merla thistelwick", "Merla Thistlewick", "/people/merla-thistlewick"],
    // What players say for a word of the game.
    ["traders", "Merchants", "/people?show=trade"],
    ["standing", "Factions", "/factions"],
    ["staff of wobbling", "Stave of Wobbling", "/items/stave-of-wobbling"],
    ["tablet of glimmerbolt", "Slate of Glimmerbolt", "/items/slate-of-glimmerbolt"],
  ] as const) {
    await field.fill(query);
    await expect(first(page).locator("strong"), query).toHaveText(name);
    await expect(first(page), query).toHaveAttribute("href", address);
  }
});

test("a press opens the menu, and its pictures load only then", everywhere, async ({ page }) => {
  const asked: string[] = [];
  page.on("request", (request) => asked.push(new URL(request.url()).pathname));
  await page.goto("/people", { waitUntil: "networkidle" });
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
  await page.keyboard.press("Escape");
  await expect(places).toBeHidden();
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
  await expect(search(page).getByRole("option")).toHaveCount(2);
  await field.press("ArrowDown");
  await expect(search(page).getByRole("option").nth(1)).toHaveAttribute("aria-selected", "true");
  await expect(field).toHaveAttribute("aria-activedescendant", "search-1");
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map(({ id, nodes }) => [id, nodes[0]?.html])).toEqual([]);
  await page.keyboard.press("Escape");
  await expect(search(page)).toBeHidden();
});

test.describe("without scripts", () => {
  test.use({ javaScriptEnabled: false });

  test("every version and every source can be read", async ({ page }) => {
    await page.goto(potion);
    await expect(page.locator("main .ways")).toHaveCount(2);
    await expect(page.locator("main .ways").last()).toBeVisible();
    await expect(page.locator("main")).toContainText("Invented Hollow 11");
    await expect(page.locator("main")).toContainText("ground that no known way leads to");
  });
});

const part = (page: Page, name: string) => page.getByRole("region", { name, exact: true });
const entry = (within: ReturnType<typeof part>, name: string) =>
  within.getByRole("listitem").filter({ hasText: name });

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

test("a place page shows what people come for", async ({ page }) => {
  await page.goto("/places/zorbleton");
  await expect(page.getByText("Zorbleton is a settlement in Invented Fens.")).toBeVisible();
  await expect(entry(part(page, "Quests"), "The Missing Teapot")).toContainText(
    "Starts with Old Wimble",
  );
  const people = part(page, "Merchants and services");
  await expect(entry(people, "Merla Thistlewick")).toContainText("Sells potions");
  await expect(entry(people, "Merla Thistlewick")).toContainText(/a quest/);
  // A trader without a page of their own stands in the list of everything.
  await expect(people.getByText("Trader Fump")).toHaveCount(0);
  await expect(entry(people, "Ferrywoman Plim")).toContainText("Travel to Quaggy End");
  // The prices stand on the page of the person.
  await expect(entry(people, "Ferrywoman Plim")).not.toContainText("Diyuul");
  await expect(page.locator("main").getByText("Barrel")).toBeHidden();
  await part(page, "Caves and dungeons").getByRole("link", { name: "Zorbleton Cellar" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Zorbleton Cellar");
  // A find that is unconfirmed stands in the list of everything, with its reason.
  const only = part(page, "Found only here");
  await expect(only.getByRole("listitem")).toHaveCount(3);
  await expect(only.getByRole("link", { name: "Gander Axe" })).toBeVisible();
});

test("a place where only a quest leads names the quest and what is around it", async ({ page }) => {
  await page.goto("/places/sunken-gribble");
  await expect(page.getByText("Sunken Gribble lies northeast of Zorbleton")).toBeVisible();
  await expect(page.locator("main").getByRole("heading", { level: 2 })).toHaveText([
    "Quests",
    "Nearby",
  ]);
  await expect(
    part(page, "Quests").getByRole("link", { name: "The Missing Teapot" }),
  ).toBeVisible();
  await expect(page.getByRole("heading", { name: /^Also around/ })).toHaveCount(0);
});

test("the end of a place page folds away what the page has not shown yet", async ({ page }) => {
  const list = (title: string) => {
    const fold = page
      .getByRole("region", { name: /^Also (?:in|around)/ })
      .getByRole("group")
      .filter({ hasText: title });
    return { fold, open: () => fold.getByText(new RegExp(`^${title} \\(\\d+\\)$`)).click() };
  };
  await page.goto("/places/zorbleton");
  const people = list("People");
  await expect(entry(people.fold, "Zorbleton Villager")).toBeHidden();
  await people.open();
  // Someone with a page stands there with a picture, and nowhere twice.
  await expect(entry(people.fold, "Old Wimble")).toHaveCount(0);
  await expect(entry(people.fold, "Zorbleton Villager")).toContainText("(4)");
  // Only one of the three barrels belongs to someone.
  const containers = list("Containers");
  await containers.open();
  await expect(entry(containers.fold, "Barrel")).toContainText(/\(3\).*1 of them is theft/);
  await page.goto("/places/zorbleton-cellar");
  await expect(entry(part(page, "Creatures"), "Snorfblatt")).toContainText("Level 4 to 7");
  await expect(list("Creatures").fold).toHaveCount(0);
  const doors = list("Locked doors");
  await doors.open();
  await expect(entry(doors.fold, "Pantry Door")).toContainText("Gloamgate Key");
});

test("a place page leads to its maps", async ({ page }) => {
  await page.goto("/places/zorbleton-cellar");
  const large = page.getByRole("link", { name: "Large map" });
  await expect(large).toHaveAttribute("href", /inside=zorbleton-cellar/);
  // The other map shows the way in.
  await page.getByRole("button", { name: "World map" }).click();
  await expect(large).toHaveAttribute("href", /mark=interiors\/zorbleton-cellar/);
});

test("the list of places leads to every place by its region", async ({ page }) => {
  await page.goto("/places");
  const region = part(page, "Invented Fens");
  await expect(region.getByRole("heading").first().getByRole("link")).toHaveAttribute("href", "/places/invented-fens"); // prettier-ignore
  await page.getByRole("searchbox", { name: "Name" }).fill("zorbleton c");
  await expect(page.locator("main .card")).toHaveCount(1);
  await page.locator("main .card").getByRole("link").click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Zorbleton Cellar");
});

test("a region shows its places beside the map", async ({ page }) => {
  await page.goto("/places/invented-fens");
  const places = part(page, "Places");
  const show = places.getByRole("button", { name: "Show Zorbleton on the map" });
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
const firstMark = (page: Page) =>
  page.getByRole("button", { name: /^Show .* on the map$/ }).first();
// One page of each kind with a map.
for (const address of [
  potion,
  "/people/merla-thistlewick",
  "/creatures/snorfblatt",
  "/spells/glimmerbolt",
  "/places/zorbleton",
  "/quests/the-missing-teapot",
])
  mapTest(`a phone opens the map over ${address}, and leaves it at the row`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 640 });
    await page.goto(address);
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
