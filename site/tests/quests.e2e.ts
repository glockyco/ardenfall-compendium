// The pages of the quests, built from the invented documents in tests/full. Each test picks its quest by the state
// that it is about, so that other documents can replace these.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { fullUrl } from "../playwright.config.ts";
import type { QuestDocument, QuestStep } from "../../pipeline/src/publish/document.ts";
import { mapTest } from "./support.ts";

test.use({ baseURL: fullUrl });

const documents = join(import.meta.dirname, "full/documents");
const all = <T>(folder: string): T[] =>
  readdirSync(join(documents, folder)).map(
    (file) => JSON.parse(readFileSync(join(documents, folder, file), "utf8")) as T,
  );
const written = all<QuestDocument>("quests");
/** Those whose page comes from the documents alone. */
const quests = written.filter(({ guide }) => guide === null);
function having(what: string, fits: (step: QuestStep) => boolean) {
  for (const quest of quests) {
    const step = quest.steps.find(fits);
    if (step) return { quest, step };
  }
  throw new Error(`the documents hold no ${what}`);
}
const choosing = having("step with a choice", ({ choice }) => choice !== null);
/** A deed stands without the brackets that the game writes around it. */
const plain = (label: string) => label.replace(/^\[(.*)\]$/, "$1");
const title = (page: Page) => page.getByRole("heading", { level: 1 });
const stepOf = (page: Page, { title: name }: QuestStep) =>
  page.getByRole("listitem").filter({ has: page.getByRole("heading", { level: 3, name }) });

test("the list leads to every quest", async ({ page }) => {
  await page.goto("/");
  await page
    .getByRole("navigation", { name: "Site" })
    .getByRole("link", { name: "Quests" })
    .click();
  await expect(title(page)).toHaveText("Quests");
  for (const { name } of written)
    await expect(page.getByRole("heading", { level: 3, name })).toBeVisible();
  const own = quests.find(({ steps }) => steps.length > 0)!;
  await page.getByRole("heading", { name: own.name }).getByRole("link").click();
  await expect(title(page)).toHaveText(own.name);
  await expect(page.getByRole("heading", { level: 3 })).toContainText([own.steps[0]!.title]);
  // The same without a script, as a search engine or a reload gets it.
  await page.reload();
  await expect(page.getByText(own.opening)).toBeVisible();
});

test("what comes of a choice stays closed until a reader opens it", async ({ page }) => {
  await page.goto(`/quests/${choosing.quest.address}`);
  const step = stepOf(page, choosing.step);
  for (const { ways, journal, counted } of choosing.step.choice!.options) {
    if (counted) continue;
    const fold = step.locator("details", { has: page.locator("summary", { hasText: plain(ways[0]!.label) }) }); // prettier-ignore
    // Every reply with the same result can be read at once, with what it needs.
    for (const { label, conditions } of ways) {
      await expect(fold.locator("summary")).toContainText(plain(label));
      for (const { text } of conditions) await expect(fold.locator("summary")).toContainText(text);
    }
    await expect(fold.getByText(journal[0]!)).toBeHidden();
    await fold.locator("summary").click();
    await expect(fold.getByText(journal[0]!)).toBeVisible();
  }
});

test("a quest that a reader ticks stays ticked and leaves the list of what is left", async ({
  page,
}) => {
  const { name, address } = written.find(({ guide }) => guide !== null)!;
  await page.goto(`/quests/${address}`);
  await page.getByRole("checkbox", { name: `${name}: done` }).check();
  await page.goto("/quests");
  await expect(page.getByRole("checkbox", { name: `${name}: done` })).toBeChecked();
  await page.getByRole("button", { name: "Hide them" }).click();
  await expect(page.getByRole("heading", { level: 3, name })).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 3 })).toHaveCount(written.length - 1);
  await page.reload();
  await expect(page.getByRole("heading", { level: 3 })).toHaveCount(written.length - 1);
});

mapTest(
  "a step shows its place on the map, and a choice in it opens without that",
  async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 700 });
    await page.goto(`/quests/${choosing.quest.address}`);
    const step = stepOf(page, choosing.step);
    const button = step.getByRole("button", { name: /^Show .* on the map$/ });
    await expect(button).toBeVisible();
    await step.locator("summary").first().click();
    await expect(step.locator("details").first()).toHaveAttribute("open", "");
    await expect(button).toHaveAttribute("aria-pressed", "false");
    await button.click();
    await expect(button).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("#map")).toBeInViewport();
  },
);
