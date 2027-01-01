import { expect, test } from "@playwright/test";
import { fullUrl } from "../playwright.config.ts";
import { type Entry, UNOBTAINABLE } from "../src/lib/full/search.ts";
import { mapTest } from "./support.ts";

/** A page with a map and with links in its texts. */
const path = `${fullUrl}/quests/between-a-rock-and-a-hard-place`;

mapTest("one finger scrolls the page over the map and two fingers zoom it", async ({ page }) => {
  await page.goto(path);
  const map = page.locator("#map");
  await map.evaluate((node) => node.scrollIntoView({ block: "center", behavior: "instant" }));
  await expect(page.getByRole("button", { name: "Zoom in" })).toBeVisible();
  const box = await map.boundingBox();
  if (!box) throw new Error("the map isn't visible");
  const middle = { x: Math.round(box.x + box.width / 2), y: Math.round(box.y + box.height * 0.6) };
  const width = () =>
    page.evaluate(() => {
      const [a, b] = [...document.querySelectorAll(".map-number")].map((pin) =>
        pin.getBoundingClientRect(),
      );
      return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
    });
  const touch = await page.context().newCDPSession(page);

  const [scrolled, spread] = [await page.evaluate(() => scrollY), await width()];
  await touch.send("Input.synthesizeScrollGesture", { ...middle, yDistance: -200, speed: 1200 });
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(scrolled + 100);
  expect(Math.abs((await width()) - spread)).toBeLessThan(2);

  await map.evaluate((node) => node.scrollIntoView({ block: "center", behavior: "instant" }));
  const fingers = (gap: number) => [
    { x: middle.x - gap, y: middle.y },
    { x: middle.x + gap, y: middle.y },
  ];
  await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: fingers(40) });
  for (const gap of [50, 60, 70, 80, 90])
    await touch.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: fingers(gap) });
  await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await expect.poll(width).toBeGreaterThan(spread * 1.2);
  expect(await page.evaluate(() => visualViewport?.scale)).toBe(1);
});

test("what a reader opens or types before the scripts have run stays", async ({ page }) => {
  let release = () => {};
  const hold = async () => {
    await page.unroute("**/*.js");
    const held = new Promise<void>((resolve) => (release = resolve));
    await page.route("**/*.js", async (route) => {
      await held;
      await route.continue();
    });
  };
  const field = page.getByRole("dialog", { name: "Search", includeHidden: true }).locator("input");
  const { entries } = await (await page.request.get("/search.json")).json();
  // Both searches know the items, but the map has only those that a player can get.
  const name: string = (entries as Entry[]).find((entry) => entry[0]?.startsWith("/items/") && entry[8] !== UNOBTAINABLE)![1]; // prettier-ignore
  const result = page.getByRole("option", { name }).first();

  await hold();
  await page.goto("/", { waitUntil: "commit" });
  await page.getByText("Menu", { exact: true }).tap();
  await expect(page.getByRole("navigation", { name: "Site" }).getByRole("link", { name: "Creatures" })).toBeVisible(); // prettier-ignore
  await page.getByRole("button", { name: "Search", exact: true }).tap();
  await expect(field).toBeFocused();
  await page.keyboard.type(name);
  release();
  await expect(result).toBeVisible();
  await expect(field).toHaveValue(name);

  await hold();
  await page.goto("/spells", { waitUntil: "commit" });
  const fold = page.locator("main details").filter({ hasText: "How to cast a spell" });
  await fold.locator("summary").tap();
  await expect(fold).toHaveAttribute("open");
  await page.keyboard.type(`/${name}`);
  await expect(field).toBeHidden();
  release();
  await expect(result).toBeVisible();
  await expect(fold).toHaveAttribute("open");

  // The map has a field of its own, and takes what the reader typed.
  await hold();
  await page.goto("/map", { waitUntil: "commit" });
  await page.getByRole("button", { name: "Search", exact: true }).tap();
  await expect(field).toBeFocused();
  await page.keyboard.type(name);
  release();
  await expect(page.locator("#map-search")).toHaveValue(name);
  await expect(page.locator("#map-search")).toBeFocused();

  await hold();
  await page.goto("/map", { waitUntil: "commit" });
  await page.locator("#map-search").tap();
  await page.keyboard.type(name);
  release();
  await expect(result).toBeVisible();
});

test("a tap follows a link at once instead of opening its card", async ({ page }) => {
  await page.goto(path);
  const link = page.locator('main p a[href^="/people/"]').filter({ visible: true }).first();
  const href = (await link.getAttribute("href"))!;
  await link.tap();
  await expect(page).toHaveURL(fullUrl + href);
});
