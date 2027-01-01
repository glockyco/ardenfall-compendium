// The pages about the reader's character, built from the invented documents in tests/full. Each test picks its skill by
// the state that it is about, so that other documents can replace these.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { fullUrl } from "../playwright.config.ts";
import type {
  CharacterDocument,
  CreationDocument,
  ItemDocument,
} from "../../pipeline/src/publish/document.ts";
import { everywhere, expectLive } from "./support.ts";

test.use({ baseURL: fullUrl });

const documents = join(import.meta.dirname, "full/documents");
const read = <T>(path: string) => JSON.parse(readFileSync(join(documents, path), "utf8")) as T;
const { stats } = read<CharacterDocument>("character.json");
const items = readdirSync(join(documents, "items")).map((file) => read<ItemDocument>(`items/${file}`)); // prettier-ignore

/** A weapon that a new character is too weak for, and its skill. */
const [heavy] = items.flatMap((item) => {
  const { damage, skill } = item.versions[0]!.facts;
  const stat = stats.find(({ name, isAttribute }) => !isAttribute && name === skill?.name);
  const isHigh = damage !== null && item.obtainable && stat && skill!.minimum > stat.start;
  return isHigh ? [{ item, stat, minimum: skill!.minimum }] : [];
});

test("a skill set on its page changes the damage there and on the page of a weapon", async ({
  page,
}) => {
  if (!heavy) throw new Error("the documents hold no weapon that a new character is too weak for");
  const { item, stat, minimum } = heavy;
  await page.goto(`/character/${stat.address}`);
  const row = page.getByRole("listitem").filter({ hasText: item.name });
  const before = await row.innerText();
  await page.getByText("Change", { exact: true }).click();
  const field = page.getByRole("spinbutton", { name: stat.name });
  await field.fill(`${minimum}`);
  await field.press("Enter");
  await expect(row).not.toHaveText(before, { useInnerText: true });
  const damage = /(\d+(?:\.\d+)?)\sdamage/.exec(await row.innerText())![1]!;

  await row.getByRole("link", { name: item.name }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(item.name);
  await expect(page.getByRole("main")).toContainText(`${stat.name} ${minimum}`);
  await expect(page.getByRole("main")).toContainText(damage);
});

/** What the browser remembers of the reader's character, which it does once the page's script runs. */
const kept = (page: Page) => page.evaluate(() => localStorage.getItem("character") ?? "");

test("a value stays after a reload, and one button takes it back", async ({ page }) => {
  await page.goto("/character");
  const [first] = stats;
  const field = page.getByRole("spinbutton", { name: first!.name, exact: true });
  await field.fill(`${first!.start + 2}`);
  await field.press("Enter");
  await expect.poll(() => kept(page)).toContain(`${first!.start + 2}`);
  await page.reload();
  await expect(field).toHaveValue(`${first!.start + 2}`);
  await page.getByRole("button", { name: "Reset" }).click();
  await expect(field).toHaveValue(`${first!.start}`);
});

test("a value typed before the page's script runs stays", async ({ page }) => {
  let release = () => {};
  const typed = new Promise<void>((resolve) => (release = resolve));
  await page.route(/\.js$/, async (route) => {
    await typed;
    await route.continue();
  });
  await page.goto("/character", { waitUntil: "commit" });
  const [first] = stats;
  const field = page.getByRole("spinbutton", { name: first!.name, exact: true });
  await field.fill(`${first!.start + 2}`);
  await field.press("Enter");
  release();
  await expect.poll(() => kept(page)).toContain(`${first!.start + 2}`);
  await expect(field).toHaveValue(`${first!.start + 2}`);
  await page.reload();
  await expect(field).toHaveValue(`${first!.start + 2}`);
});

const creation = read<CreationDocument>("creation.json");

for (const width of [1280, 390])
  test(`the values of the character stay in view at ${width} px while a skill changes`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/character");
    await page.getByRole("spinbutton").last().scrollIntoViewIfNeeded();
    await expect(page.getByText("Carry weight", { exact: true })).toBeInViewport();
  });

test("the character says how many of the points for attributes are spread", async ({ page }) => {
  await page.goto("/character");
  const attributes = stats.filter(({ isAttribute }) => isAttribute);
  const spread = attributes.reduce((sum, { start }) => sum + start - creation.attributeBase, 0);
  const field = page.getByRole("spinbutton", { name: attributes[0]!.name, exact: true });
  await expect(page.getByText(`${spread}/${creation.attributePoints}`)).toBeVisible();
  // It follows while the reader types, before the field loses the focus.
  await field.fill(`${attributes[0]!.start + 1}`);
  await expect(page.getByText(`${spread + 1}/${creation.attributePoints}`)).toBeVisible();
});

test("a skill starts with the points of its attribute until the reader sets it", async ({
  page,
}) => {
  const skill = stats.find(({ from }) => from.length === 1)!;
  const attribute = stats.find(({ id }) => id === skill.from[0]!.attribute)!;
  await page.goto("/character");
  const field = (name: string) => page.getByRole("spinbutton", { name, exact: true });
  await field(attribute.name).fill(`${attribute.most}`);
  await expect(field(skill.name)).toHaveValue(`${Math.ceil(attribute.most / 2)}`);
  await field(skill.name).fill("20");
  await field(attribute.name).fill("1");
  await expect(field(skill.name)).toHaveValue("20");
});

test("a race and a major skill raise what a skill starts with, and the choice stays", async ({
  page,
}) => {
  const race = creation.races.find(({ skills }) => skills.length > 0)!;
  const [bonus] = race.skills;
  const skill = stats.find(({ id }) => id === bonus!.stat)!;
  await page.goto("/character");
  const field = page.getByRole("spinbutton", { name: skill.name, exact: true });
  await page.getByRole("button", { name: `Choose: ${race.name}` }).click();
  await expect(field).toHaveValue(`${skill.start + bonus!.points}`);
  await page.getByRole("button", { name: `Major: ${skill.name}` }).click();
  await expect(field).toHaveValue(`${skill.startAsMajor! + bonus!.points}`);
  // The page of the skill shows the same character.
  await page.goto(`/character/${skill.address}`);
  await expect(page.getByRole("main")).toContainText(
    `${skill.name} ${skill.startAsMajor! + bonus!.points}`,
  );
  await page.goto("/character");
  await expect(field).toHaveValue(`${skill.startAsMajor! + bonus!.points}`);
  await page.getByRole("button", { name: "Reset" }).click();
  await expect(field).toHaveValue(`${skill.start}`);
});

test("a skill that the reader has set stays when they choose a race", async ({ page }) => {
  const race = creation.races.find(({ skills }) => skills.length > 0)!;
  const skill = stats.find(({ id }) => id === race.skills[0]!.stat)!;
  await page.goto("/character");
  const field = page.getByRole("spinbutton", { name: skill.name, exact: true });
  await field.fill("14");
  await field.press("Enter");
  await page.getByRole("button", { name: `Choose: ${race.name}` }).click();
  await page.getByRole("button", { name: `Major: ${skill.name}` }).click();
  await expect(page.getByText("1/1", { exact: true })).toBeVisible();
  await expect(field).toHaveValue("14");
});

test("no more traits can be chosen than the game allows", async ({ page }) => {
  await page.goto("/character");
  const traits = page.getByRole("region").filter({ has: page.locator("#traits") });
  const [first, ...others] = await traits.getByRole("button", { name: /^Choose: / }).all();
  expect(others.length).toBeGreaterThanOrEqual(creation.picks);
  await first!.click();
  for (const one of others.slice(0, creation.picks - 1)) await one.click();
  await expect(page.getByText(`${creation.picks}/${creation.picks}`)).toBeVisible();
  await expect(others.at(-1)!).toBeDisabled();
  await first!.click();
  await expect(others.at(-1)!).toBeEnabled();
});

test("a mouse wheel over a number in use moves the page and keeps the number", async ({ page }) => {
  await page.goto("/character");
  // Without the scripts of the page, the browser changes the number itself.
  await expectLive(page);
  for (const field of [page.getByRole("spinbutton").last(), page.locator("#level")]) {
    await field.scrollIntoViewIfNeeded();
    await field.fill("4");
    await field.hover();
    const before = await page.evaluate(() => scrollY);
    await page.mouse.wheel(0, 100);
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(before);
    await expect(field).toHaveValue("4");
  }
});

test("on a phone, the link to the attributes and skills opens their fold", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/character");
  await expectLive(page);
  const main = page.getByRole("main");
  const stat = main.locator(`.fold a[href="/character/${stats[0]!.address}"]`);
  await expect(stat).toBeHidden();
  await page.getByRole("navigation", { name: "On this page" }).getByRole("link", { name: "Attributes and skills" }).click(); // prettier-ignore
  await expect(stat).toBeInViewport();
});

test("beside the planner, the attributes and skills stand open", everywhere, async ({ page }) => {
  await page.goto("/character");
  const list = page.getByRole("main").locator(".fold");
  await expect(list.getByRole("link").first()).toBeVisible();
  await expect(list.locator("summary")).toBeHidden();
});
