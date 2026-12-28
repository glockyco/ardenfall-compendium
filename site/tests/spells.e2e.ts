// The pages and the list of spells, built from the invented documents in tests/full. Each test picks its spell by
// the state that it is about, so that other documents can replace these.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { fullUrl } from "../playwright.config.ts";
import type { SpellDocument } from "../../pipeline/src/publish/document.ts";
import { forNewcomer } from "./newcomer.ts";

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
const summoning = find("spell that summons a creature", ({ castings }) =>
  castings.every(({ summons }) => summons?.page != null),
);
const single = find("spell with two attacks", ({ castings }) => castings.every(({ slot }) => slot !== null)); // prettier-ignore
const title = (page: Page) => page.getByRole("heading", { level: 1 });
/** A strength with its numbers and all ways to get it. */
const strength = (page: Page, name: string) =>
  page
    .locator("main tbody")
    .filter({ has: page.getByRole("rowheader").getByRole("link", { name, exact: true }) });

test("each strength says what it does, what it costs and where it is", async ({ page }) => {
  await page.goto(`/spells/${several.address}`);
  await expect(title(page)).toHaveText(several.name);
  for (const { item, effects, manaCost, manaNeeded, source } of several.castings) {
    const own = strength(page, item.name);
    await expect(own).toBeVisible();
    // The number of the effect and the mana stand in columns of their own.
    for (const number of [/\d+(?:\.\d+)?/.exec(forNewcomer(effects.at(-1)!))![0], `${manaCost}`])
      await expect(own.getByRole("cell").getByText(number, { exact: true })).toHaveCount(1);
    if (manaNeeded !== null && manaNeeded > manaCost!)
      await expect(own).toContainText(`You need at least ${manaNeeded} Mana`);
    await expect(own).toContainText(source?.place?.name ?? "No known source");
  }
  // What nobody is known to get stands below a heading that says so.
  await expect(page.getByRole("rowheader", { name: /, unconfirmed$/ }).first()).toBeVisible();
});

test("a summoning spell says what comes at each strength, and leads there", async ({ page }) => {
  await page.goto(`/spells/${summoning.address}`);
  for (const { item, summons } of summoning.castings)
    for (const number of [summons!.forms[0]!.health, summons!.forms[0]!.hardestHit])
      await expect(
        strength(page, item.name).getByRole("cell", { name: `${number}` }),
      ).not.toHaveCount(0);
  await page
    .getByRole("main")
    .getByRole("link", { name: summoning.castings[0]!.summons!.page!.name })
    .first()
    .click();
  await expect(title(page)).toHaveText(summoning.castings[0]!.summons!.page!.name);
});

test("a summoned creature leads back to its spell", async ({ page }) => {
  await page.goto(`/creatures/${summoning.castings[0]!.summons!.page!.address}`);
  await page
    .getByRole("region", { name: "Summoned by" })
    .getByRole("link", { name: summoning.name })
    .click();
  await expect(title(page)).toHaveText(summoning.name);
});

test("a spell that only one thing casts opens with its numbers and that thing", async ({
  page,
}) => {
  const [casting] = single.castings;
  await page.goto(`/spells/${single.address}`);
  const facts = page.locator("header").getByRole("definition");
  await expect(facts.getByRole("link", { name: casting!.item.name })).toHaveAttribute("href", `/items/${casting!.item.address}`); // prettier-ignore
  await expect(facts.filter({ hasText: `${casting!.manaCost}` }).first()).toBeVisible();
  // Each button of the stave has its own number.
  for (const { effects } of single.castings)
    await expect(facts.filter({ hasText: /\d+(?:\.\d+)?/.exec(forNewcomer(effects.at(-1)!))![0] }).first()).toBeVisible(); // prettier-ignore
});

test("an item leads to its spell", async ({ page }) => {
  const [casting] = single.castings;
  await page.goto(`/items/${casting!.item.address}`);
  await page.getByRole("definition").getByRole("link", { name: single.name }).click();
  await expect(title(page)).toHaveText(single.name);
  // Both attacks of a stave stand on one page, each with its button.
  for (const { slot, effects } of single.castings)
    await expect(page.locator("main")).toContainText(
      `${slot} (${slot === "Primary" ? "left" : "right"} mouse button): ${effects[0]!.text}`,
    );
});

test("the list says how to cast and shows every spell below its kind of magic", async ({
  page,
}) => {
  await page.goto("/spells");
  await page.getByText("Casting spells").click();
  await expect(page.getByText(/press a number key/)).toBeVisible();
  for (const { name, skill, castings } of spells) {
    const row = page.getByRole("region", { name: skill! }).getByRole("row", { name });
    await expect(row.getByRole("link", { name, exact: true })).toBeVisible();
    // The row is about one thing that casts it, with the Mana that this one asks for.
    const tools = castings.map(({ item }) => item.name);
    const tool = (await row.getByRole("link").allTextContents()).find((text) => tools.includes(text.trim()))!; // prettier-ignore
    const { manaCost, manaNeeded } = castings.find(({ item }) => item.name === tool.trim())!;
    await expect(row).toContainText(`${manaNeeded ?? manaCost}`);
  }
  // One line stands for all strengths that a player can get.
  await expect(page.getByRole("row", { name: summoning.name })).toContainText(/Summons .+ to fight for you/); // prettier-ignore
});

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
  const before = await places();
  await button.click();
  await expect(page.locator("video")).toHaveCount(1);
  expect(await places()).toEqual(before);
  await expect(page.locator("video")).toHaveCount(0);
  await expect(button).toBeVisible();
  expect(asked).toHaveLength(1);
});

test("a spell without a picture shows its symbol and no button", async ({ page }) => {
  const plain = find(
    "spell without a clip",
    ({ address }) => !existsSync(join(folder, "../photos/spells", address)),
  );
  await page.goto(`/spells/${plain.address}`);
  await expect(title(page)).toHaveText(plain.name);
  await expect(page.getByRole("button", { name: /clip/ })).toHaveCount(0);
});

test("the numbers follow the character that the reader sets", async ({ page }) => {
  await page.goto(`/spells/${several.address}`);
  const growing = several.castings.find(
    ({ effects, minimumSkill, unconfirmed }) =>
      unconfirmed === null && minimumSkill !== null && effects.some(({ grows }) => grows !== null),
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

test("the page of a thing with several strengths compares each of them with what else casts the spell", async ({
  page,
}) => {
  const thingsOf = ({ castings }: SpellDocument) =>
    Map.groupBy(castings, ({ item }) => item.address);
  const compared = find(
    "spell of a thing with two proven strengths and of another thing",
    (spell) => {
      const things = [...thingsOf(spell).values()];
      return things.length > 1 && things.some((own) => own.filter(({ unconfirmed }) => unconfirmed === null).length > 1); // prettier-ignore
    },
  );
  const things = [...thingsOf(compared)];
  const [address, own] = things.find(([, all]) => all.length > 1)!;
  const errors: string[] = [];
  page.on("pageerror", ({ message }) => errors.push(message));
  await page.goto(`/items/${address}`);
  const table = page.getByRole("region", { name: `${compared.name} compared` });
  // Only once the scripts of the page have run, a fault takes the page away.
  await page.keyboard.press("/");
  await expect(page.locator("input:focus")).toBeVisible();
  await expect(title(page)).toBeVisible();
  for (const { item } of compared.castings)
    await expect(table.getByRole("rowheader", { name: item.name, exact: true })).toHaveCount(1);
  expect(own.length).toBeGreaterThan(1);
  expect(errors).toEqual([]);
});
