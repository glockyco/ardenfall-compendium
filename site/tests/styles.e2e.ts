// The pages of the full site share one look. This opens an example of every kind of page and compares the computed
// styles, so that a page with a link, a card or a heading of its own fails. The examples are picked by what they are.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { fullUrl } from "../playwright.config.ts";
import type {
  CreatureDocument,
  FactionDocument,
  ItemDocument,
  PersonDocument,
  PlaceDocument,
  QuestDocument,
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
const trader = first<PersonDocument>("people", "trader", ({ sells }) => sells.length > 1);
const creature = first<CreatureDocument>("creatures", "creature with drops", ({ drops }) => drops.length > 0); // prettier-ignore
const spell = first<SpellDocument>("spells", "spell with several strengths", ({ castings }) => castings.length > 1); // prettier-ignore
const quest = first<QuestDocument>("quests", "quest with a choice", ({ steps }) => steps.some(({ choice }) => choice !== null)); // prettier-ignore
const faction = first<FactionDocument>("factions", "faction with something to gain", ({ gains }) => gains.length > 0); // prettier-ignore
const pages = [
  "/items",
  listUrl(kindOf(several.type)),
  `/items/${several.address}`,
  `/items/${single.address}`,
  ...places.map((address) => `/places/${address}`),
  "/places",
  "/people",
  `/people/${trader.address}`,
  "/creatures",
  `/creatures/${creature.address}`,
  "/spells",
  `/spells/${spell.address}`,
  "/factions",
  `/factions/${faction.address}`,
  "/quests",
  `/quests/${quest.address}`,
];

/** What has to look the same wherever it stands. */
const alike = [
  "main a:not(.button, nav a, .card a)",
  "main .card a",
  "main .card .name",
  "main h1",
  "main section.h2 > h2",
  "main section.h3 > :is(h2, h3)",
];

/** The styles of everything that each selector finds, with a text that has it. */
const stylesOf = (page: Page) =>
  page.evaluate((selectors) => {
    const look = (part: Element) => {
      const { color, textDecorationLine, textDecorationColor, textDecorationThickness, fontFamily, fontSize } = getComputedStyle(part); // prettier-ignore
      if (part.localName === "a")
        return textDecorationLine === "none"
          ? `${color}, no line`
          : `${color}, ${textDecorationLine} ${textDecorationColor} ${textDecorationThickness}`;
      return `${color}, ${fontFamily.includes("Display") ? "display" : "text"} ${fontSize}`;
    };
    return selectors.map((selector) =>
      [...document.querySelectorAll(selector)]
        .filter((part) => part.checkVisibility() && part.textContent?.trim())
        .map((part): [string, string] => [look(part), part.textContent!.trim().slice(0, 40)]),
    );
  }, alike);

for (const [width, height] of [
  [1280, 900],
  [390, 844],
] as const)
  test(`links, cards, titles and headings look the same on every page at ${width} px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    const found = alike.map(() => new Map<string, string>());
    const spots = new Map<string, string>();
    for (const path of [...pages, "/map"]) {
      await page.goto(path);
      // The title of the map is only for screen readers.
      const looks = await stylesOf(page);
      for (const [index, styles] of (path === "/map" ? looks.slice(0, 1) : looks).entries())
        for (const [style, text] of styles)
          if (!found[index]!.has(style)) found[index]!.set(style, `${path}: ${text}`);
      if (path === "/map") continue;
      const title = page.getByRole("heading", { level: 1 });
      const isOnPicture = await title.evaluate((part) => part.closest("header")?.querySelector("img[fetchpriority]")?.checkVisibility() && getComputedStyle(part.closest("header")!).overflow === "hidden"); // prettier-ignore
      if (isOnPicture) continue;
      const { x, y } = (await title.boundingBox())!;
      spots.set(`${Math.round(x)}, ${Math.round(y)}`, path);
    }
    for (const [index, styles] of found.entries())
      expect.soft([...styles], alike[index]).toHaveLength(1);
    expect.soft([...spots], "the title of a page without a wide picture").toHaveLength(1);
  });
