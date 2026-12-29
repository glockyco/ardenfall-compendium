// What the page of an item or a merchant tells first, and that the rest is one step away. The examples come from the
// documents of the Demo, picked by what they hold.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import type { ItemDocument, PersonDocument, Version } from "../../pipeline/src/publish/document.ts";
import { waysOn } from "./support.ts";
import { confirmed, isSteady } from "../src/lib/full/sources.ts";

const all = <T>(folder: string): T[] => {
  const path = join(import.meta.dirname, "../demo", folder);
  return readdirSync(path).map((file) => JSON.parse(readFileSync(join(path, file), "utf8")) as T);
};
const items = all<ItemDocument>("items");
function some<T>(what: string, rows: readonly T[], count = 1): T[] {
  if (rows.length < count) throw new Error(`the documents hold too few ${what}`);
  return rows.slice(0, count);
}
const knownOf = ({ sources }: Version) => confirmed(sources).filter(({ recipe }) => !recipe);
/** The rows that stand open, without those of a fold. */
const rowsOf = (page: Page) =>
  waysOn(page).getByRole("listitem").filter({ visible: true }); // prettier-ignore

test("a creature with several homes is one row that leads to each of them", async ({ page }) => {
  const homesOf = ({ versions }: ItemDocument) => {
    const own = knownOf(versions[0]!).filter((source) => source.kind === "creature" && isSteady(source)); // prettier-ignore
    const [group] = [...Map.groupBy(own, ({ from }) => from).values()].filter((rows) => new Set(rows.map(({ place }) => place?.name)).size === 3); // prettier-ignore
    return group ?? [];
  };
  const [item] = some("items from a creature with three homes", items.filter((item) => item.versions.length === 1 && homesOf(item).length === 3)); // prettier-ignore
  const homes = homesOf(item!);
  await page.goto(`/items/${item!.address}`);
  const row = rowsOf(page).filter({ hasText: homes[0]!.from! });
  await expect(row).toHaveCount(1);
  for (const { place } of homes)
    await expect(row.getByRole("link", { name: place!.name })).toHaveAttribute("href", `/places/${place!.address}`); // prettier-ignore
});

test("a merchant's goods are one row for each item, with the price of each version inside", async ({
  page,
}) => {
  const versionsOf = ({ sells }: PersonDocument) =>
    [...Map.groupBy(sells.filter((row) => !isSteady(row)), ({ item }) => item.address).values()].find((rows) => new Set(rows.map(({ item }) => item.name)).size > 2) ?? []; // prettier-ignore
  const people = all<PersonDocument>("people");
  const [merchant] = some("merchants with versions", people.filter((person) => versionsOf(person).length > 0)); // prettier-ignore
  const versions = versionsOf(merchant!);
  const { name } = items.find(({ address }) => address === versions[0]!.item.address)!;
  await page.goto(`/people/${merchant!.address}`);
  const shop = page.getByRole("region", { name: "For sale" });
  const row = shop.getByRole("listitem").filter({ has: page.locator("details"), hasText: name }).first(); // prettier-ignore
  await row.getByText(/^\d+ versions/).click();
  for (const { item, price } of versions)
    await expect(row.getByRole("listitem").filter({ hasText: item.name }).filter({ hasText: price!.toLocaleString("en-US") }).first()).toBeVisible(); // prettier-ignore
});
