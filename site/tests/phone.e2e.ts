import { expect, test } from "@playwright/test";
import { guidePath } from "../src/lib/site.ts";
import { expectInPlace, freezable } from "./drawn.ts";

test("one finger scrolls the page over the map and two fingers zoom it", async ({ page }) => {
  await freezable(page);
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
  for (const gap of [50, 60, 70, 80, 90]) {
    await touch.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: fingers(gap) });
    await page.waitForTimeout(30);
    if (gap === 70) await expectInPlace(page, "in the middle of a pinch");
  }
  await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await expect.poll(width).toBeGreaterThan(spread * 1.2);
  expect(await page.evaluate(() => visualViewport?.scale)).toBe(1);
  expect(await expectInPlace(page, "after the pinch")).toBeGreaterThan(1);
});

test("home stays under 600 KB with every picture loaded", async ({ page }) => {
  const sizes: Promise<number>[] = [];
  page.on("requestfinished", (request) => {
    sizes.push(request.sizes().then((size) => size.responseBodySize + size.responseHeadersSize));
  });
  await page.goto("/");
  for (const image of await page.locator("img").all()) {
    if (!(await image.isVisible())) continue;
    await image.evaluate((node) => node.scrollIntoView({ behavior: "instant" }));
    await expect
      .poll(() => image.evaluate((node) => (node as HTMLImageElement).naturalWidth))
      .toBeGreaterThan(0);
  }
  const total = (await Promise.all(sizes)).reduce((sum, size) => sum + size, 0);
  expect(sizes.length).toBeGreaterThan(10);
  expect(total).toBeLessThan(600_000);
});
