// The list of the achievements of the full game, built from the invented documents in tests/full.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import type { AchievementsDocument } from "../../pipeline/src/publish/document.ts";
import { fullUrl } from "../playwright.config.ts";

const file = join(import.meta.dirname, "full/documents/achievements.json");
const { all } = JSON.parse(readFileSync(file, "utf8")) as AchievementsDocument;
const path = `${fullUrl}/achievements`;
const questOf = ({ explained: [page = ""] }: (typeof all)[number]) =>
  page.replace(/^quests\/|#.*$/g, "");
const open = all.filter(({ isSecret }) => !isSecret);
const secret = all.filter(({ isSecret }) => isSecret);
const [first] = secret;
/** The achievements of one quest, and those of another. */
const own = secret.filter((one) => questOf(one) === questOf(first!));
const others = secret.filter((one) => !own.includes(one));

test("the list tells no ending of a quest until a reader asks for it", async ({ page }) => {
  await page.goto(path);
  const name = (text: string) => page.getByRole("heading", { name: text, exact: true });
  for (const one of open) await expect(name(one.name)).toBeVisible();
  for (const one of secret) await expect(name(one.name)).toBeHidden();
  await page.getByRole("button", { name: `Show ${own.length} achievements` }).click();
  for (const one of own) await expect(name(one.name)).toBeVisible();
  for (const one of others) await expect(name(one.name)).toBeHidden();
  // Whoever ticks a quest knows one of its endings and not the others.
  await page.evaluate((done) => localStorage.setItem("quests-done", JSON.stringify([done])), questOf(others[0]!)); // prettier-ignore
  await page.reload();
  await expect(page.getByRole("button", { name: /^Show / }).first()).toBeVisible();
  for (const one of secret) await expect(name(one.name)).toBeHidden();
});

test("an address opens the achievement that it names", async ({ page }) => {
  // The search leads there, also from the page itself.
  const row = (address: string) => page.locator(`#${address}`);
  await page.goto(`${path}#${first!.address}`);
  await expect(row(first!.address)).toBeInViewport();
  await expect(row(others[0]!.address)).toBeHidden();
  await page.evaluate((address) => (location.hash = address), others[0]!.address);
  await expect(row(others[0]!.address)).toBeInViewport();
});
