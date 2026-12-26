// The pages and lists of people and creatures, built from the invented documents in tests/full. Each test picks its
// row by the state that it is about, so that other documents can replace these.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { fullUrl } from "../playwright.config.ts";
import { filtered, type Filter } from "../src/lib/full/castlist.ts";
import type { CreatureDocument, PersonDocument, PlaceDocument } from "../../pipeline/src/publish/document.ts"; // prettier-ignore
import { everywhere, mapTest } from "./support.ts";

test.use({ baseURL: fullUrl });

const documents = join(import.meta.dirname, "full/documents");
const all = <T>(folder: string): T[] =>
  readdirSync(join(documents, folder)).map(
    (file) => JSON.parse(readFileSync(join(documents, folder, file), "utf8")) as T,
  );
const people = all<PersonDocument>("people");
const creatures = all<CreatureDocument>("creatures");
function find<T>(rows: readonly T[], what: string, fits: (row: T) => boolean): T {
  const row = rows.find(fits);
  if (!row) throw new Error(`the documents hold no ${what}`);
  return row;
}
const services = ({ sells, teaches, rides, quests, gives, takes, losses }: PersonDocument) =>
  [sells, teaches, rides, quests, gives, takes, losses].flat().length;
const trader = find(
  people,
  "trader with a full day",
  ({ sells, day }) => sells.length > 1 && (day?.parts.length ?? 0) > 3,
);
const nobody = find(people, "person with nothing to tell", (person) => services(person) === 0);
const giver = find(people, "quest giver", ({ quests, takes }) => quests.length * takes.length > 0);
const common = find(
  creatures,
  "creature with a weakness and drops",
  ({ forms, drops, places }) =>
    drops.length > 1 &&
    places.length > 1 &&
    forms.every(({ resistances }) => resistances.some(({ share }) => share < 0)),
);
const unsure = find(creatures, "unconfirmed creature", ({ unconfirmed }) => unconfirmed !== null);
const hasPhoto = (folder: string, address: string) =>
  readdirSync(join(documents, "photos", folder)).includes(address);
/** The cards of a list. Each has its name as a heading, whose link covers the card. */
const cardsOf = (page: Page) => page.locator("main").getByRole("heading").getByRole("link");
const title = (page: Page) => page.getByRole("heading", { level: 1 });

test("a trader opens with their own words and the goods with prices, and then tells their day", async ({
  page,
}) => {
  await page.goto(`/people/${trader.address}`);
  await expect(title(page)).toHaveText(trader.name);
  await expect(page.locator("header blockquote")).toHaveText(trader.voice!);
  const hours = page.getByRole("list").filter({ hasText: "7:00 to 18:00" }).getByRole("listitem");
  // What goes on over midnight is one part of the day.
  await expect(hours).toHaveCount(trader.day!.parts.length - 1);
  await expect(hours.first()).toContainText("7:00 to 18:00");
  await expect(hours).toContainText(["Keeps the shop", "Rests", "20:00 to 2:00", "Sleeps"]);

  const shop = page.getByRole("region", { name: "For sale" });
  await expect(shop).toContainText("The shop is closed from 18:00 to 7:00.");
  for (const { item, price } of trader.sells)
    await expect(shop.getByRole("listitem").filter({ hasText: item.name })).toContainText(`${price}`); // prettier-ignore
  // One heading for each kind of goods, and not one list of everything.
  await expect(shop.getByRole("heading", { level: 3 })).toHaveText(["Weapons", "Potions"]);
});

mapTest("a part of the day shows its place on the map", async ({ page }) => {
  await page.goto(`/people/${trader.address}`);
  const button = page.getByRole("button", { name: /^Show Keeps the shop.* on the map$/ });
  await button.click();
  await expect(button).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("region", { name: "Map" })).toBeInViewport();
});

mapTest("the large map shows whom the page was about", async ({ page }) => {
  const resident = find(people, "person whom a place lists", ({ name }) =>
    all<PlaceDocument>("places").some((place) => place.people.some((each) => each.name === name)),
  );
  for (const [folder, { address, name }] of [
    ["people", resident],
    ["creatures", common],
  ] as const) {
    await page.goto(`/${folder}/${address}`);
    await page.getByRole("link", { name: "Large map" }).click();
    await expect(page).toHaveURL(/\/map\?/);
    await expect(page.getByRole("heading", { level: 2, name })).toBeVisible();
  }
});

test("someone whom a quest moves stands first where they are at the start", async ({ page }) => {
  const moved = find(people, "person whom a quest moves", ({ places }) =>
    places.some(({ conditions }) => conditions.some(({ kind }) => kind === "later")),
  );
  await page.goto(`/people/${moved.address}`);
  const moves = page.getByRole("region", { name: "Places" }).getByRole("listitem");
  await expect(moves.first()).toContainText("At the start");
  await expect(moves.first().getByRole("link")).toHaveText(moved.places[0]!.place.name);
  // The quest that a player has to play first.
  const [later] = moved.places[1]!.conditions.filter(({ kind }) => kind === "later");
  await expect(moves.nth(1)).toContainText(/"(.+)"/.exec(later!.text)![1]!);
});

test("a healer names the price, and the page of the place leads to them", async ({ page }) => {
  const healer = find(people, "person who heals", ({ services }) =>
    services.some(({ kind, free }) => kind === "heal" && free !== null),
  );
  const [service] = healer.services;
  await page.goto(`/people/${healer.address}`);
  const row = page.getByRole("region", { name: /for you$/ }).getByRole("listitem");
  await expect(row).toContainText(`${service!.price}`);
  await expect(row.getByRole("link")).toHaveText(/"(.+)"/.exec(service!.free!)![1]!);
  await page.goto(`/places/${healer.places[0]!.place.address}`);
  await page.getByRole("region", { name: /^(?:Merchants and services|People)$/ }).getByRole("link", { name: healer.name }).click(); // prettier-ignore
  await expect(title(page)).toHaveText(healer.name);
});

test("a quest giver says what the quest takes and gives, and who loses it", async ({ page }) => {
  await page.goto(`/people/${giver.address}`);
  const quest = page
    .getByRole("region", { name: /^Quests?$/ })
    .getByRole("listitem")
    .filter({ hasText: giver.quests[0]!.quest });
  // The first sentence says who starts it, and the quest doesn't repeat it.
  await expect(page.locator("header", { has: title(page) })).toContainText(giver.quests[0]!.quest);
  await expect(quest).not.toContainText("starts");
  await expect(quest.getByRole("link", { name: giver.takes[0]!.item.name })).toBeVisible();
  await expect(quest).toContainText("The quest fails if he dies before or during it.");
});

test("a person with nothing to tell has no page, and the search leads to their place", async ({
  page,
}) => {
  expect((await page.goto(`/people/${nobody.address}`))?.status()).toBe(404);
  await page.goto("/people");
  await expect(page.getByRole("link", { name: nobody.name })).toHaveCount(0);
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await page.getByRole("combobox", { name: /^Name of an item/ }).fill(nobody.name);
  await expect(page.getByRole("option", { name: nobody.name })).toHaveAttribute(
    "href",
    `/places/${nobody.places[0]!.place.address}`,
  );
});

test("a creature says how to fight it, and its item leads back to it", async ({ page }) => {
  await page.goto(`/creatures/${common.address}`);
  const weakness = common.forms[0]!.resistances.find(({ share }) => share < 0)!;
  await expect(page.getByRole("term").filter({ hasText: /^Weakness(?:es)?$/ })).toBeVisible();
  await expect(page.getByRole("definition").filter({ hasText: weakness.against })).toBeVisible();
  await expect(page.getByRole("region", { name: "Fighting it" })).toContainText("When it wakes");
  const [drop] = common.drops;
  await page
    .getByRole("region", { name: "Drops" })
    .getByRole("link", { name: drop!.item.name })
    .click();
  await expect(title(page)).toHaveText(drop!.item.name);
  await page.getByRole("link", { name: common.name }).first().click();
  await expect(title(page)).toHaveText(common.name);
});

test("a page without a picture shows nobody else's", async ({ page }) => {
  for (const [folder, rows] of [
    ["people", [trader, giver]],
    ["creatures", [common, unsure]],
  ] as const)
    for (const { address } of rows) {
      await page.goto(`/${folder}/${address}`);
      const own = page.locator(`header img[src*="/photos/${folder}/${address}/"]`);
      // The page of a creature has its figure and, behind it, its home.
      if (hasPhoto(folder, address)) await expect(own.first()).toBeVisible();
      else await expect(own).toHaveCount(0);
      await expect(page.locator('header img[src*="/photos/"]')).toHaveCount(await own.count());
    }
});

test("a list filters by name and place, and leaves out empty shelves", () => {
  const card = (name: string, places: string[]) => ({
    href: `/creatures/${name}`,
    name,
    line: "Level 1",
    places,
  });
  const shelves = [
    { id: "early", title: "Early", cards: [card("Snorf", ["Fens"]), card("Blatt", ["Moor"])] }, // prettier-ignore
    { id: "late", title: "Late", cards: [card("Wimbler", ["Fens"])] },
  ];
  const names = (filter: Partial<Filter>) =>
    filtered(shelves, { typed: "", place: "", ...filter }).map(({ id, cards }) => [
      id,
      ...cards.map(({ name }) => name),
    ]);
  expect(names({})).toEqual([
    ["early", "Snorf", "Blatt"],
    ["late", "Wimbler"],
  ]);
  expect(names({ typed: " snORF" })).toEqual([["early", "Snorf"]]);
  expect(names({ place: "Fens" })).toEqual([
    ["early", "Snorf"],
    ["late", "Wimbler"],
  ]);
  expect(names({ typed: "snorf", place: "Moor" })).toEqual([]);
});

test("a short list shows everyone once, without filters, and works with the keyboard", async ({
  page,
}) => {
  await page.goto("/people");
  const cards = cardsOf(page);
  await expect(cards.filter({ hasText: trader.name })).toHaveCount(1);
  await expect(page.getByRole("searchbox")).toHaveCount(0);
  await cards.filter({ hasText: trader.name }).focus();
  await page.keyboard.press("Enter");
  await expect(title(page)).toHaveText(trader.name);
});

test.describe("without scripts", () => {
  test.use({ javaScriptEnabled: false });
  test("lists and pages show everything", async ({ page }) => {
    await page.goto("/people");
    await expect(page.getByRole("searchbox")).toHaveCount(0);
    await page.getByRole("link", { name: trader.name }).last().click();
    await expect(page.getByText("Keeps the shop")).toBeVisible();
    await expect(page.getByRole("button", { name: /on the map$/ })).toHaveCount(0);
    await expect(page.getByRole("link", { name: trader.sells[0]!.item.name })).toBeVisible();
  });
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 } });
  test("the menu leads to the lists, also with a screen reader", everywhere, async ({ page }) => {
    await page.goto(`/people/${trader.address}`);
    const menu = page.getByRole("navigation", { name: "Site" });
    await menu.getByText("Menu").click();
    await expect(menu.getByRole("link", { name: "Creatures" })).toBeVisible();
    const { violations } = await new AxeBuilder({ page }).include("header").analyze();
    expect(violations.map(({ id, nodes }) => [id, nodes.map(({ html }) => html)])).toEqual([]);
    await menu.getByRole("link", { name: "Creatures" }).click();
    await expect(title(page)).toHaveText("Creatures");
  });
});
