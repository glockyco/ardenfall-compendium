import { expect, test } from "@playwright/test";
import { fullUrl } from "../playwright.config.ts";
import { guidePath } from "../src/lib/site.ts";
import { mapTest, withGraphicsCard } from "./support.ts";

mapTest("one finger scrolls the page over the map and two fingers zoom it", async ({ page }) => {
  await page.goto(guidePath);
  const map = page.getByRole("region", { name: "Map of the quest" });
  await map.evaluate((node) => node.scrollIntoView({ block: "center", behavior: "instant" }));
  await expect(page.getByRole("button", { name: "Zoom in" })).toBeVisible();
  const box = await map.boundingBox();
  if (!box) throw new Error("the map isn't visible");
  const middle = { x: Math.round(box.x + box.width / 2), y: Math.round(box.y + box.height * 0.6) };
  const width = () =>
    page.evaluate(() => {
      const [a, b] = [...document.querySelectorAll('[role="region"] a')].map((pin) =>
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
  // Both searches know the items.
  const name: string = entries.find(([url]: [string | null]) => url?.startsWith("/items/"))[1];
  const result = page.getByRole("option", { name }).first();

  await hold();
  await page.goto("/", { waitUntil: "commit" });
  await page.getByText("Menu", { exact: true }).tap();
  await expect(page.getByRole("link", { name: "Items", exact: true }).first()).toBeVisible();
  await page.getByRole("button", { name: "Search" }).tap();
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
  await page.getByRole("button", { name: "Search" }).tap();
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

test("home opens with less than 600 KB", async ({ page }) => {
  const sizes: Promise<number>[] = [];
  page.on("requestfinished", (request) => {
    sizes.push(request.sizes().then((size) => size.responseBodySize + size.responseHeadersSize));
  });
  await page.goto("/", { waitUntil: "networkidle" });
  const total = (await Promise.all(sizes)).reduce((sum, size) => sum + size, 0);
  expect(sizes.length).toBeGreaterThan(10);
  expect(total).toBeLessThan(600_000);
  // The pictures at the end of the page wait until the reader gets near.
  const last = page.getByRole("region", { name: "The Demo" }).locator("img").first();
  expect(await last.evaluate((node) => (node as HTMLImageElement).complete)).toBe(false);
});

mapTest("the world map follows a finger on a slow phone", withGraphicsCard, async ({ page }) => {
  test.slow();
  await page.goto(`${fullUrl}/map?show=quests,interiors,places,people,creatures,containers`);
  await expect(page.getByRole("button", { name: "Show the whole map" })).toBeVisible();
  await expect(page.locator(".pane.ready")).toBeVisible();
  await page.waitForLoadState("networkidle");
  const before = page.url();
  const touch = await page.context().newCDPSession(page);
  await touch.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  const frames = page.evaluate(
    () =>
      new Promise<number[]>((resolve) => {
        const times: number[] = [];
        const step = (now: number) => {
          times.push(now);
          if (now - times[0]! < 2500) requestAnimationFrame(step);
          else resolve(times.slice(1).map((time, at) => time - times[at]!));
        };
        requestAnimationFrame(step);
      }),
  );
  const [x, y] = [200, 560];
  const move = (type: "touchStart" | "touchMove", way: number) =>
    touch.send("Input.dispatchTouchEvent", { type, touchPoints: [{ x: x + way, y: y - way }] });
  await move("touchStart", 0);
  const start = Date.now();
  // Back and forth, and at the end away from where it was.
  while (Date.now() - start < 2300) {
    await move("touchMove", 100 * Math.sin((Date.now() - start) / 350));
    await page.waitForTimeout(16);
  }
  const waits = (await frames).sort((a, b) => a - b);
  await move("touchMove", 100);
  await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  // An even drag takes 17 ms for each frame. From 100 ms on, the map visibly lags behind the finger.
  expect(waits[Math.floor(waits.length / 2)], "half of the frames").toBeLessThan(60);
  expect(waits[Math.floor(waits.length * 0.95)], "nearly all frames").toBeLessThan(150);
  await expect.poll(() => page.url()).not.toBe(before);
  expect(page.url()).toContain("at=");
});
