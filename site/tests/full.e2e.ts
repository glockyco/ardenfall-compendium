// The full compendium, built from the invented documents in tests/full by playwright.config.ts.
import { execFile } from "node:child_process";
import { cp, mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { fullBuild, fullUrl } from "../playwright.config.ts";
import { compare } from "../scripts/compare.ts";
import { leaks } from "../scripts/leaks.ts";
import { coveredAlong } from "./covered.ts";
import type { ItemDocument, PlacesDocument } from "../../pipeline/src/publish/document.ts";
import { best, confirmed, goTo, groupOf, numbers, placeKey } from "../src/lib/full/sources.ts";
import { misplacedItem, type ItemSpots } from "./drawn.ts";

test.use({ baseURL: fullUrl });

const site = join(import.meta.dirname, "..");
const documents = join(site, "tests/full/documents");
const potion = "/items/draught-of-gloamlight";
const itemPages = [
  "/items",
  potion,
  `${potion}/all`,
  "/items/gloamgate-key",
  "/items/hat-of-the-moot",
  "/items/kinds/weapons",
  "/items/kinds/armor",
  "/items/kinds/books",
  "/items/quibblewort",
  "/items/the-ledger-of-snorfblatts",
  "/map",
];
const table = (page: Page) => page.getByRole("table", { name: /^Sources of/ });
const versions = (page: Page) =>
  page.getByRole("heading", { level: 2, name: /Draught of Gloamlight/ });
const mapNumbers = (page: Page) => page.getByRole("region", { name: "Map" }).locator(".map-number");

test("the public build shows nothing of the documents, and the check would notice", async () => {
  expect(await leaks(join(site, "build"), documents)).toEqual([]);
  const found = (await leaks(join(site, fullBuild), documents)).join("\n");
  for (const trace of ["is a page", "is a picture", "names Gloamgate Key", "links to"])
    expect(found).toContain(trace);
});

test("both sites show what the documents hold, and nothing else", async () => {
  expect(await compare(join(site, "build"), "none")).toEqual([]);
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
      "map/marks.json leads to /items/heron-lance",
    ])
      expect(found).toContain(trace);
    // A part that wasn't built.
    await cp(join(site, fullBuild), join(copy, "build"), { recursive: true });
    await rm(join(copy, "build/map/marks.json"));
    expect(await compare(join(copy, "build"), documents)).toEqual(["map/marks.json wasn't built"]);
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

test("a reader picks a version and sees its sources", async ({ page }) => {
  await page.goto(potion);
  await expect(versions(page)).toHaveText("Lesser Draught of Gloamlight");
  await page
    .getByRole("navigation", { name: "Versions" })
    .getByRole("link", { name: /^Greater/ })
    .click();
  await expect(versions(page)).toHaveText("Greater Draught of Gloamlight");
  await expect(table(page).getByRole("row")).toHaveCount(2);
  await expect(mapNumbers(page)).toHaveText(["1"]);
  await page.reload();
  await expect(versions(page)).toHaveText("Greater Draught of Gloamlight");
});

test("a page opens with the first version that a player can get", async ({ page }) => {
  await page.goto("/items/hat-of-the-moot");
  await expect(page.getByRole("heading", { level: 2, name: /Moot/ })).toHaveText(
    "Greater Hat of the Moot",
  );
  const lesser = page.getByRole("link", { name: /^Lesser/ });
  await expect(lesser).toContainText("No known source");
  await lesser.click();
  await expect(page.getByText("No known source.")).toBeVisible();
});

test("a long list opens in place and says how much it left out", async ({ page }) => {
  await page.goto(potion);
  await expect(table(page).getByText("4 of 12")).toBeVisible();
  await expect(table(page).getByRole("cell", { name: "Invented Hollow 11" })).toHaveCount(0);
  await page.getByRole("link", { name: "All 18 sources" }).click();
  await expect(table(page).getByRole("cell", { name: "Invented Hollow 11" })).toBeVisible();
  await expect(table(page).getByText("4 of 12")).toHaveCount(0);
  expect(new URL(page.url()).pathname).toBe(potion);
});

test("unconfirmed sources stand apart, with the reason", async ({ page }) => {
  await page.goto(potion);
  const reason = page.getByText("It stands on ground that no known way leads to.");
  await expect(reason).toHaveCount(0);
  await page.getByRole("link", { name: "1 unconfirmed source" }).click();
  await expect(page.getByRole("table", { name: /^Unconfirmed sources/ })).toContainText(
    "It stands",
  );
  await expect(reason).toBeVisible();
  // The good sources stay as they were.
  await expect(table(page).getByText("4 of 12")).toBeVisible();
});

test("a row says what the source costs the reader", async ({ page }) => {
  await page.goto(potion);
  const row = (name: string) => table(page).getByRole("row").filter({ hasText: name });
  await expect(row("Quaggy End").first()).toContainText("Theft");
  await expect(row("Merla Thistlewick")).toContainText("Always in stock");
  await expect(row("Odo Pennywhistle")).toContainText("In stock on 44% of days");
  await expect(row("Invented Hollow 1")).toContainText("Key or lockpick: Hard Gloamgate Key");
  await expect(row("Invented Hollow 0")).toContainText("60%");
  await expect(row("Invented Hollow 0")).toContainText("1 in 50 to 1 in 20 each");
});

test("an item without a source says so and shows no map", async ({ page }) => {
  await page.goto("/items/quibblewort");
  await expect(page.getByText("No known source.")).toBeVisible();
  await expect(page.getByRole("region", { name: "Map" })).toHaveCount(0);
});

test("the numbers of the table and of the map lead to each other", async ({ page }) => {
  await page.goto(potion);
  await mapNumbers(page).first().waitFor();
  const inTable = await table(page).getByRole("button").allTextContents();
  const unique = [...new Set(inTable.map((text) => text.trim()))].sort();
  expect((await mapNumbers(page).allTextContents()).sort()).toEqual(unique);
  await table(page).getByRole("button", { name: "4, show on map" }).first().press("Enter");
  await expect(page.getByRole("button", { name: /^4: Invented Hollow 0/ })).toHaveClass(/picked/);
  await page.getByRole("button", { name: /^5: Invented Hollow 1/ }).press("Enter");
  await expect(table(page).getByRole("button", { name: "5, show on map" })).toBeFocused();
});

test("with reduced motion, a number out of sight comes into view in one step", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(potion);
  await mapNumbers(page).first().waitFor();
  const map = page.getByRole("region", { name: "Map" });
  const show = table(page).getByRole("button", { name: "4, show on map" }).first();
  /** The places of the number in the frames after the press, and what faded meanwhile. */
  const press = async () => {
    await show.evaluate((button) => {
      const pane = document.querySelector('[role="region"][aria-label="Map"]')!;
      const mark = [...pane.querySelectorAll<HTMLElement>(".map-number")].find(
        (each) => each.textContent === "4",
      )!;
      const seen = { places: [mark.style.transform], fades: 0 };
      Object.assign(window, { seen });
      const look = () => {
        if (mark.style.transform !== seen.places.at(-1)) seen.places.push(mark.style.transform);
        const isDim = getComputedStyle(pane.querySelector("[role=group]")!).opacity !== "1";
        if (isDim || pane.getAnimations({ subtree: true }).length > 0) seen.fades++;
        requestAnimationFrame(look);
      };
      (button as HTMLElement).click();
      requestAnimationFrame(look);
    });
    await page.waitForTimeout(600);
    return page.evaluate(
      () => (window as unknown as { seen: { places: string[]; fades: number } }).seen,
    );
  };
  // All numbers are in sight at first, so only the mark changes.
  expect(await press()).toMatchObject({ places: { length: 1 }, fades: 0 });
  await expect(map.locator(".picked")).toHaveText("4");
  for (let step = 0; step < 3; step++)
    await map.getByRole("button", { name: "Zoom in" }).press("Enter");
  await map.getByRole("group").focus();
  for (let step = 0; step < 12; step++) await page.keyboard.press("ArrowLeft");
  await page.waitForTimeout(300);
  expect(await press()).toMatchObject({ places: { length: 2 }, fades: 0 });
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
    ["snorfblats", "The Ledger of Snorfblatts", "/items/the-ledger-of-snorfblatts"],
    ["leger of snorfblatts", "The Ledger of Snorfblatts", "/items/the-ledger-of-snorfblatts"],
    ["hat moot", "Hat of the Moot", "/items/hat-of-the-moot"],
    ["moorhen saber", "Moorhen Sabre", "/items/moorhen-sabre"],
    ["hurried moorhen", "Hurried Moorhen Sabre", "/items/moorhen-sabre#hurried-moorhen-sabre"],
    ["frostbiet sabre", "Moorhen Sabre of Frostbite", "/items/moorhen-sabre#moorhen-sabre-of-frostbite"], // prettier-ignore
    ["bramblecub", "Bramble Club", "/items/bramble-club"],
    ["oxbwo maul", "Oxbow Maul", "/items/oxbow-maul"],
    ["pebbel hamer", "Pebble Hammer", "/items/pebble-hammer"],
    ["teasle bow", "Teasel Shortbow", "/items/teasel-shortbow"],
    ["zorbelton", "Zorbleton", "/map?mark=places/zorbleton"],
    ["zorbleton celar", "Zorbleton Cellar", "/map?mark=interiors/zorbleton-cellar"],
    ["quagy end", "Quaggy End", "/map?mark=places/quaggy-end"],
  ] as const) {
    await field.fill(query);
    await expect(first(page).locator("strong"), query).toHaveText(name);
    await expect(first(page), query).toHaveAttribute("href", address);
  }
});

test("a result opens the page at the version, also from the same page", async ({ page }) => {
  await page.goto(potion);
  for (const [query, version] of [
    ["greater gloamlight", "Greater Draught of Gloamlight"],
    ["lesser gloamlight", "Lesser Draught of Gloamlight"],
  ] as const) {
    await page.keyboard.press("/");
    await search(page).getByRole("combobox").fill(query);
    await expect(first(page)).toBeVisible();
    await page.keyboard.press("Enter");
    await expect(search(page)).toBeHidden();
    await expect(versions(page)).toHaveText(version);
  }
  // Another item must not keep the version that was open here.
  await page.keyboard.press("/");
  await search(page).getByRole("combobox").fill("gloamgate");
  await expect(first(page)).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Gloamgate Key");
  await expect(table(page)).toBeVisible();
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

test("no number or name on the map covers another", async ({ page }) => {
  for (const width of [320, 390, 768, 1280, 1920]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto(potion);
    await page.getByRole("region", { name: "Map" }).scrollIntoViewIfNeeded();
    await mapNumbers(page).first().waitFor();
    for (const press of ["", "Zoom out", "Zoom out", "Zoom in", "Zoom in", "Zoom in"]) {
      const button = page.getByRole("button", { name: press });
      if (press && (await button.isEnabled())) await button.press("Enter");
      const covered = () =>
        page.locator(".map-number, .map-name").evaluateAll((marks) => {
          const boxes = marks
            .filter((mark) => getComputedStyle(mark).visibility === "visible")
            .map((mark) => ({ mark, box: mark.getBoundingClientRect() }));
          return boxes.flatMap(({ mark, box }, index) =>
            boxes.slice(index + 1).flatMap(({ mark: other, box: next }) => {
              const round = mark.matches("button") && other.matches("button");
              const apart = Math.hypot(box.x - next.x, box.y - next.y);
              const free = round
                ? apart >= box.width - 0.5
                : box.right <= next.left ||
                  next.right <= box.left ||
                  box.bottom <= next.top ||
                  next.bottom <= box.top;
              return free ? [] : [`${mark.textContent} and ${other.textContent}`];
            }),
          );
        });
      await expect.poll(covered, `${press} at ${width} px`).toEqual([]);
    }
  }
});

test("the header stands in the same place on every page of the full build", async ({ page }) => {
  for (const width of [390, 1280, 1800]) {
    await page.setViewportSize({ width, height: 800 });
    const places = new Set<string>();
    for (const path of ["/", "/quests/between-a-rock-and-a-hard-place", "/nope", ...itemPages]) {
      // The `all` pages run no scripts, so they leave the room of the search button empty.
      await page.goto(path);
      const boxes = await page
        .locator("header :is(.brand img, .name, nav > a, nav > button)")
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

test("item pages have no accessibility faults and fit every width", async ({ page }) => {
  for (const path of itemPages) {
    for (const width of [320, 390, 768, 1024, 1920]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(path);
      await page.evaluate(async () => {
        document.querySelectorAll("details").forEach((part) => (part.open = true));
        const fades = document.getAnimations().filter((each) => each instanceof CSSTransition);
        await Promise.all(fades.map((fade) => fade.finished));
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
  }
});

test.describe("without scripts", () => {
  test.use({ javaScriptEnabled: false });

  test("every version and every source can be read", async ({ page }) => {
    await page.goto(potion);
    await expect(versions(page)).toHaveCount(2);
    await page.goto(`${potion}/all`);
    await expect(
      table(page).first().getByRole("cell", { name: "Invented Hollow 11" }),
    ).toBeVisible();
    await expect(page.getByRole("table", { name: /^Unconfirmed sources/ })).toHaveCount(1);
  });
});

test("nothing is painted over a text of an item page or a list", async ({ page }) => {
  test.slow();
  for (const path of [...itemPages, "/items/kinds/weapons"]) {
    for (const [width, height] of [
      [390, 844],
      [1280, 800],
      [1800, 992],
    ] as const) {
      await page.setViewportSize({ width, height });
      await page.goto(path);
      expect(await coveredAlong(page), `${path} at ${width} px`).toEqual([]);
    }
  }
});

/** The spots that the page of an item puts on its map, read from its document. */
async function spotsOf(address: string): Promise<ItemSpots> {
  const read = async (path: string) => JSON.parse(await readFile(join(documents, path), "utf8"));
  const places = (await read("places.json")) as PlacesDocument;
  const item = (await read(`items/${address}.json`)) as ItemDocument;
  const sources = best(confirmed(item.versions[0]!.sources));
  const pins = numbers(sources);
  const used = new Set<number>();
  return {
    names: places.outdoors
      .filter(({ unconfirmed }) => !unconfirmed)
      .map(({ name, centre }) => ({ id: name, x: centre.x, y: centre.z })),
    dots: sources.flatMap((source) =>
      goTo(source).map(({ x, z }, index) => {
        const number = pins.get(placeKey(source) ?? "");
        const isFirst = number !== undefined && index === 0 && !used.has(number);
        if (isFirst) used.add(number);
        return {
          x,
          y: z,
          certain: groupOf(source) === "certain",
          number: `${number ?? "?"}`,
          isFirst,
        };
      }),
    ),
  };
}

test("the numbers, the dots and the ground of the item map lie together", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const spots = await spotsOf("draught-of-gloamlight");
  await page.goto(potion);
  await mapNumbers(page).first().waitFor();
  const map = page.getByRole("region", { name: "Map" });
  await map.scrollIntoViewIfNeeded();
  /** What has to show here. The number of a dot is that of its place. */
  const expectShown = async (shown: { numbers: string; dots: string; lines: number[] }) => {
    // The sharp tiles take the place of the coarse ones.
    await page.waitForLoadState("networkidle");
    const { faults, numbers, dots, lines } = await misplacedItem(page, spots);
    expect({
      faults,
      numbers: numbers.sort().join(" "),
      dots: dots.sort().join(" "),
      lines,
    }).toEqual({ faults: [], ...shown });
  };
  await expectShown({ numbers: "1 3 4 5 6 7", dots: "", lines: [-500, -400, -300, -200] });
  for (let step = 0; step < 2; step++) await map.getByRole("button", { name: "Zoom in" }).click();
  await table(page).getByRole("button", { name: "4, show on map" }).first().click();
  await expectShown({ numbers: "4 5", dots: "4 4 5 5", lines: [] });
  const box = (await map.boundingBox())!;
  const [x, y] = [box.x + box.width / 3, box.y + box.height / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 60, y - 50, { steps: 4 });
  await page.mouse.up();
  await expectShown({ numbers: "4 5", dots: "4 4", lines: [] });
  await map.getByRole("button", { name: "Zoom out" }).click();
  await expectShown({ numbers: "4 5 6 7", dots: "4 5 6", lines: [-500, -400] });
});
