// The page of a quest with a written text, built from the invented documents in tests/full.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Locator, type Page } from "@playwright/test";
import type { GuidePart, QuestDocument } from "../../pipeline/src/publish/document.ts";
import { fullUrl } from "../playwright.config.ts";
import { guidePath } from "../src/lib/site.ts";
import { withoutWebGL } from "./support.ts";

const folder = join(import.meta.dirname, "full/documents/quests");
const quest = readdirSync(folder)
  .map((file) => JSON.parse(readFileSync(join(folder, file), "utf8")) as QuestDocument)
  .find(({ guide }) => guide && guide.endings.length > 3)!;
const guide = quest.guide!;
const path = `${fullUrl}/quests/${quest.address}`;
/** An ending that ends at a branch, so that other steps don't belong to it. */
const ending = guide.endings.find(({ id }) => guide.steps.some((step) => !step.endings.includes(id)))!; // prettier-ignore
const other = guide.steps.findIndex((step) => !step.endings.includes(ending.id)) + 1;
const row = (page: Page, name: string) =>
  page.getByRole("row", { name }).getByRole("link", { name, exact: true });
/** Steps at one spot share a pin, such as `1, 3: Talk to Ada`. */
const pinOf = (map: Locator, label: string) =>
  map.getByRole("link", { name: new RegExp(`(?:^|, )${label}(?:,|:)`) });

/** Opens the page with everything on it. It keeps the endings to itself at first. */
async function openTold(page: Page, address: string) {
  await page.goto(address);
  await page.getByRole("button", { name: "Show the endings" }).first().click();
  // They move what stands below them, so nothing may be measured or scrolled to before.
  await expect(page.getByRole("button", { name: "Hide the endings" })).toBeVisible();
}

test("the page tells no ending until a reader asks for it", async ({ page }) => {
  await page.goto(path);
  await expect(page.getByRole("heading", { name: "Walkthrough" })).toBeVisible();
  for (const { name } of guide.endings)
    await expect(page.getByText(name).filter({ visible: true })).toHaveCount(0);
  // Whoever ticks the quest knows one ending and may want to play the others.
  await page.getByRole("checkbox", { name: `${quest.name}: done` }).check();
  await expect(page.getByRole("button", { name: "Show the endings" }).first()).toBeVisible();

  // A step gives its choices alone, and takes them back.
  const at = guide.steps.findIndex(({ below, parts }) => below === "decision" && parts.some(({ texts }) => texts.length > 0)); // prettier-ignore
  const step = page.locator(`#step-${at + 1}`);
  const choices = guide.steps[at]!.parts.map(({ title }) => page.getByRole("heading", { name: title!.text })); // prettier-ignore
  await step.getByRole("button", { name: "Show the choices" }).click();
  for (const choice of choices) await expect(choice).toBeVisible();
  for (const { name } of guide.endings)
    await expect(page.getByText(name).filter({ visible: true })).toHaveCount(0);
  await step.getByRole("button", { name: "Hide the choices" }).click();
  for (const choice of choices) await expect(choice).toHaveCount(0);

  await page.getByRole("button", { name: "Show the endings" }).first().click();
  for (const { name } of guide.endings) await expect(row(page, name)).toBeVisible();
  await page.getByRole("button", { name: "Hide the endings" }).click();
  for (const { name } of guide.endings) await expect(row(page, name)).toBeHidden();
});

test("an ending can be chosen, stays in the address and can be taken back", async ({ page }) => {
  await openTold(page, path);
  const all = page.getByRole("button", { name: "All endings" });
  await expect(page.getByText("Select an ending")).toBeVisible();
  await expect(all).toHaveCount(0);

  await row(page, ending.name).press("Enter");
  await expect(page).toHaveURL(`${path}#${ending.id}`);
  await expect(page.locator(`#step-${other}`)).toHaveClass(/other/);
  await expect(page.locator("#step-1")).not.toHaveClass(/other/);
  await expect(row(page, ending.name)).toHaveAttribute("aria-current", "true");
  // The way to it starts in view, and the others are one line each.
  await expect(page.getByRole("heading", { name: "Walkthrough" })).toBeInViewport();
  await expect(page.locator(`#step-${other} img, #step-${other} p:not(.folded)`)).toHaveCount(0);

  // A second time takes it back, and so does the button.
  await row(page, ending.name).click();
  await expect(page).toHaveURL(path);
  await expect(page.locator(`#step-${other}`)).not.toHaveClass(/other/);
  await row(page, ending.name).click();
  await all.click();
  await expect(page.getByRole("heading", { name: "Endings" })).toBeInViewport();
  await expect(page.locator(".other")).toHaveCount(0);

  // Someone who gets the address sees the same.
  await page.goto(`${fullUrl}/quests`);
  await page.goto(`${path}#${ending.id}`);
  await expect(page.locator(`#step-${other}`)).toHaveClass(/other/);
  await expect(all).toBeVisible();
});

test.describe("without scripts", () => {
  test.use({ javaScriptEnabled: false });
  test("every step of every ending stands on the page", async ({ page }) => {
    await page.goto(`${path}#${ending.id}`);
    await expect(page.locator(".track .other")).toHaveCount(0);
    const names = (part: GuidePart): string[] => [
      ...(part.title ? [part.title.text] : []),
      ...part.parts.flatMap(names),
    ];
    for (const name of guide.steps.flatMap(names))
      await expect(page.locator(".track").getByText(name).first()).toBeVisible();
    await expect(page.getByText("Select an ending")).toHaveCount(0);
  });
});

test("the lines meet the numbers and the branches at every width", async ({ page }) => {
  await openTold(page, path);
  for (const width of [320, 390, 768, 1000, 1280, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    const faults = await page.locator(".track").evaluateAll((tracks) => {
      const found: string[] = [];
      const near = (a: number, b: number) => Math.abs(a - b) < 0.75;
      for (const track of tracks) {
        const rows = [...track.children].map((each) => ({
          each,
          name: each.textContent.trim().replace(/\s+/g, " ").slice(0, 40),
          lanes: each.querySelector(":scope > .lanes")!.getBoundingClientRect(),
          body: each.querySelector(":scope > .body")!.getBoundingClientRect(),
          number: each.querySelector(":scope > .lanes > .number")?.getBoundingClientRect(),
          lines: [...each.querySelectorAll<HTMLElement>(":scope > .lanes > i")].map((line) => {
            const box = line.getBoundingClientRect();
            const turn = getComputedStyle(line, "::after");
            return {
              box,
              above: line.classList.contains("above"),
              below: line.classList.contains("below"),
              end: line.classList.contains("turns") ? box.left + parseFloat(turn.width) : null,
              corner: box.top + parseFloat(turn.top) + parseFloat(turn.height),
            };
          }),
        }));
        for (const [index, { name, lanes, body, number, lines }] of rows.entries()) {
          for (const { box, above, below, end, corner } of lines) {
            if (!above && !below) found.push(`${name}: a line without an end`);
            if (above && !near(box.top, lanes.top)) found.push(`${name}: a line starts too low`);
            if (below && !near(box.bottom, lanes.bottom))
              found.push(`${name}: a line ends too soon`);
            if (end !== null && !near(end, body.left))
              found.push(`${name}: a turn misses the branch`);
            if (end !== null && !below && !near(corner, box.bottom))
              found.push(`${name}: a line runs past its turn`);
            if (number && (box.left < number.left || box.right > number.right))
              found.push(`${name}: a line misses the number`);
            if (number && above && !below && box.bottom > number.bottom)
              found.push(`${name}: a line runs past the number`);
            if (box.right > body.left) found.push(`${name}: a line touches the text`);
          }
          if (number && number.right > body.left + 1)
            found.push(`${name}: the number touches the text`);
          const next = rows[index + 1];
          const down = lines.filter(({ below }) => below).map(({ box }) => Math.round(box.left));
          const up =
            next?.lines.filter(({ above }) => above).map(({ box }) => Math.round(box.left)) ?? [];
          if (String(down) !== String(up)) found.push(`${name}: a line is cut before the next row`);
          if (next && !near(lanes.bottom, next.lanes.top))
            found.push(`${name}: a gap in the lines`);
        }
      }
      return found;
    });
    expect(faults, `at ${width} px`).toEqual([]);
  }
});

test("the map stays whole beside the walkthrough and ends above the people", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto(path);
  const map = page.locator("#map");
  const boxOf = async (part: Locator) => (await part.boundingBox())!;
  const header = await boxOf(page.getByRole("banner"));
  const steps = page.locator('[id^="step-"]');
  // Beside the first and the last ones the map can be on its way in or out.
  await steps
    .nth(Math.floor((await steps.count()) / 2))
    .evaluate((node) => node.scrollIntoView({ block: "center" }));
  const parts = [map, ...(await map.getByRole("button").all()), map.getByRole("link", { name: "Large map" })]; // prettier-ignore
  for (const part of parts) {
    await expect(part).toBeInViewport({ ratio: 1 });
    expect((await boxOf(part)).y).toBeGreaterThanOrEqual(header.y + header.height);
  }
  expect((await boxOf(map)).height).toBeGreaterThan(400);

  const cast = page.getByRole("region", { name: "People" });
  await cast.evaluate((node) => node.scrollIntoView({ block: "center" }));
  await expect(cast).toBeInViewport({ ratio: 1 });
  const end = await boxOf(map);
  expect(end.y + end.height).toBeLessThanOrEqual((await boxOf(cast)).y);
});

test.describe("the page at the address of the old guide", () => {
  test("opens what is folded at an old anchor", async ({ page }) => {
    await page.goto(`${guidePath}#down`);
    await expect(page.locator("#down > details")).toHaveAttribute("open", "");
    await expect(page.locator("#down")).toBeInViewport();
    // A link on the page only changes the address.
    await page.locator("#down summary").click();
    await page.goto(`${guidePath}#steps`);
    await page.goto(`${guidePath}#down`);
    await expect(page.locator("#down > details")).toHaveAttribute("open", "");
  });

  test("tells no outcome until a reader opens it", async ({ page }) => {
    await openTold(page, guidePath);
    const outcomes = page.locator("details").filter({ hasText: "Outcome" });
    const pictures = outcomes.getByRole("img", { includeHidden: true });
    await expect(pictures).not.toHaveCount(0);
    await expect(pictures.filter({ visible: true })).toHaveCount(0);
    await outcomes.first().locator("summary").click();
    await expect(outcomes.first().locator("img")).toBeVisible();
  });

  /** The still map shows its ground and every label of the walkthrough, and a pin leads to its step. */
  async function expectStill(page: Page) {
    const map = page.getByRole("region", { name: "Map", exact: true });
    // The still map takes the place of the one that moves once that comes near. A scroll to the old one in that moment does
    // nothing, and so it is repeated.
    await expect(async () => {
      await map.evaluate((node) => node.scrollIntoView({ block: "center" }));
      await expect(map).toBeInViewport({ ratio: 0.9, timeout: 1000 });
    }).toPass();
    await expect(map.locator("canvas")).toHaveCount(0);
    const tiles = map.locator("img");
    await expect(tiles).not.toHaveCount(0);
    for (const tile of await tiles.all())
      await expect.poll(() => tile.evaluate((node) => (node as HTMLImageElement).naturalWidth)).toBeGreaterThan(0); // prettier-ignore
    const labels = await page.locator(".track .label").allTextContents();
    expect(labels.length).toBeGreaterThan(0);
    for (const label of labels) await expect(pinOf(map, label.trim())).toBeInViewport();
    const last = labels.at(-1)!.trim();
    await pinOf(map, last).click();
    await expect(page.locator(".track .label", { hasText: last })).toBeInViewport();
  }

  test("keeps a still map without WebGL", async ({ page }) => {
    await withoutWebGL(page);
    await openTold(page, guidePath);
    await expectStill(page);
  });

  test.describe("without scripts", () => {
    test.use({ javaScriptEnabled: false });
    test("keeps a still map", async ({ page }) => {
      await page.goto(guidePath);
      await expectStill(page);
    });
  });
});
