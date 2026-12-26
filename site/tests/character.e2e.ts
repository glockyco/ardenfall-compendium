// The pages about the reader's character, built from the invented documents in tests/full. Each test picks its skill by
// the state that it is about, so that other documents can replace these.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { fullUrl } from "../playwright.config.ts";
import type { CharacterDocument, ItemDocument } from "../../pipeline/src/publish/document.ts";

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
  for (const { name, address } of stats)
    await expect(page.getByRole("main").getByRole("link", { name, exact: true })).toHaveAttribute(
      "href",
      `/character/${address}`,
    );
  const [first] = stats;
  const field = page.getByRole("spinbutton", { name: first!.name, exact: true });
  await field.fill(`${first!.start + 2}`);
  await field.press("Enter");
  await expect.poll(() => kept(page)).toContain(`${first!.start + 2}`);
  await page.reload();
  await expect(field).toHaveValue(`${first!.start + 2}`);
  await page.getByRole("button", { name: "Back to a new character" }).click();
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
