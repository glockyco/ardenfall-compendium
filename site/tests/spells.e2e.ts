// The pages and the list of spells, built from the invented documents in tests/full. Each test picks its spell by
// the state that it is about, so that other documents can replace these.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { fullUrl } from "../playwright.config.ts";
import type { SpellDocument } from "../../pipeline/src/publish/document.ts";

test.use({ baseURL: fullUrl });

const folder = join(import.meta.dirname, "full/documents/spells");
const spells = readdirSync(folder).map(
  (file) => JSON.parse(readFileSync(join(folder, file), "utf8")) as SpellDocument,
);
function find(what: string, fits: (spell: SpellDocument) => boolean): SpellDocument {
  const spell = spells.find(fits);
  if (!spell) throw new Error(`the documents hold no ${what}`);
  return spell;
}
const several = find(
  "spell with proven and unproven strengths",
  ({ castings }) =>
    castings.some(({ unconfirmed }) => unconfirmed === null) &&
    castings.some(({ unconfirmed }) => unconfirmed !== null),
);
const summoning = find("spell that calls a creature", ({ castings }) =>
  castings.every(({ summons }) => summons?.page != null),
);
const single = find("illegal spell with one source", ({ castings, illegal }) => illegal && new Set(castings.map(({ item }) => item.address)).size === 1); // prettier-ignore
const title = (page: Page) => page.getByRole("heading", { level: 1 });
/** Also one in a closed fold. */
const row = (page: Page, name: string) =>
  page
    .getByRole("row", { includeHidden: true })
    .filter({ has: page.getByRole("link", { name, exact: true, includeHidden: true }) });

test("each strength says what it does, what it costs and where it is", async ({ page }) => {
  await page.goto(`/spells/${several.address}`);
  await expect(title(page)).toHaveText(several.name);
  for (const { item, effects, manaCost, source, unconfirmed } of several.castings) {
    const own = row(page, item.name);
    // The number of the effect and the mana stand in columns of their own.
    for (const number of [/\d+/.exec(effects.at(-1)!)![0], `${manaCost}`])
      await expect(own.getByRole("cell", { name: number, includeHidden: true })).toHaveCount(1);
    await expect(own).toContainText(source?.place?.name ?? "No known source.");
    // What nobody is known to get waits in a fold.
    if (unconfirmed === null) await expect(own).toBeVisible();
    else await expect(own).toBeHidden();
  }
});

test("a strength shows its place on the map", async ({ page }) => {
  await page.goto(`/spells/${several.address}`);
  const button = page.getByRole("button", { name: /^Show .* on the map$/ }).first();
  await button.click();
  await expect(button).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("region", { name: "Map" })).toBeInViewport();
});

test("a summoning spell says what comes at each strength, and the creature leads back", async ({
  page,
}) => {
  await page.goto(`/spells/${summoning.address}`);
  for (const { item, summons } of summoning.castings)
    await expect(row(page, item.name)).toContainText(
      `Level ${summons!.form.level}, ${summons!.form.health} health, hits for up to`,
    );
  await page
    .getByRole("main")
    .getByRole("link", { name: summoning.castings[0]!.summons!.page!.name })
    .first()
    .click();
  await expect(title(page)).toHaveText(summoning.castings[0]!.summons!.page!.name);
  await page
    .getByRole("region", { name: "Spells that call it" })
    .getByRole("link", { name: summoning.name })
    .click();
  await expect(title(page)).toHaveText(summoning.name);
});

test("an item leads to its spell, and an illegal spell says so", async ({ page }) => {
  const [casting] = single.castings;
  await page.goto(`/items/${casting!.item.address}`);
  await page.getByRole("definition").getByRole("link", { name: single.name }).click();
  await expect(title(page)).toHaveText(single.name);
  await expect(page.getByText("Illegal to cast")).toBeVisible();
  // Both attacks of a stave stand on one page, each with its button.
  for (const { slot, effects } of single.castings)
    await expect(page.locator("main")).toContainText(
      `${slot === "Primary" ? "Left" : "Right"} mouse button: ${effects[0]}`,
    );
});

test("the list says how to cast and shows every spell below its kind of magic", async ({
  page,
}) => {
  await page.goto("/spells");
  await page.getByText("How to cast a spell").click();
  await expect(page.getByText(/press a number key/)).toBeVisible();
  for (const { name, skill } of spells)
    await expect(
      page.getByRole("region", { name: skill! }).getByRole("link", { name }),
    ).toBeVisible();
  // One line stands for all strengths that a player can get.
  await expect(page.getByRole("listitem").filter({ hasText: summoning.name })).toContainText(/Summons 1 to \d+ /); // prettier-ignore
});

test("the search finds a spell", async ({ page }) => {
  await page.goto("/spells");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await page.getByRole("combobox", { name: /^Name of an item/ }).fill(several.name);
  await expect(
    page.getByRole("option", { name: "Spell" }).filter({ hasText: several.name }),
  ).toHaveAttribute("href", `/spells/${several.address}`);
});
