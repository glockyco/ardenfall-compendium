// The full compendium, built from the invented documents in tests/full by playwright.config.ts.
import { execFile } from "node:child_process";
import { cp, mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import sharp from "sharp";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { fullBuild, fullUrl } from "../playwright.config.ts";
import { compare } from "../scripts/compare.ts";
import { leaks } from "../scripts/leaks.ts";
import { coveredAlong } from "./covered.ts";
import { contrast, ground, meanOf } from "../src/lib/full/contrast.ts";

test.use({ baseURL: fullUrl });

const site = join(import.meta.dirname, "..");
const documents = join(site, "tests/full/documents");
const potion = "/items/draught-of-gloamlight";
const itemPages = [
  "/items",
  potion,
  "/items/gloamgate-key",
  "/items/hat-of-the-moot",
  "/items/kinds/weapons",
  "/items/kinds/armor",
  "/items/kinds/books",
  "/items/quibblewort",
  "/items/the-ledger-of-snorfblatts",
  "/map",
  "/places",
  "/places/invented-fens",
  "/places/zorbleton",
  "/places/zorbleton-cellar",
  "/places/sunken-gribble",
  "/people",
  "/people/merla-thistlewick",
  "/people/old-wimble",
  "/people/ferrywoman-plim",
  "/creatures",
  "/creatures/snorfblatt",
  "/spells",
  "/spells/glimmerbolt",
  "/spells/call-snorfblatt",
  "/spells/wobble-ward",
  "/creatures/burrow-snorfblatt",
];
/** The sources of the version that the page shows. */
const sources = (page: Page) => page.locator("main .where").filter({ visible: true });
const source = (page: Page, name: string) =>
  sources(page).getByRole("listitem").filter({ hasText: name, visible: true });

test("the public build shows nothing of other documents, and the check would notice", async () => {
  const demo = join(site, "demo");
  expect(await leaks(join(site, "build"), documents, demo)).toEqual([]);
  const found = (await leaks(join(site, fullBuild), documents, demo)).join("\n");
  for (const trace of [
    "is about something that only the beta has",
    "is a picture",
    "names Gloamgate Key",
    "leads to /items/gloamgate-key",
  ])
    expect(found).toContain(trace);
});

test("every drawing of an item stands out from the page", async () => {
  const folder = join(site, fullBuild, "pictures");
  const files = (await readdir(folder)).filter((file) => /-[0-9a-f]{8}\.webp$/.test(file));
  expect(files.length).toBeGreaterThan(1);
  for (const file of files) {
    const pixels = await sharp(join(folder, file)).ensureAlpha().raw().toBuffer();
    // A picture that was packed again is off by a hair.
    expect(contrast(meanOf(pixels), ground), file).toBeGreaterThan(2.9);
  }
});

test("both sites show what the documents hold, and nothing else", async () => {
  expect(await compare(join(site, "build"), join(site, "demo"))).toEqual([]);
  expect(await compare(join(site, fullBuild), documents)).toEqual([]);

  const copy = await mkdtemp(join(tmpdir(), "compendium-"));
  try {
    // An item that is no longer published, but still on the site.
    await cp(documents, copy, { recursive: true });
    await rm(join(copy, "items/heron-lance.json"));
    const found = (await compare(join(site, fullBuild), copy)).join("\n");
    for (const trace of [
      "items/heron-lance.html is no part of the site",
      "search.json finds Heron Lance",
      "items/kinds/weapons.html leads to /items/heron-lance",
      "places/zorbleton-cellar.html leads to /items/heron-lance",
      "map/marks.json leads to /items/heron-lance",
    ])
      expect(found).toContain(trace);
    await cp(documents, copy, { recursive: true });
    await rm(join(copy, "places/sunken-gribble.json"));
    const places = (await compare(join(site, fullBuild), copy)).join("\n");
    for (const trace of [
      "places/sunken-gribble.html is no part of the site",
      "search.json leads to /places/sunken-gribble",
    ])
      expect(places).toContain(trace);
    // A part that wasn't built.
    await cp(join(site, fullBuild), join(copy, "build"), { recursive: true });
    await rm(join(copy, "build/map/marks.json"));
    const [picture] = (await readdir(join(copy, "build/pictures"))).filter((file) => /-[0-9a-f]{8}\.webp$/.test(file)); // prettier-ignore
    await rm(join(copy, "build/pictures", picture!));
    const missing = (await compare(join(copy, "build"), documents)).join("\n");
    expect(missing).toContain("map/marks.json wasn't built");
    expect(missing).toContain(`shows /pictures/${picture}, which wasn't built`);
  } finally {
    await rm(copy, { recursive: true });
  }
});

test("the full build stops without its folders", async () => {
  const run = promisify(execFile);
  const build = (...folders: string[]) =>
    run("bun", ["scripts/build-full.ts", ...folders], { cwd: site });
  await expect(build("tests/no-such-folder", "tests/full/images")).rejects.toThrow("no folder");
  await expect(build("tests/full/documents", "tests/no-such-folder")).rejects.toThrow("no folder");
  await expect(build("tests/full/documents")).rejects.toThrow("usage");
});

test("every page of the full build keeps search engines away", async ({ page }) => {
  const files = await readdir(join(site, fullBuild), { recursive: true });
  const pages = files.filter((file) => file.endsWith(".html"));
  expect(pages.length).toBeGreaterThan(itemPages.length);
  for (const file of pages) {
    const response = await page.goto(`/${file.replace(/(index)?\.html$/, "")}`);
    await expect(page.locator('meta[name="robots"]'), file).toHaveAttribute("content", "noindex");
    expect(response?.headers()["x-robots-tag"], file).toBe("noindex");
  }
});

test("a reader picks a version and sees what it does and where it is", async ({ page }) => {
  await page.goto(potion);
  const versions = page.getByRole("navigation", { name: "Versions" });
  await expect(versions.getByRole("link", { name: "Lesser" })).toHaveAttribute(
    "aria-current",
    "true",
  );
  await expect(source(page, "Merla Thistlewick")).toBeVisible();
  await versions.getByRole("link", { name: "Greater" }).click();
  await expect(sources(page).getByRole("listitem")).toHaveCount(1);
  await expect(source(page, "Quaggy End")).toContainText("Crate");
  await page.reload();
  await expect(versions.getByRole("link", { name: "Greater" })).toHaveAttribute(
    "aria-current",
    "true",
  );
  await expect(source(page, "Merla Thistlewick")).toHaveCount(0);
});

test("a page opens with the first version that a player can get", async ({ page }) => {
  await page.goto("/items/hat-of-the-moot");
  const versions = page.getByRole("navigation", { name: "Versions" });
  await expect(versions.getByRole("link", { name: "Greater" })).toHaveAttribute(
    "aria-current",
    "true",
  );
  await versions.getByRole("link", { name: "Lesser" }).click();
  await expect(page.getByText("No known source.")).toBeVisible();
});

test("a source says who has it, where, for how much and what it takes", async ({ page }) => {
  await page.goto(potion);
  await expect(source(page, "Quaggy End").first()).toContainText("Theft");
  await expect(source(page, "Merla Thistlewick")).toContainText("42 Diyuul");
  await expect(source(page, "Odo Pennywhistle")).toContainText("In stock on 44% of days");
  await expect(source(page, "Invented Hollow 0")).toContainText("60% chance");
  await expect(source(page, "Invented Hollow 0")).toContainText("2% to 5% in each");
  await expect(source(page, "Invented Hollow 1").getByRole("link", { name: "Gloamgate Key" })).toHaveAttribute("href", "/items/gloamgate-key"); // prettier-ignore
});

test("the rest of the sources unfolds in place, and what is unconfirmed says why", async ({
  page,
}) => {
  await page.goto(potion);
  await expect(source(page, "Invented Hollow 11")).toHaveCount(0);
  await page
    .getByText(/^\d+ more$/)
    .first()
    .click();
  await expect(source(page, "Invented Hollow 11")).toBeVisible();
  await page.getByText(/^\d+ unconfirmed$/).click();
  await expect(sources(page)).toContainText("It stands on ground that no known way leads to.");
});

test("a recipe shows what goes into it", async ({ page }) => {
  await page.goto(potion);
  const recipe = page.getByRole("region", { name: "Recipe" });
  await expect(recipe.getByRole("link", { name: "Quibblewort" }).first()).toBeVisible();
});

test("an item without a source says so and shows no map", async ({ page }) => {
  await page.goto("/items/quibblewort");
  await expect(page.getByText("No known source.")).toBeVisible();
  await expect(page.getByRole("region", { name: "Map" })).toHaveCount(0);
});

test("the sources and the marks of the map lead to each other, also by key", async ({ page }) => {
  await page.goto("/items/pebble-hammer");
  const map = page.getByRole("region", { name: "Map" });
  await map.getByRole("button", { name: "Zoom in" }).waitFor();
  const mark = page.getByRole("button", { name: "Show Zorbleton Cellar on the map" });
  await mark.press("Enter");
  await expect(mark).toHaveAttribute("aria-pressed", "true");
  await mark.press("Enter");
  await expect(mark).toHaveAttribute("aria-pressed", "false");
  // The only mark lies in the middle of the map, a bit left of the buttons.
  await page.waitForTimeout(1200);
  const frame = map.locator(".live");
  await frame.scrollIntoViewIfNeeded();
  const box = (await frame.boundingBox())!;
  await page.mouse.click(box.x + box.width / 2 - 21, box.y + box.height / 2);
  await expect(mark).toHaveAttribute("aria-pressed", "true");
  await expect(mark).toBeFocused();
});

const rows = (page: Page) => page.getByRole("table").getByRole("rowheader").getByRole("link");

test("a list opens with the strongest things that a player can get", async ({ page }) => {
  await page.goto("/items/kinds/weapons");
  await expect(rows(page).first()).toHaveText("Gander Axe");
  await expect(rows(page)).toHaveCount(12);
  await page.getByRole("button", { name: "Show 1 unconfirmed" }).click();
  await expect(rows(page).last()).toHaveText("Dream Glaive");
  const row = page.getByRole("row", { name: "Dream Glaive" });
  await expect(row).toContainText("Unconfirmed. We know no way to get it.");
  await expect(page.getByRole("columnheader", { name: "Damage" })).toHaveAttribute(
    "aria-sort",
    "descending",
  );
});

test("the keyboard sorts and filters a list, and the address keeps both", async ({ page }) => {
  await page.goto("/items/kinds/weapons");
  await page.getByRole("button", { name: "Damage" }).press("Enter");
  await expect(rows(page).first()).toHaveText("Reed Dagger");
  await expect(rows(page).last()).toHaveText("Gander Axe");
  await page.getByRole("combobox", { name: "Kind" }).selectOption("Shortbow");
  await expect(rows(page)).toHaveText(["Willow Shortbow", "Teasel Shortbow"]);
  await page.getByLabel("Name or effect").fill("teas");
  await expect(rows(page)).toHaveText(["Teasel Shortbow"]);
  await expect(page).toHaveURL(/\?q=teas&type=Shortbow&sort=damage$/);
  await page.reload();
  await expect(rows(page)).toHaveText(["Teasel Shortbow"]);
  await page.getByRole("button", { name: "Clear filters" }).press("Enter");
  await expect(rows(page)).toHaveCount(12);
  await expect(page).toHaveURL(/weapons\?sort=damage$/);
});

test("a list finds an item by the name of a version", async ({ page }) => {
  await page.goto("/items/kinds/weapons?q=hurried");
  await expect(rows(page)).toHaveText(["Moorhen Sabre"]);
});

test("a phone unfolds the filters and names each value", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/items/kinds/weapons");
  await expect(page.getByLabel("Sort by")).toBeHidden();
  await page.getByRole("button", { name: "Filter and sort" }).press("Enter");
  await page.getByLabel("Sort by").selectOption("Weight, lowest first");
  await expect(rows(page).first()).toHaveText("Reed Dagger");
  await expect(page.getByRole("row", { name: "Reed Dagger" })).toContainText(/Damage\s*8/);
});

const search = (page: Page) => page.getByRole("dialog", { name: "Search" });
const first = (page: Page) => search(page).getByRole("option").first();

test("the search finds names in spite of typos", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Search" })).toBeVisible();
  await page.keyboard.press("/");
  const field = search(page).getByRole("combobox");
  await expect(field).toBeFocused();
  for (const [query, name, address] of [
    ["draught of gloamlight", "Draught of Gloamlight", "/items/draught-of-gloamlight"],
    ["draugt gloamlihgt", "Draught of Gloamlight", "/items/draught-of-gloamlight"],
    ["greater gloamlight", "Greater Draught of Gloamlight", "/items/draught-of-gloamlight#greater"],
    ["gloamlight greter", "Greater Draught of Gloamlight", "/items/draught-of-gloamlight#greater"],
    ["gloamgatekey", "Gloamgate Key", "/items/gloamgate-key"],
    ["glomgate", "Gloamgate Key", "/items/gloamgate-key"],
    ["quiblewort", "Quibblewort", "/items/quibblewort"],
    ["quibb", "Quibblewort", "/items/quibblewort"],
    ["snorfblats", "Snorfblatt", "/creatures/snorfblatt"],
    ["leger of snorfblatts", "The Ledger of Snorfblatts", "/items/the-ledger-of-snorfblatts"],
    ["hat moot", "Hat of the Moot", "/items/hat-of-the-moot"],
    ["moorhen saber", "Moorhen Sabre", "/items/moorhen-sabre"],
    ["hurried moorhen", "Hurried Moorhen Sabre", "/items/moorhen-sabre#hurried-moorhen-sabre"],
    ["frostbiet sabre", "Moorhen Sabre of Frostbite", "/items/moorhen-sabre#moorhen-sabre-of-frostbite"], // prettier-ignore
    ["bramblecub", "Bramble Club", "/items/bramble-club"],
    ["oxbwo maul", "Oxbow Maul", "/items/oxbow-maul"],
    ["pebbel hamer", "Pebble Hammer", "/items/pebble-hammer"],
    ["teasle bow", "Teasel Shortbow", "/items/teasel-shortbow"],
    ["zorbelton", "Zorbleton", "/places/zorbleton"],
    ["zorbleton celar", "Zorbleton Cellar", "/places/zorbleton-cellar"],
    ["quagy end", "Quaggy End", "/places/quaggy-end"],
  ] as const) {
    await field.fill(query);
    await expect(first(page).locator("strong"), query).toHaveText(name);
    await expect(first(page), query).toHaveAttribute("href", address);
  }
});

test("a key pressed before the page listens still opens the search", async ({ page }) => {
  await page.route(/\/_app\/immutable\/entry\//, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 600));
    await route.continue();
  });
  for (const path of ["/", "/people"]) {
    await page.goto(path, { waitUntil: "commit" });
    await page.locator("header").waitFor({ state: "attached" });
    await page.keyboard.type("/gloam");
    await expect(search(page).getByRole("combobox")).toHaveValue("gloam");
  }
});

test("a result opens the page at the version, also from the same page", async ({ page }) => {
  await page.goto(potion);
  for (const [query, version] of [
    ["greater gloamlight", "Greater"],
    ["lesser gloamlight", "Lesser"],
  ] as const) {
    await page.keyboard.press("/");
    await search(page).getByRole("combobox").fill(query);
    await expect(first(page)).toBeVisible();
    await page.keyboard.press("Enter");
    await expect(search(page)).toBeHidden();
    await expect(
      page.getByRole("navigation", { name: "Versions" }).getByRole("link", { name: version }),
    ).toHaveAttribute("aria-current", "true");
  }
  // Another item must not keep the version that was open here.
  await page.keyboard.press("/");
  await search(page).getByRole("combobox").fill("gloamgate");
  await expect(first(page)).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Gloamgate Key");
  await expect(source(page, "Snorfblatt")).toContainText("Zorbleton Cellar");
});

test("closing the search doesn't empty what a reader types after opening it again", async ({
  page,
}) => {
  await page.goto(potion);
  await page.keyboard.press("/");
  await search(page).getByRole("combobox").fill("moorhen");
  await expect(first(page)).toBeVisible();
  // All in one step, so that the event of the first closing comes after the typing.
  await search(page).evaluate((dialog: HTMLDialogElement) => {
    dialog.close();
    document.querySelector<HTMLElement>("button[aria-label=Search]")!.click();
    const field = dialog.querySelector("input")!;
    field.value = "gloamgate";
    field.dispatchEvent(new InputEvent("input", { bubbles: true }));
  });
  await expect(first(page)).toContainText("Gloamgate Key");
  await page.keyboard.press("Escape");
  await page.keyboard.press("/");
  await expect(search(page).getByRole("combobox")).toHaveValue("");
});

test("the names load only when a reader searches, and the arrows move through them", async ({
  page,
}) => {
  const loaded: string[] = [];
  page.on("request", (request) => loaded.push(new URL(request.url()).pathname));
  await page.goto(potion);
  await page.waitForLoadState("networkidle");
  expect(loaded).not.toContain("/search.json");
  await page.getByRole("button", { name: "Search" }).press("Enter");
  const field = search(page).getByRole("combobox");
  await field.fill("moorhen");
  await field.fill("the");
  await field.fill("gloam");
  await expect(search(page).getByRole("option")).toHaveCount(2);
  expect(loaded).toContain("/search.json");
  await field.press("ArrowDown");
  await expect(search(page).getByRole("option").nth(1)).toHaveAttribute("aria-selected", "true");
  await expect(field).toHaveAttribute("aria-activedescendant", "search-1");
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map(({ id, nodes }) => [id, nodes[0]?.html])).toEqual([]);
  await page.keyboard.press("Escape");
  await expect(search(page)).toBeHidden();
});

test("the header stands in the same place on every page of the full build", async ({ page }) => {
  for (const width of [390, 1280, 1800]) {
    await page.setViewportSize({ width, height: 800 });
    const places = new Set<string>();
    for (const path of ["/", "/quests/between-a-rock-and-a-hard-place", "/nope", ...itemPages]) {
      await page.goto(path);
      const boxes = await page
        .getByRole("banner")
        .locator(":is(.brand img, .name, nav > a, nav > button)")
        .evaluateAll((parts) =>
          parts.map((part) => {
            const { x, y, width: w, height } = part.getBoundingClientRect();
            return [x, y, w, height];
          }),
        );
      places.add(JSON.stringify(boxes));
    }
    expect([...places], `at ${width} px`).toHaveLength(1);
  }
});

for (const path of itemPages)
  test(`${path} has no accessibility faults and fits every width`, async ({ page }) => {
    for (const width of [320, 390, 768, 1024, 1920]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(path);
      await page.evaluate(async () => {
        document.querySelectorAll("details").forEach((part) => (part.open = true));
        const fades = document.getAnimations().filter((each) => each instanceof CSSTransition);
        // A fade that something cuts short is over too.
        await Promise.allSettled(fades.map((fade) => fade.finished));
      });
      const over = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(over, `${path} at ${width} px`).toBe(0);
    }
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(
      violations.map(({ id, nodes }) => [id, nodes[0]?.html]),
      path,
    ).toEqual([]);
  });

test.describe("without scripts", () => {
  test.use({ javaScriptEnabled: false });

  test("every version and every source can be read", async ({ page }) => {
    await page.goto(potion);
    await expect(page.locator("main .where")).toHaveCount(2);
    await expect(page.locator("main .where").last()).toBeVisible();
    await expect(page.locator("main")).toContainText("Invented Hollow 11");
    await expect(page.locator("main")).toContainText("ground that no known way leads to");
  });
});

for (const path of new Set([...itemPages, "/items/kinds/weapons"]))
  test(`nothing is painted over a text of ${path}`, async ({ page }) => {
    for (const [width, height] of [
      [390, 844],
      [1280, 800],
      [1800, 992],
    ] as const) {
      await page.setViewportSize({ width, height });
      await page.goto(path);
      expect(await coveredAlong(page), `at ${width} px`).toEqual([]);
    }
  });

const part = (page: Page, name: string) => page.getByRole("region", { name, exact: true });
const entry = (within: ReturnType<typeof part>, name: string) =>
  within.getByRole("listitem").filter({ hasText: name });

test("a place page shows what people come for", async ({ page }) => {
  await page.goto("/places/zorbleton");
  await expect(page.getByText("Zorbleton is a town in Invented Fens.")).toBeVisible();
  await expect(entry(part(page, "Quests"), "The Missing Teapot")).toContainText(
    "Starts with Old Wimble",
  );
  const people = part(page, "People");
  await expect(entry(people, "Merla Thistlewick")).toContainText("Sells potions");
  await expect(entry(people, "Merla Thistlewick")).toContainText('Not before "The Missing Teapot"');
  // A trader without a page of their own stands in the list of everything.
  await expect(people.getByText("Trader Fump")).toHaveCount(0);
  await expect(entry(people, "Ferrywoman Plim")).toContainText("Travel to Quaggy End");
  // The prices stand on the page of the person.
  await expect(entry(people, "Ferrywoman Plim")).not.toContainText("Diyuul");
  await expect(page.locator("main").getByText("Barrel")).toBeHidden();
  await part(page, "Interiors").getByRole("link", { name: "Zorbleton Cellar" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Zorbleton Cellar");
  // A find that is unconfirmed stands in the list of everything, with its reason.
  const only = part(page, "Found only here");
  await expect(only.getByRole("listitem")).toHaveCount(3);
  await expect(only.getByRole("link", { name: "Gander Axe" })).toBeVisible();
});

test("a place with nothing special says where it is and what is around it", async ({ page }) => {
  await page.goto("/places/sunken-gribble");
  await expect(page.getByText("Sunken Gribble lies northeast of Zorbleton")).toBeVisible();
  await expect(page.locator("main").getByRole("heading", { level: 2 })).toHaveText(["Nearby"]);
  await expect(page.getByRole("heading", { name: /^Everything in/ })).toHaveCount(0);
});

test("the end of a place page folds away everything that is there", async ({ page }) => {
  const list = (title: string) => {
    const fold = page
      .getByRole("region", { name: /^Everything in/ })
      .getByRole("group")
      .filter({ hasText: title });
    return { fold, open: () => fold.getByText(new RegExp(`^${title} \\(\\d+\\)$`)).click() };
  };
  await page.goto("/places/zorbleton");
  const people = list("People");
  await expect(entry(people.fold, "Zorbleton Villager")).toBeHidden();
  await people.open();
  // One person who stands elsewhere during a quest is still one.
  await expect(entry(people.fold, "Old Wimble")).toHaveCount(1);
  await expect(entry(people.fold, "Zorbleton Villager")).toContainText("(4)");
  await page.goto("/places/zorbleton-cellar");
  const creatures = list("Creatures");
  await creatures.open();
  await expect(entry(creatures.fold, "Snorfblatt").first()).toContainText("Level 4 to 7");
  await expect(creatures.fold.getByText("May need a jump, climb, swim or drop.")).toBeVisible();
  const doors = list("Locked doors");
  await doors.open();
  await expect(entry(doors.fold, "Pantry Door")).toContainText("Gloamgate Key");
});

test("a place page leads to its maps", async ({ page }) => {
  await page.goto("/places/zorbleton-cellar");
  await page.getByRole("link", { name: "World map" }).click();
  await expect(page).toHaveURL(/mark=interiors\/zorbleton-cellar/);
  await page.goBack();
  await page.getByRole("link", { name: "Large map" }).click();
  await expect(page).toHaveURL(/inside=zorbleton-cellar/);
});

test("the rows of a place and the marks of its map lead to each other", async ({ page }) => {
  await page.goto("/places/zorbleton");
  const map = page.getByRole("region", { name: "Map" });
  await map.getByRole("button", { name: "Zoom in" }).waitFor();
  const quest = page.getByRole("button", { name: "Show The Missing Teapot on the map" });
  const cellar = page.getByRole("button", { name: "Show Zorbleton Cellar on the map" });
  await cellar.click();
  await expect(cellar).toHaveAttribute("aria-pressed", "true");
  await quest.click();
  await expect(cellar).toHaveAttribute("aria-pressed", "false");
  await quest.click();
  await expect(quest).toHaveAttribute("aria-pressed", "false");
  const frame = map.locator(".live");
  await frame.scrollIntoViewIfNeeded();
  const box = (await frame.boundingBox())!;
  // The map moves to the quest only from where its mark is out of sight.
  for (let step = 0; step < 3; step++) await map.getByRole("button", { name: "Zoom in" }).click();
  for (let drag = 0; drag < 4; drag++) {
    await page.mouse.move(box.x + 20, box.y + 20);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width - 80, box.y + box.height - 20, { steps: 3 });
    await page.mouse.up();
  }
  await quest.click();
  await page.waitForTimeout(500);
  await quest.click();
  await expect(quest).toHaveAttribute("aria-pressed", "false");
  // The mark is in sight again, on the height of the middle. Pointing at it shows its name.
  const name = map.getByText("The Missing Teapot", { exact: true });
  const y = box.y + box.height / 2;
  await expect(async () => {
    for (let x = box.x + 60; x < box.x + box.width - 80 && !(await name.isVisible()); x += 12)
      await page.mouse.move(x, y);
    await expect(name).toBeVisible({ timeout: 100 });
  }).toPass();
  await page.mouse.down();
  await page.mouse.up();
  await expect(quest).toHaveAttribute("aria-pressed", "true");
});

test("the list of places leads to every place by its region", async ({ page }) => {
  await page.goto("/places");
  const region = part(page, "Invented Fens");
  await expect(region.getByRole("heading").first().getByRole("link")).toHaveAttribute("href", "/places/invented-fens"); // prettier-ignore
  await page.getByRole("searchbox", { name: "Name" }).fill("zorbleton c");
  await expect(page.locator("main .card")).toHaveCount(1);
  await page.locator("main .card").getByRole("link").click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Zorbleton Cellar");
});
