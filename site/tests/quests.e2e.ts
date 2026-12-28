// The pages of the quests, built from the invented documents in tests/full. Each test picks its quest by the state
// that it is about, so that other documents can replace these.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { fullUrl } from "../playwright.config.ts";
import type {
  PlaceDocument,
  QuestDocument,
  QuestStep,
} from "../../pipeline/src/publish/document.ts";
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
const several = having("task that one of several others does", ({ anyOf }) => anyOf.length > 1);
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
    await expect(page.locator("main .card").filter({ hasText: name })).toBeVisible();
  const own = quests.find(({ steps }) => steps.length > 0)!;
  await page.getByRole("link", { name: own.name }).click();
  await expect(title(page)).toHaveText(own.name);
  await expect(page.getByRole("heading", { level: 3 })).toContainText([own.steps[0]!.title]);
  // The same without a script, as a search engine or a reload gets it.
  await page.reload();
  await expect(page.getByText(own.opening)).toBeVisible();
});

test("a quest is linked wherever its name stands in a row", async ({ page }) => {
  const place = all<PlaceDocument>("places").find(({ quests: rows }) =>
    rows.some(({ quest, page: giver }) => giver && quests.some(({ name }) => name === quest)),
  )!;
  const { quest, page: giver } = place.quests.find((row) => row.page)!;
  const { address } = quests.find(({ name }) => name === quest)!;
  for (const path of [`/places/${place.address}`, `/people/${giver!.address}`]) {
    await page.goto(path);
    await expect(page.locator(`main a[href="/quests/${address}"]`).first()).toBeVisible();
  }
  await page.goto("/");
  await page.keyboard.press("/");
  const search = page.getByRole("dialog", { name: "Search" });
  await search.getByRole("combobox").fill(quest);
  await search.getByRole("option").first().click();
  await expect(page).toHaveURL(`${fullUrl}/quests/${address}`);
});

test("tasks of which one is enough stand in one step that says so", async ({ page }) => {
  await page.goto(`/quests/${several.quest.address}`);
  const step = stepOf(page, several.step);
  await expect(step).toContainText("One of these is enough:");
  await expect(step.getByRole("heading", { level: 4 })).toHaveText(
    several.step.anyOf.map(({ title: name }) => name),
  );
  await expect(step).not.toContainText("Optional");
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

const endingsOnHome = (page: Page) => page.getByRole("article").locator('a[href*="#"]');
const { guide } = written.find((quest) => quest.guide !== null)!;
test("home leads to every ending of the quest once", async ({ page }) => {
  await page.goto("/");
  const targets = await endingsOnHome(page).evaluateAll((links) => links.map((link) => new URL((link as HTMLAnchorElement).href).hash)); // prettier-ignore
  expect(targets.toSorted()).toEqual(guide!.endings.map(({ id }) => `#${id}`).toSorted());
});
for (const { id, name } of guide!.endings)
  test(`"${name}" on home leads to the quest with that ending chosen`, async ({ page }) => {
    await page.goto("/");
    await endingsOnHome(page)
      .and(page.locator(`[href$="#${id}"]`))
      .click();
    await expect(page).toHaveURL(new RegExp(`/quests/[a-z-]+#${id}$`));
    const row = page.locator(`[id="${id}"]`);
    await expect(row.getByRole("link").first()).toHaveAttribute("aria-current", "true");
    await expect(row).toBeInViewport();
  });

test("a talk that counts replies tells one way and which replies count", async ({ page }) => {
  const { quest, step } = having("talk that counts replies", ({ choice }) =>
    (choice?.options ?? []).some(({ counted }) => counted !== null),
  );
  const { counted } = step.choice!.options.find((option) => option.counted !== null)!;
  await page.goto(`/quests/${quest.address}`);
  const fold = page.locator("details", {
    has: page.locator("summary", { hasText: counted!.title }),
  });
  await fold.locator("summary").click();
  await expect(fold).toContainText(counted!.rule);
  for (const { text, conditions } of counted!.replies) {
    const row = fold.getByRole("listitem").filter({ hasText: text }).last();
    for (const { text: needed } of conditions) await expect(row).toContainText(needed);
  }
});

test("one reply that brings different payments stands there once", async ({ page }) => {
  const quest = quests.find(({ afterwards }) => afterwards.length > 1)!;
  const { label } = quest.afterwards[0]!.ways[0]!;
  await page.goto(`/quests/${quest.address}`);
  const part = page.getByRole("region", { name: "After the quest" });
  await expect(part.locator("summary")).toHaveCount(1);
  await part.locator("summary").filter({ hasText: label }).click();
  for (const { ways, rewards } of quest.afterwards) {
    await expect(part.getByText(ways[0]!.then[0]!)).toBeVisible();
    await expect(part.getByText(rewards[0]!.text)).toBeVisible();
  }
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
