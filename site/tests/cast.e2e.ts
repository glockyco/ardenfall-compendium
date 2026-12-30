// The pages and lists of people and creatures, built from the invented documents in tests/full. Each test picks its
// row by the state that it is about, so that other documents can replace these.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { fullUrl } from "../playwright.config.ts";
import type { CreatureDocument, PersonDocument, PlaceDocument } from "../../pipeline/src/publish/document.ts"; // prettier-ignore
import { mapTest } from "./support.ts";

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
const common = find(
  creatures,
  "creature with a weakness and drops",
  ({ forms, drops, places }) =>
    drops.length > 1 &&
    places.length > 1 &&
    forms.every(({ resistances }) => resistances.some(({ share }) => share < 0)),
);
const title = (page: Page) => page.getByRole("heading", { level: 1 });

mapTest("a part of the day shows its place on the map", async ({ page }) => {
  await page.goto(`/people/${trader.address}`);
  const row = page.getByRole("listitem").filter({ hasText: "Keeps the shop" });
  const button = row.getByRole("button", { name: /^Show .* on the map$/ });
  await button.click();
  await expect(button).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("region", { name: "Map" })).toBeInViewport();
});

test("the heading that stays leads to the other parts, and covers nothing there", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 640 });
  await page.goto(`/people/${trader.address}`);
  const parts = page.getByRole("heading", { level: 2 });
  // Into the middle of the goods, where the heading above them has long left its place.
  await parts.nth(1).evaluate((node) => {
    const { top } = node.getBoundingClientRect();
    scrollBy({ top: top - innerHeight * 0.9, behavior: "instant" });
  });
  await expect(parts.first()).toBeInViewport();
  await page.getByRole("button", { name: "On this page" }).filter({ visible: true }).first().click(); // prettier-ignore
  const links = page.locator("nav:popover-open").getByRole("link");
  await expect(links).toHaveText(await parts.allInnerTexts());
  const link = links.nth(2);
  const name = (await link.innerText()).trim();
  await link.press("Enter");
  await expect(link).toBeHidden();
  const heading = parts.filter({ hasText: name });
  await expect(heading).toBeInViewport({ ratio: 1 });
  const isFree = (part: Element) => {
    const { x, y, width, height } = part.getBoundingClientRect();
    return part.closest(".heading")!.contains(document.elementFromPoint(x + width / 2, y + height / 2)); // prettier-ignore
  };
  expect(await heading.evaluate(isFree)).toBe(true);
});

const resident = find(people, "person whom a place lists", ({ name }) =>
  all<PlaceDocument>("places").some((place) => place.people.some((each) => each.name === name)),
);
for (const [folder, { address, name }] of [
  ["people", resident],
  ["creatures", common],
] as const)
  mapTest(`the large map shows whom a page of /${folder} was about`, async ({ page }) => {
    await page.goto(`/${folder}/${address}`);
    await page.getByRole("link", { name: "Large map" }).click();
    await expect(page).toHaveURL(/\/map\?/);
    await expect(page.getByRole("heading", { level: 2, name })).toBeVisible();
  });

test("someone who does nothing for a player has a page too, and the search leads there", async ({
  page,
}) => {
  await page.goto("/people");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await page.getByRole("dialog", { name: "Search" }).getByRole("combobox").fill(nobody.name);
  await page.getByRole("option", { name: nobody.name }).click();
  await expect(page).toHaveURL(`/people/${nobody.address}`);
  await expect(title(page)).toHaveText(nobody.name);
});

test("a creature says how to fight it, and its item leads back to it", async ({ page }) => {
  await page.goto(`/creatures/${common.address}`);
  const weakness = common.forms[0]!.resistances.find(({ share }) => share < 0)!;
  await expect(page.getByRole("term").filter({ hasText: /^Weakness(?:es)?$/ })).toBeVisible();
  await expect(page.getByRole("definition").filter({ hasText: weakness.against })).toBeVisible();
  await expect(page.getByRole("region", { name: "Combat" })).toContainText("When it wakes");
  const [drop] = common.drops;
  const { place } = common.dropsAt.find(({ drops }) => drops.some(({ item }) => item.name === drop!.item.name))!; // prettier-ignore
  const drops = page.getByRole("region", { name: "Drops" });
  // Only the first place stands open.
  await drops.getByText(`In ${place.name}`, { exact: true }).click();
  await drops.getByRole("link", { name: drop!.item.name }).click();
  await expect(title(page)).toHaveText(drop!.item.name);
  await page.getByRole("link", { name: common.name }).first().click();
  await expect(title(page)).toHaveText(common.name);
});

mapTest("the numbers and drops of a creature are those of the chosen place", async ({ page }) => {
  await page.goto(`/creatures/${common.address}`);
  const [weak, strong] = [common.places[0]!, common.places.at(-1)!];
  const healthAt = ({ level }: typeof weak) =>
    `${common.forms.find((form) => form.level === level.from)!.health}`;
  const health = page.getByRole("term").filter({ hasText: /^Health$/ }).locator("xpath=following-sibling::dd"); // prettier-ignore
  await expect(health).toHaveText(healthAt(weak));
  const button = page.getByRole("button", { name: new RegExp(`^Show ${strong.place.name}.* on the map$`) }); // prettier-ignore
  await button.click();
  await expect(health).toHaveText(healthAt(strong));
  const drops = page.getByRole("region", { name: "Drops" }).getByRole("listitem");
  const own = common.dropsAt.find(({ place }) => place.name === strong.place.name)!.drops;
  await expect(drops.first()).toContainText(own[0]!.item.name);
  await expect(drops.first()).toContainText("Always");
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

test("an address of a line within an answer opens every fold around it", async ({ page }) => {
  const speaker = find(people, "person with a line that an answer brings", ({ talks }) =>
    talks.some(({ topics }) => topics.some(({ after }) => after !== null)),
  );
  await page.goto(`/people/${speaker.address}`);
  const inner = page.locator("details details[id]").first();
  await expect(inner).toBeHidden();
  const id = await inner.getAttribute("id");
  await page.goto(`/people/${speaker.address}?again#${id}`);
  await expect(inner).toHaveAttribute("open", "");
  await expect(inner.locator("p").first()).toBeVisible();
});
