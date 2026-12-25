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
/** With the most to tell, and one that a good standing brings nothing. */
const rich = factions.find(({ gains, traders }) => gains.length > 0 && traders.length > 0)!;
const poor = factions.find(({ gains, traders }) => gains.length + traders.length === 0)!;

test("each faction says who does what from which step, and what raises it", async ({ page }) => {
  await page.goto("/factions");
  const section = page.getByRole("region", { name: rich.name, exact: true });
  const { item, step, page: who } = rich.gains.find((gain) => gain.item !== null)!;
  const card = section.getByRole("listitem").filter({ hasText: item!.name });
  await expect(card).toContainText(who!.name);
  await expect(card).toContainText(`From ${step}`);
  for (const { name } of rich.traders)
    await expect(section.getByRole("link", { name, exact: true })).toBeVisible();
  const { quest, amounts } = rich.raises.find((change) => change.quest !== null)!;
  await expect(section.getByRole("listitem").filter({ hasText: quest! }).first()).toContainText(`+${amounts[0]}`); // prettier-ignore
  await expect(
    page.getByRole("region", { name: poor.name, exact: true }).getByText("brings you nothing yet"),
  ).toBeVisible();
});

test("what lowers a standing stays closed, because it tells how a quest can go", async ({
  page,
}) => {
  await page.goto("/factions");
  const section = page.getByRole("region", { name: rich.name, exact: true });
  const worst = `-${Math.abs(rich.lowers[0]!.amounts[0]!)}`;
  await expect(section.getByText(worst)).toBeHidden();
  await section.getByText("What lowers it").click();
  await expect(section.getByText(worst)).toBeVisible();
});

test("a link to a faction leads to its section below the header", async ({ page }) => {
  await page.goto(`/factions#${factions.at(-1)!.address}`);
  const heading = page.getByRole("heading", { name: factions.at(-1)!.name, exact: true });
  await expect(heading).toBeInViewport();
  const header = (await page.getByRole("banner").boundingBox())!;
  expect((await heading.boundingBox())!.y).toBeGreaterThanOrEqual(header.y + header.height);
});
