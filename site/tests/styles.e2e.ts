// The pages of the full site share one look. This opens an example of every kind of page and compares the computed
// styles, so that a page with a link, a card or a heading of its own fails. The examples are picked by what they are.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { fullUrl } from "../playwright.config.ts";
import type {
  CreatureDocument,
  ItemDocument,
  PersonDocument,
  PlaceDocument,
  SpellDocument,
} from "../../pipeline/src/publish/document.ts";
import { kindOf, listUrl } from "../src/lib/full/kinds.ts";

test.use({ baseURL: fullUrl });

const documents = join(import.meta.dirname, "full/documents");
const all = <T>(folder: string) =>
  readdirSync(join(documents, folder)).map(
    (file) => JSON.parse(readFileSync(join(documents, folder, file), "utf8")) as T,
  );
function first<T>(folder: string, what: string, fits: (row: T) => boolean): T {
  const row = all<T>(folder).find(fits);
  if (!row) throw new Error(`the documents hold no ${what}`);
  return row;
}
const several = first<ItemDocument>("items", "item with versions and many sources", ({ versions }) =>
  versions.length > 1 && versions.some(({ sources }) => sources.length > 5)); // prettier-ignore
const single = first<ItemDocument>("items", "item with one version", ({ versions }) => versions.length === 1); // prettier-ignore
/** An example of every type of place, such as a region or an interior. */
const places = [
  ...new Map(all<PlaceDocument>("places").map((place) => [place.type, place.address])).values(),
];
const full = first<PlaceDocument>(
  "places",
  "place with finds",
  ({ finds }) => finds.length > 0,
).address;
const trader = first<PersonDocument>("people", "trader", ({ sells }) => sells.length > 1);
const creature = first<CreatureDocument>("creatures", "creature with drops", ({ drops }) => drops.length > 0); // prettier-ignore
const spell = first<SpellDocument>("spells", "spell with several strengths", ({ castings }) => castings.length > 1); // prettier-ignore
const pages = [
  "/items",
  listUrl(kindOf(several.type)),
  `/items/${several.address}`,
  `/items/${single.address}`,
  ...places.map((address) => `/places/${address}`),
  `/places/${full}/all`,
  "/places",
  "/people",
  `/people/${trader.address}`,
  "/creatures",
  `/creatures/${creature.address}`,
  "/spells",
  `/spells/${spell.address}`,
];

/** The styles of everything that a selector finds, each with a text that has it. */
const stylesOf = (page: Page, selector: string) =>
  page.locator(selector).evaluateAll((parts) =>
    parts
      .filter((part) => part.checkVisibility() && part.textContent?.trim())
      .map((part): [style: string, text: string] => {
        const { color, textDecorationLine, textDecorationColor, textDecorationThickness, fontFamily, fontSize } = getComputedStyle(part); // prettier-ignore
        const line = textDecorationLine === "none" ? "no line" : `${textDecorationLine} ${textDecorationColor} ${textDecorationThickness}`; // prettier-ignore
        const isDisplay = fontFamily.includes("Display");
        const look = part.localName === "a" ? `${color}, ${line}` : `${color}, ${isDisplay ? "display" : "text"} ${fontSize}`; // prettier-ignore
        return [look, part.textContent!.trim().slice(0, 40)];
      }),
  );
/** Every style of all pages, with one place for each. */
async function collect(page: Page, selector: string, on: readonly string[] = pages) {
  const found = new Map<string, string>();
  for (const path of on) {
    await page.goto(path);
    for (const [style, text] of await stylesOf(page, selector))
      if (!found.has(style)) found.set(style, `${path}: ${text}`);
  }
  expect(found.size, `nothing matches ${selector}`).toBeGreaterThan(0);
  return Object.fromEntries(found);
}

for (const [width, height] of [
  [1280, 900],
  [390, 844],
] as const)
  test.describe(`at ${width} px`, () => {
    test.use({ viewport: { width, height } });

    test("a link looks the same on every page, and so does the name of a card", async ({
      page,
    }) => {
      const inText = "main a:not(.button, nav a, .card a)";
      const links = await collect(page, inText, [...pages, "/map"]);
      expect(Object.keys(links), JSON.stringify(links, null, 2)).toHaveLength(1);
      const cards = await collect(page, "main .card a");
      expect(Object.keys(cards), JSON.stringify(cards, null, 2)).toHaveLength(1);
      const names = await collect(page, "main .card .name");
      expect(Object.keys(names), JSON.stringify(names, null, 2)).toHaveLength(1);
    });

    test("titles and the headings of the parts have one size each", async ({ page }) => {
      for (const selector of ["main h1", "main section.h2 > h2", "main section.h3 > :is(h2, h3)"]) {
        const heads = await collect(page, selector);
        expect(Object.keys(heads), `${selector} ${JSON.stringify(heads, null, 2)}`).toHaveLength(1);
      }
    });

    test("the title stands at the same spot of every page without a wide picture", async ({
      page,
    }) => {
      const spots = new Map<string, string>();
      for (const path of pages) {
        await page.goto(path);
        const title = page.getByRole("heading", { level: 1 });
        const isOnPicture = await title.evaluate((part) => part.closest("header")?.querySelector("img[fetchpriority]")?.checkVisibility() && getComputedStyle(part.closest("header")!).overflow === "hidden"); // prettier-ignore
        if (isOnPicture) continue;
        const { x, y } = (await title.boundingBox())!;
        spots.set(`${Math.round(x)}, ${Math.round(y)}`, path);
      }
      expect([...spots.keys()], JSON.stringify([...spots])).toHaveLength(1);
    });
  });
