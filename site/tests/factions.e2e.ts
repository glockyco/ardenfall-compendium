import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import type { FactionDocument } from "../../pipeline/src/publish/document.ts";
import { fullUrl } from "../playwright.config.ts";

test.use({ baseURL: fullUrl });

const folder = join(import.meta.dirname, "full/documents/factions");
const factions = readdirSync(folder).map(
  (file) => JSON.parse(readFileSync(join(folder, file), "utf8")) as FactionDocument,
);
/** With the most to tell, and one that a good reputation brings nothing. */
const rich = factions.find(({ gains, traders }) => gains.length > 0 && traders.length > 0)!;
const poor = factions.find(({ gains, traders }) => gains.length + traders.length === 0)!;

test("the overview leads to a page for each faction", async ({ page }) => {
  await page.goto("/factions");
  for (const { name, address } of factions)
    await expect(page.getByRole("link", { name, exact: true })).toHaveAttribute(
      "href",
      `/factions/${address}`,
    );
});

test("a link to the former part of a faction leads to its page", async ({ page }) => {
  for (const { address } of factions) {
    await page.goto(`/factions#${address}`);
    await expect(page).toHaveURL(`/factions/${address}`);
  }
});

test("a faction says first who does what from which step", async ({ page }) => {
  await page.goto(`/factions/${rich.address}`);
  const gains = page.getByRole("region", { name: "What you get" });
  for (const { step, page: who } of rich.gains) {
    const own = gains.getByRole("listitem").filter({ has: page.getByRole("heading", { name: step }) }); // prettier-ignore
    await expect(own.getByRole("link", { name: who!.name, exact: true })).toBeVisible();
  }
  for (const { name } of rich.traders)
    await expect(gains.getByRole("link", { name, exact: true })).toBeVisible();
  const headings = await page.getByRole("main").getByRole("heading", { level: 2 }).allTextContents(); // prettier-ignore
  expect(headings[0]).toBe("What you get");
});

test("a faction says how much each quest and the best reply raise the reputation", async ({
  page,
}) => {
  await page.goto(`/factions/${rich.address}`);
  const raises = page.getByRole("region", { name: "What raises it" });
  for (const { quest, reply, amounts } of rich.raises)
    await expect(raises.getByRole("listitem").filter({ hasText: quest ?? reply! })).toContainText(
      `+${amounts[0]}`,
    );
  const lowers = page.getByRole("region", { name: "What lowers it" });
  await expect(lowers).toContainText(`${rich.lowers[0]!.amounts[0]}`);
});

test("a faction whose reputation brings nothing starts with what raises it", async ({ page }) => {
  await page.goto(`/factions/${poor.address}`);
  await expect(page.getByRole("region", { name: "What you get" })).toHaveCount(0);
  await expect(page.getByRole("region", { name: "What raises it" })).toBeVisible();
});
