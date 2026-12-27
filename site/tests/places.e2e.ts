// The pages of the Demo's places. Each test picks its place and its people by what their documents say.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import type { PersonDocument, PlaceDocument } from "../../pipeline/src/publish/document.ts";

const all = <T>(folder: string): T[] =>
  readdirSync(join(import.meta.dirname, "../demo", folder)).map(
    (file) =>
      JSON.parse(readFileSync(join(import.meta.dirname, "../demo", folder, file), "utf8")) as T,
  );
const people = all<PersonDocument>("people");
const places = all<PlaceDocument>("places");

test("another hour tells where people are then", async ({ page }) => {
  const partAt = ({ day }: PersonDocument, hour: number) =>
    day?.parts.find(({ from, to }) => from <= hour && hour < to);
  const merchant = people.find(
    (person) =>
      person.sells.length > 0 &&
      partAt(person, 6)?.place &&
      partAt(person, 6) !== partAt(person, 0),
  )!;
  await page.goto(`/places/${partAt(merchant, 6)!.place!.address}`);
  const row = page
    .getByRole("region", { name: "People", exact: true })
    .getByRole("listitem")
    .filter({ has: page.getByRole("link", { name: merchant.name, exact: true }) });
  const morning = await row.innerText();
  await page.getByRole("button", { name: /^0:00/ }).click();
  await expect(row).toContainText("In bed");
  expect(morning).not.toContain("In bed");
});

test("the list has every place, and each card leads to its page", async ({ page }) => {
  await page.goto("/places");
  for (const { address, name } of places)
    await expect(page.locator(`main a[href="/places/${address}"]`).first()).toContainText(name);
});
