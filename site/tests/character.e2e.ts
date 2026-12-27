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

test.use({ baseURL: fullUrl });

const documents = join(import.meta.dirname, "full/documents");
const read = <T>(path: string) => JSON.parse(readFileSync(join(documents, path), "utf8")) as T;
const { stats } = read<CharacterDocument>("character.json");
const items = readdirSync(join(documents, "items")).map((file) => read<ItemDocument>(`items/${file}`)); // prettier-ignore

/** A weapon that a new character is too weak for, and its skill. */
const [heavy] = items.flatMap((item) => {
  const { damage, skill } = item.versions[0]!.facts;
  const stat = stats.find(({ name, isAttribute }) => !isAttribute && name === skill?.name);
  const isHigh = damage !== null && !item.unconfirmed && stat && skill!.minimum > stat.start;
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

test("the character has every attribute and skill, and one button takes it all back", async ({
  page,
}) => {
  await page.goto("/character");
  for (const { name, address } of stats) {
    // What an attribute brings names skills as well, and all of these links lead to the same page.
    const links = await page.getByRole("main").getByRole("link", { name, exact: true }).all();
    expect(links.length).toBeGreaterThan(0);
    for (const link of links) await expect(link).toHaveAttribute("href", `/character/${address}`);
  }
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
const { most } = read<CharacterDocument>("character.json");
const addressOf = (id: string) => stats.find((stat) => stat.id === id)!.address;

test("the page of a skill begins with what it opens, at which points and where", async ({
  page,
}) => {
  const paid = creation.openings.flatMap(({ stat, points, rewards }) =>
    rewards.flatMap((reward) => (reward.quest && reward.from ? { stat, points, reward } : [])),
  )[0];
  if (!paid) throw new Error("the documents hold no reply for a skill in a quest");
  await page.goto(`/character/${addressOf(paid.stat)}`);
  const [first] = await page.getByRole("heading", { level: 2 }).all();
  await expect(first!).toHaveText(/ checks$/);
  const row = page.getByRole("listitem").filter({ hasText: paid.reward.text }).first();
  await expect(row).toContainText(`${paid.points}`);
  await expect(row).toContainText(paid.reward.from!);
  await expect(row.getByRole("link", { name: paid.reward.quest! })).toBeVisible();
});

test("a table has the points at which something opens and ends with what levels reach", async ({
  page,
}) => {
  const [opening] = creation.openings.filter(({ stat }) => !stats.find(({ id }) => id === stat)!.isAttribute); // prettier-ignore
  await page.goto(`/character/${addressOf(opening!.stat)}`);
  const names = await page.getByRole("table").first().getByRole("rowheader").allInnerTexts();
  const rows = names.map((name) => Number.parseInt(name, 10));
  expect(rows).toContain(opening!.points);
  expect(Math.max(...rows)).toBeLessThan(most.skill + 10);
});

test("what a player gets for sure stands before what takes luck", async ({ page }) => {
  await page.goto("/character/light-weapon");
  const gear = page.getByRole("region").filter({ has: page.locator("#gear") });
  const lines = await gear.getByRole("listitem").allInnerTexts();
  const chances = lines.map((line) => /% chance/.test(line));
  expect(chances).toContain(true);
  // Each level that weapons ask for has a list of its own.
  for (const list of await gear.getByRole("list").all()) {
    const own = (await list.getByRole("listitem").allInnerTexts()).map((line) =>
      /% chance/.test(line),
    );
    expect(own).toEqual(own.toSorted((a, b) => Number(a) - Number(b)));
  }
});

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
