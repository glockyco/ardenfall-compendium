// The map of the world, built from the invented documents in tests/full. Its ground is a grid with a line
// every 100 metres.
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import sharp from "sharp";
import { fullUrl } from "../playwright.config.ts";
import type { PlacesDocument } from "../../pipeline/src/publish/document.ts";
import type { WorldMap } from "../../pipeline/src/map/world.ts";
import { mapTest } from "./support.ts";

test.use({ baseURL: fullUrl });

const file = join(import.meta.dirname, "full/documents/places.json");
const places = JSON.parse(await readFile(file, "utf8")) as PlacesDocument;
/** A place that a player gets to and whose spot lies where two lines of the grid cross. */
const crossing = places.outdoors.find(
  ({ isRegion, unconfirmed, centre }) =>
    !isRegion && !unconfirmed && centre.x % 100 === 0 && centre.z % 100 === 0,
)!;
const map = (page: Page) => page.getByRole("application", { name: /^Map/ });
const kind = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const panel = (page: Page) => page.locator(".panel");
const closer = `at=${crossing.centre.x},${crossing.centre.z},1`;

async function open(page: Page, query = "") {
  await page.goto(`/map${query && `?${query}`}`);
  await expect(page.getByRole("button", { name: /^Show (the whole map|all of)/ })).toBeVisible();
  await expect(page.locator(".pane.ready")).toBeVisible();
}

/** The view that the address names. */
const viewOf = (page: Page) => {
  const [x, z, zoom] = new URL(page.url()).searchParams.get("at")!.split(",").map(Number);
  return { x: x!, z: z!, scale: 2 ** zoom! };
};
/** Where a spot of the game stands in the map, as the address says. */
async function spotOf(page: Page, { x, z }: { x: number; z: number }) {
  await expect(page).toHaveURL(/at=/);
  const box = (await map(page).boundingBox())!;
  const view = viewOf(page);
  return {
    x: box.width / 2 + (x - view.x) * view.scale,
    y: box.height / 2 - (z - view.z) * view.scale,
  };
}

mapTest("a mark opens without moving the map, and the address keeps it", async ({ page }) => {
  await open(page, `show=places&${closer}`);
  const before = await spotOf(page, crossing.centre);
  await map(page).click({ position: before });
  await expect(panel(page).getByRole("heading", { level: 2 })).toHaveText(crossing.name);
  await expect(page).toHaveURL(/mark=places/);
  expect(await spotOf(page, crossing.centre)).toEqual(before);
  await page.reload();
  await expect(panel(page).getByRole("heading", { level: 2 })).toHaveText(crossing.name);
  await page.keyboard.press("Escape");
  await expect(panel(page).getByRole("heading", { level: 2 })).toHaveCount(0);
  await expect(page).not.toHaveURL(/mark=/);
});

mapTest("the panel of a phone never covers the mark that opened it", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, `show=places&at=${crossing.centre.x},${crossing.centre.z + 130},1`);
  await map(page).click({ position: await spotOf(page, crossing.centre) });
  await expect(panel(page).getByRole("heading", { level: 2 })).toHaveText(crossing.name);
  const top = (await map(page).boundingBox())!.y;
  await expect
    .poll(async () => {
      const { y } = await spotOf(page, crossing.centre);
      return y > 0 && y < (await panel(page).boundingBox())!.y - top;
    })
    .toBe(true);
});

mapTest("a panel shows a creature with its picture and what it drops", async ({ page }) => {
  const photos: string[] = [];
  page.on("request", (request) => {
    const { pathname } = new URL(request.url());
    if (pathname.startsWith("/photos/")) photos.push(pathname);
  });
  await open(page, "show=creatures");
  await expect.poll(() => page.locator(".still").count()).toBe(0);
  expect(photos).toEqual([]);
  await open(page, "show=creatures&mark=creatures/snorfblatt");
  await expect(panel(page).getByRole("heading", { level: 2 })).toHaveText("Snorfblatt");
  const picture = panel(page).locator("img").first();
  await expect.poll(() => picture.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0); // prettier-ignore
  await expect(panel(page).getByRole("heading", { name: "Drops" })).toBeVisible();
});

mapTest("a crime on the map leads only to rules that the site has", async ({ page }) => {
  await open(page, "item=the-ledger-of-snorfblatts");
  await panel(page)
    .getByRole("button", { name: /on the map$/ })
    .first()
    .click();
  await expect(panel(page).getByText("Theft", { exact: true })).toBeVisible();
  const links = await panel(page).getByRole("link").all();
  const addresses = await Promise.all(links.map((link) => link.getAttribute("href")));
  for (const href of new Set(addresses))
    expect((await page.request.get(href!)).status(), href!).toBe(200);
});

mapTest("a panel says what a chest can hold, the likeliest first", async ({ page }) => {
  await open(page, "show=containers&mark=containers/chest");
  await expect(panel(page).getByRole("heading", { name: "Can hold" })).toBeVisible();
  const rows = panel(page).getByRole("listitem");
  await expect(rows.first().getByRole("link")).toHaveAttribute("href", /^\/items\//);
  await expect(rows.first()).toContainText("%");
  await expect(panel(page)).toContainText(/Also [a-z]/);
});

mapTest("a search has one row for each place, which leads to its page", async ({ page }) => {
  await open(page, "item=draught-of-gloamlight");
  await way(page, "Containers").click();
  // Some places have a chest on each side of the edge.
  await expect(panel(page).getByText("Out of view")).toBeVisible();
  const names = await panel(page).getByRole("listitem").getByRole("link").allTextContents();
  expect(names.length).toBeGreaterThan(1);
  expect(new Set(names).size).toBe(names.length);
  const place = panel(page).getByRole("listitem").getByRole("link").first();
  await expect(place).toHaveAttribute("href", /^\/places\//);
});

mapTest("an arrow leads to a selected mark that is out of sight", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const id = `places/${crossing.address}`;
  await open(page, `at=${crossing.centre.x},${crossing.centre.z - 600},1&mark=${id}`);
  const arrow = page.getByRole("button", { name: `Show ${crossing.name} on the map` });
  await arrow.click();
  await expect(arrow).toHaveCount(0);
  // The address follows when the map has come to rest.
  const top = (await map(page).boundingBox())!.y;
  await expect
    .poll(async () => {
      const { y } = await spotOf(page, crossing.centre);
      return y > 0 && y < (await panel(page).boundingBox())!.y - top;
    })
    .toBe(true);
});

mapTest("kinds come with one tap, and the address and a reload keep them", async ({ page }) => {
  let asked = 0;
  page.on("request", (request) => (asked += Number(request.url().endsWith("marks.json"))));
  await open(page);
  expect(asked).toBe(0);
  for (const name of ["Quests", "Shops", "Travel", "Caves and dungeons", "Places"])
    await expect(kind(page, name)).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "More", exact: true }).click();
  await kind(page, "Creatures").click();
  await expect.poll(() => asked).toBe(1);
  await expect(page).toHaveURL(/show=[^&]*creatures/);
  await page.reload();
  await expect(kind(page, "Creatures")).toHaveAttribute("aria-pressed", "true");
  await expect(kind(page, "Plants")).toBeHidden();
});

mapTest(
  "a press on a kind shows it alone, and another press brings the others back",
  async ({ page }) => {
    await open(page);
    await kind(page, "Shops").click();
    await expect(kind(page, "Shops")).toHaveAttribute("aria-pressed", "true");
    await expect(kind(page, "Quests")).toHaveAttribute("aria-pressed", "false");
    await kind(page, "Quests").click();
    await expect(kind(page, "Shops")).toHaveAttribute("aria-pressed", "true");
    await kind(page, "Quests").click();
    await kind(page, "Shops").click();
    await expect(kind(page, "Places")).toHaveAttribute("aria-pressed", "true");
  },
);

mapTest(
  "kinds that few ask for wait behind a button, and one that is chosen stays",
  async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await open(page);
    await expect(kind(page, "Plants")).toBeHidden();
    await page.getByRole("button", { name: "More", exact: true }).click();
    await kind(page, "Plants").click();
    await page.getByRole("button", { name: "Less", exact: true }).click();
    await expect(kind(page, "Plants")).toHaveAttribute("aria-pressed", "true");
    await expect(kind(page, "Containers")).toBeHidden();
  },
);

mapTest("a phone starts with the shops too", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page);
  await expect(kind(page, "Quests")).toHaveAttribute("aria-pressed", "true");
  await expect(kind(page, "Shops")).toHaveAttribute("aria-pressed", "true");
  await expect(kind(page, "Creatures")).toHaveAttribute("aria-pressed", "false");
});

mapTest("a search shows where to get an item, and the address keeps it", async ({ page }) => {
  await open(page);
  await page.getByRole("combobox", { name: "Search the map" }).fill("gloamlight");
  await expect(page.getByRole("option").first()).toContainText("Draught of Gloamlight");
  await page.keyboard.press("Enter");
  const heading = panel(page).getByRole("heading", { level: 2 });
  await expect(heading).toHaveText("Draught of Gloamlight");
  await expect(heading.getByRole("link")).toHaveAttribute("href", "/items/draught-of-gloamlight");
  // Containers hold it only by luck, so they wait behind their button.
  await expect(way(page, "Containers")).toHaveAttribute("aria-pressed", "false");
  await way(page, "Items").click();
  const rows = panel(page).getByRole("listitem");
  await expect(rows.filter({ hasText: "Odo Pennywhistle" })).not.toHaveCount(0);
  await expect(rows.filter({ hasText: "Loose item" })).toHaveCount(0);
  await expect(page).toHaveURL(/item=draught-of-gloamlight/);
  await page.reload();
  await expect(heading).toHaveText("Draught of Gloamlight");
  await panel(page).getByRole("listitem").getByRole("button").first().click();
  await page.getByRole("button", { name: "Back to the list" }).click();
  await expect(heading).toHaveText("Draught of Gloamlight");
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await expect(page).not.toHaveURL(/item=/);
});

mapTest("the list names the marks in view for the keyboard", async ({ page }) => {
  await open(page, `show=places&${closer}`);
  await page.getByRole("button", { name: "List of the marks in view" }).press("Enter");
  const row = panel(page).getByRole("button", { name: crossing.name });
  await row.press("Enter");
  await expect(panel(page).getByRole("heading", { level: 2 })).toHaveText(crossing.name);
});

mapTest("unconfirmed marks show on demand and say why", async ({ page }) => {
  const lost = places.outdoors.find(({ unconfirmed }) => unconfirmed)!;
  await open(page, `show=places&at=${lost.centre.x},${lost.centre.z},1`);
  // The view keeps to the map, so the spot isn't quite in the middle.
  const position = await spotOf(page, lost.centre);
  await map(page).click({ position });
  await expect(panel(page).getByRole("heading")).toHaveCount(0);
  await page.getByRole("button", { name: /^\??1 unconfirmed$/ }).click();
  await expect(page).toHaveURL(/unconfirmed=1/);
  await map(page).click({ position });
  await expect(panel(page)).toContainText(lost.name);
  await expect(panel(page)).toContainText(lost.unconfirmed!);
});

mapTest("the map can't be lost, and one button shows all of it", async ({ page }) => {
  const land = (await (await page.request.get("/map/map.json")).json()) as WorldMap;
  // In the south-west, so near the edge that one drag leads beyond it.
  await open(page, `at=${Math.round(land.west) + 100},${Math.round(land.south) + 60},1`);
  const box = (await map(page).boundingBox())!;
  await page.mouse.move(box.x + 200, box.y + box.height - 100);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width - 60, box.y + 90, { steps: 4 });
  await page.mouse.up();
  // The edge of the land still stands in the middle.
  await expect.poll(() => Math.round(viewOf(page).x)).toBe(Math.round(land.west));
  expect(viewOf(page).z).toBeGreaterThanOrEqual(Math.round(land.south));
  await page.getByRole("button", { name: "Show the whole map" }).click();
  await expect(page).not.toHaveURL(/at=/);
});

const cellar = "Zorbleton Cellar";
const levelButton = (page: Page, name: "Upper floor" | "Lower floor") =>
  page.getByRole("button", { name, exact: true });
const way = (page: Page, name: string) => panel(page).getByRole("button", { name, exact: true });
const caption = (page: Page) => panel(page).getByRole("heading", { level: 2 });
async function search(page: Page, text: string, result: string) {
  await page.getByRole("combobox", { name: "Search the map" }).fill(text);
  await page.getByRole("option").filter({ hasText: result }).first().click();
}
async function pickInList(page: Page, name: string | RegExp) {
  await page.getByRole("button", { name: "List of the marks in view" }).click();
  await panel(page).getByRole("button", { name }).first().click();
}

mapTest(
  "a mark leads into an interior, and Back to the same view of the world",
  async ({ page }) => {
    await open(page, `show=interiors&${closer}&mark=interiors/zorbleton-cellar`);
    await expect(caption(page)).toHaveText(cellar);
    await expect(page).toHaveURL(/at=/);
    const before = new URL(page.url()).search;
    await way(page, `Map of ${cellar}`).click();
    await expect(page.getByRole("application", { name: `Map of ${cellar}` })).toBeVisible();
    await expect(page).toHaveURL(/inside=zorbleton-cellar/);
    // Its own kinds, and every mark of it in the list.
    await expect(kind(page, "Places")).toHaveCount(0);
    await pickInList(page, "Zorbleton");
    await expect(way(page, "Show on the world map")).toBeVisible();
    await expect(page).toHaveURL(/mark=ways/);
    await page.reload();
    await expect(caption(page)).toHaveText("Zorbleton");
    // Nothing else stands at the entrance.
    await expect(panel(page).getByRole("heading", { name: "Also here" })).toHaveCount(0);
    await page.goBack();
    await expect(page.getByRole("application", { name: "Map of Ardenfall" })).toBeVisible();
    await expect(caption(page)).toHaveText(cellar);
    await expect.poll(() => new URL(page.url()).search).toBe(before);
  },
);

mapTest(
  "Forward leads into an interior again, and the button from there to its mark",
  async ({ page }) => {
    await open(page, `show=interiors&${closer}&mark=interiors/zorbleton-cellar`);
    await way(page, `Map of ${cellar}`).click();
    const inside = page.getByRole("application", { name: `Map of ${cellar}` });
    await expect(inside).toBeVisible();
    await page.goBack();
    await expect(caption(page)).toHaveText(cellar);
    await page.goForward();
    await expect(inside).toBeVisible();
    await page.getByRole("button", { name: "World map", exact: true }).click();
    await expect(page.getByRole("application", { name: "Map of Ardenfall" })).toBeVisible();
    await expect(caption(page)).toHaveText(cellar);
  },
);

mapTest(
  "doors lead to other interiors, and the button to the world from any of them",
  async ({ page }) => {
    await open(page, `show=interiors&${closer}`);
    await search(page, "zorbleton cellar", cellar);
    await pickInList(page, "Snorf Burrow");
    await way(page, "Map of Snorf Burrow").click();
    await expect(page.getByRole("application", { name: "Map of Snorf Burrow" })).toBeVisible();
    // Nothing in it is certain, so that shows at once and says so.
    await expect(page.getByRole("button", { name: /1 unconfirmed$/ })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await page.goBack();
    await expect(page.getByRole("application", { name: `Map of ${cellar}` })).toBeVisible();
    await page.goForward();
    await expect(page.getByRole("application", { name: "Map of Snorf Burrow" })).toBeVisible();
    await page.getByRole("button", { name: "World map", exact: true }).click();
    await expect(page.getByRole("application", { name: "Map of Ardenfall" })).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`${closer}\\.00$`));
  },
);

mapTest("the button to the world counts the steps of this visit", async ({ page }) => {
  await open(page, `show=interiors&${closer}`);
  await search(page, "zorbleton cellar", cellar);
  const inside = (name: string) => page.getByRole("application", { name: `Map of ${name}` });
  // Into the cellar, through to the burrow and back into the cellar, where the reader has been before.
  await expect(inside(cellar)).toBeVisible();
  await pickInList(page, "Snorf Burrow");
  await way(page, "Map of Snorf Burrow").click();
  await expect(inside("Snorf Burrow")).toBeVisible();
  await pickInList(page, cellar);
  await way(page, `Map of ${cellar}`).click();
  await expect(inside(cellar)).toBeVisible();
  await page.goBack();
  await expect(inside("Snorf Burrow")).toBeVisible();
  await page.goBack();
  await expect(inside(cellar)).toBeVisible();
  await page.getByRole("button", { name: "World map", exact: true }).click();
  await expect(inside("Ardenfall")).toBeVisible();
});

const items = {
  slow: { name: "Gander Axe", address: "gander-axe" },
  quick: { name: "Draught of Gloamlight", address: "draught-of-gloamlight" },
};
mapTest("the last thing that a reader looks for wins over a slower one", async ({ page }) => {
  await open(page);
  let answer = () => {};
  const isHeld = new Promise<void>((done) => (answer = done));
  await page.route(`**/map/items/${items.slow.address}.json`, async (route) => {
    await isHeld;
    // The page has given up on it by then.
    await route.continue().catch(() => {});
  });
  await search(page, items.slow.name, items.slow.name);
  await search(page, items.quick.name, items.quick.name);
  await expect(caption(page)).toHaveText(items.quick.name);
  answer();
  await page.unrouteAll({ behavior: "wait" });
  // Whatever the first answer still sets off is over after another one of the same file.
  await page.evaluate(async (file) => {
    await (await fetch(file)).json();
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
  }, `/map/items/${items.slow.address}.json`);
  await expect(caption(page)).toHaveText(items.quick.name);
  await expect(page).toHaveURL(new RegExp(`item=${items.quick.address}`));
});

mapTest("the focus follows what the reader chooses", async ({ page }) => {
  await open(page, `show=places&${closer}`);
  await page.getByRole("button", { name: "List of the marks in view" }).click();
  await way(page, `Show ${crossing.name} on the map`).press("Enter");
  await expect(caption(page)).toHaveText(crossing.name);
  await expect(caption(page)).toBeFocused();
  // Back to the list, and then to the map.
  await page.keyboard.press("Escape");
  await expect(caption(page)).toHaveText("In view");
  await expect(caption(page)).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(map(page)).toBeFocused();
  const field = page.getByRole("combobox", { name: "Search the map" });
  await field.fill(items.quick.name);
  await expect(page.getByRole("option").first()).toBeVisible();
  await field.press("Enter");
  await expect(caption(page)).toHaveText(items.quick.name);
  await expect(caption(page)).toBeFocused();
});

/** The colour of the map in the middle, where nothing lies over it. */
async function middleOf(page: Page) {
  const { width, height, data, channels } = await sharp(
    await map(page).screenshot({ animations: "allow", scale: "css" }),
  )
    .raw()
    .toBuffer({ resolveWithObject: true })
    .then(({ data, info }) => ({ data, ...info }));
  const at = (Math.floor(height / 2) * width + Math.floor(width / 2)) * channels;
  return data[at]!;
}

mapTest("quick presses bring the map as close as slow ones", async ({ page }) => {
  const zoomIn = page.getByRole("button", { name: "Zoom in" });
  const zoom = () => Number(new URL(page.url()).searchParams.get("at")?.split(",")[2]);
  await open(page);
  await zoomIn.click();
  await expect.poll(zoom).not.toBeNaN();
  const first = zoom();
  await zoomIn.click();
  await expect.poll(zoom).toBeGreaterThan(first);
  const slow = zoom();
  // Further ones have to be possible, or the end of the zoom hides a lost press.
  await expect(zoomIn).toBeEnabled();
  await open(page);
  await zoomIn.evaluate((button: HTMLButtonElement) => {
    button.click();
    button.click();
  });
  await expect.poll(zoom).toBe(slow);
});

mapTest("each level shows its ground, and a mark opens its level", async ({ page }) => {
  // The spot lies on the upper level and above the lower one.
  const spot = "show=ways&at=22,7,4";
  await open(page, `inside=zorbleton-cellar&${spot}`);
  await expect(levelButton(page, "Upper floor")).toHaveAttribute("aria-pressed", "true");
  const upper = await middleOf(page);
  await levelButton(page, "Lower floor").click();
  await expect(page).toHaveURL(/floor=1/);
  await expect.poll(() => middleOf(page)).toBeLessThan(upper - 40);
  // A press on the ground that differs does the same.
  const { width, height } = (await map(page).boundingBox())!;
  const position = { x: width / 2, y: height / 2 };
  await map(page).click({ position });
  await expect(levelButton(page, "Upper floor")).toHaveAttribute("aria-pressed", "true");
  await map(page).click({ position });
  // A reader can reload at once, so nothing waits here for the address.
  await page.reload();
  await expect(levelButton(page, "Lower floor")).toHaveAttribute("aria-pressed", "true");
  await levelButton(page, "Upper floor").click();
  await search(page, "pickle barrel", "Pickle Barrel");
  await expect(caption(page)).toHaveText("Pickle Barrel");
  await expect(levelButton(page, "Lower floor")).toHaveAttribute("aria-pressed", "true");
  await expect(panel(page)).toContainText("Lower floor");
});

mapTest("ground without a known way shows with the unconfirmed marks", async ({ page }) => {
  // In the middle of that ground, beside the creature on it.
  await open(page, "inside=snorf-burrow&at=114.5,6,4");
  const striped = await middleOf(page);
  const button = page.getByRole("button", { name: /1 unconfirmed$/ });
  await button.click();
  await expect.poll(() => middleOf(page)).toBeLessThan(striped - 8);
  await button.click();
  await expect.poll(() => middleOf(page)).toBeGreaterThan(striped - 5);
  await search(page, "burrow snorfblatt", "Burrow Snorfblatt");
  await expect(panel(page)).toContainText("Unconfirmed.");
});

mapTest("a passage shows its other end", async ({ page }) => {
  await open(page, "inside=zorbleton-cellar&mark=ways/cellar-hatch");
  await expect(levelButton(page, "Upper floor")).toHaveAttribute("aria-pressed", "true");
  await way(page, "Show the other end").click();
  await expect(levelButton(page, "Lower floor")).toHaveAttribute("aria-pressed", "true");
  await expect(page).toHaveURL(/mark=ways\/cellar-hatch\/2/);
});

mapTest("the way to an item goes on inside", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, "item=tinpot-cleaver");
  await panel(page)
    .getByRole("button", { name: `Show ${cellar} on the map` })
    .first()
    .click();
  await way(page, `Map of ${cellar}`).click();
  await expect(page).toHaveURL(/inside=zorbleton-cellar.*item=tinpot-cleaver/);
  await expect(caption(page)).toHaveText("Tinpot Cleaver");
  await expect(panel(page).getByRole("listitem")).not.toHaveCount(0);
  await page.goBack();
  await expect(page).toHaveURL(/\/map\?item=tinpot-cleaver/);
});

mapTest("the search opens an interior and what stands in it", async ({ page }) => {
  await open(page);
  await search(page, "snorf burrow", "Snorf Burrow");
  await expect(page.getByRole("application", { name: "Map of Snorf Burrow" })).toBeVisible();
  await search(page, "pickle barrel", "Pickle Barrel");
  await expect(page.getByRole("application", { name: `Map of ${cellar}` })).toBeVisible();
  await expect(caption(page)).toHaveText("Pickle Barrel");
  await search(page, "quaggy end", "Quaggy End");
  await expect(page.getByRole("application", { name: "Map of Ardenfall" })).toBeVisible();
  await expect(caption(page)).toHaveText("Quaggy End");
});

test.describe("without scripts", () => {
  test.use({ javaScriptEnabled: false });
  test("the map is a list", async ({ page }) => {
    await page.goto("/map");
    await expect(page.getByRole("listitem").filter({ hasText: crossing.name })).not.toHaveCount(0);
  });
});
