// The pages and the list of spells, built from the invented documents in tests/full. Each test picks its spell by
// the state that it is about, so that other documents can replace these.
import { existsSync, readdirSync, readFileSync } from "node:fs";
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
  "spell with several things that cast it",
  ({ castings }) => new Set(castings.map(({ item }) => item.name)).size > 1,
);
/** A strength with its numbers and all ways to get it. */
const strength = (page: Page, name: string) =>
  page
    .locator("main tbody")
    .filter({ has: page.getByRole("rowheader").getByRole("link", { name, exact: true }) });

const filmed = find("spell with a clip", ({ address }) =>
  existsSync(join(folder, "../photos/spells", address, "cast.webm")),
);
test("a clip loads and plays only after a press, moves nothing and gives the picture back", async ({
  page,
}) => {
  const asked: string[] = [];
  page.on(
    "request",
    (request) => void (/\/cast\./.test(request.url()) && asked.push(request.url())),
  );
  await page.goto(`/spells/${filmed.address}`);
  const button = page.getByRole("button", { name: `Play clip of ${filmed.name}` });
  await expect(button).toBeVisible();
  await expect(page.locator("video")).toHaveCount(0);
  expect(asked).toEqual([]);
  const places = () =>
    page.evaluate(() =>
      [...document.querySelectorAll("h1, h2, table")].map(
        (each) => each.getBoundingClientRect().top,
      ),
    );
  // The fonts of the site move the lines once they arrive.
  await page.evaluate(() => document.fonts.ready);
  const before = await places();
  await button.click();
  await expect(page.locator("video")).toHaveCount(1);
  expect(await places()).toEqual(before);
  await expect(page.locator("video")).toHaveCount(0);
  await expect(button).toBeVisible();
  expect(asked).toHaveLength(1);
});

test("the numbers follow the character that the reader sets", async ({ page }) => {
  await page.goto(`/spells/${several.address}`);
  const growing = several.castings.find(
    ({ effects, minimumSkill }) =>
      minimumSkill !== null && effects.some(({ grows }) => grows !== null),
  )!;
  const own = strength(page, growing.item.name);
  const before = await own.getByRole("cell").first().innerText();
  await page.getByText("Change", { exact: true }).click();
  const skill = page.getByRole("spinbutton").last();
  await skill.fill("100");
  await skill.press("Tab");
  await expect(own.getByRole("cell").first()).not.toHaveText(before);
});

test("the picture at the top fills its frame and no more, so the frame shows its middle", async ({
  page,
}) => {
  await page.goto("/spells/glimmerbolt");
  const picture = page.locator("main header .scene img");
  for (const width of [390, 1280, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    const [own, frame] = await Promise.all([picture.boundingBox(), page.locator("main header .scene").boundingBox()]); // prettier-ignore
    expect(own!.height, `at ${width} px`).toBeCloseTo(frame!.height, 0);
  }
});
