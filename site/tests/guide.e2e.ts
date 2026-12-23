import { expect, test, type Page } from "@playwright/test";
import { guidePath } from "../src/lib/site.ts";

const map = (page: Page) => page.getByRole("region", { name: "Map of the quest" });
const pin = (page: Page, name: string) => map(page).getByRole("link", { name });
const live = async (page: Page) => {
  await page.goto(guidePath);
  await expect(page.getByRole("button", { name: "Zoom in" })).toBeVisible();
};
const centre = async (page: Page, name: string) => {
  const box = await pin(page, name).boundingBox();
  if (!box) throw new Error(`${name} isn't on the map`);
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};
/** How far apart two pins are, which grows and shrinks with the zoom. */
const spread = async (page: Page) => {
  const [a, b] = [await centre(page, "Vine of Chaos"), await centre(page, "Hermit Yogek")];
  return Math.hypot(a.x - b.x, a.y - b.y);
};

test("a pin leads to its section, and reading a section marks its pin", async ({ page }) => {
  await live(page);
  await pin(page, "Vine of Chaos").click();
  const section = page.getByRole("region", { name: "A Chaotic End" });
  await expect(section.getByRole("heading")).toBeInViewport();
  await expect(pin(page, "Vine of Chaos")).toHaveClass(/active/);
  await page
    .getByRole("region", { name: "A Crushing End" })
    .evaluate((node) => node.scrollIntoView());
  await expect(pin(page, "Food store trapdoor")).toHaveClass(/active/);
  await expect(pin(page, "Vine of Chaos")).not.toHaveClass(/active/);
});

test("the outcomes stay hidden until the reader opens them", async ({ page }) => {
  await page.goto(guidePath);
  const outcomes = page.locator("details");
  await expect(outcomes).toHaveCount(5);
  for (const outcome of await outcomes.all()) {
    await expect(outcome.locator("blockquote")).toBeHidden();
    await outcome.locator("summary").click();
    await expect(outcome.locator("blockquote")).toBeVisible();
  }
});

test("a wheel over the map scrolls the page, and with Ctrl it zooms the map", async ({ page }) => {
  await live(page);
  const start = await centre(page, "Hermit Yogek");
  const before = await spread(page);
  await page.mouse.move(start.x + 60, start.y + 40);
  await page.mouse.wheel(0, 200);
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(100);
  await page.evaluate(() => scrollTo(0, 0));
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
  await expect.poll(async () => Math.abs((await spread(page)) - before)).toBeLessThan(2);
  await page.keyboard.down("Control");
  await page.mouse.wheel(0, -100);
  await page.keyboard.up("Control");
  await expect.poll(() => spread(page)).toBeGreaterThan(before * 1.2);
  expect(await page.evaluate(() => scrollY)).toBe(0);
});

test("the map zooms with its buttons and the keyboard", async ({ page }) => {
  await live(page);
  const before = await spread(page);
  await page.getByRole("button", { name: "Zoom in" }).click();
  await expect.poll(() => spread(page)).toBeGreaterThan(before * 1.3);
  await page.getByRole("button", { name: "Show the whole quest area" }).click();
  await expect.poll(async () => Math.abs((await spread(page)) - before)).toBeLessThan(2);
  await page.getByRole("group", { name: /Movable map/ }).focus();
  await page.keyboard.press("+");
  await expect.poll(() => spread(page)).toBeGreaterThan(before * 1.3);
  await page.waitForTimeout(400);
  const { x } = await centre(page, "Hermit Yogek");
  await page.keyboard.press("ArrowRight");
  await expect.poll(async () => (await centre(page, "Hermit Yogek")).x).toBeLessThan(x - 20);
});

test("dragging moves the map, also from a pin, without following its link", async ({ page }) => {
  await live(page);
  const start = await centre(page, "Hermit Yogek");
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x + 60, start.y + 30, { steps: 6 });
  await page.mouse.up();
  await expect
    .poll(async () => (await centre(page, "Hermit Yogek")).x)
    .toBeGreaterThan(start.x + 40);
  expect(new URL(page.url()).hash).toBe("");
});

test.describe("without scripts", () => {
  // The files as built, before a script can repair them.
  test.use({ javaScriptEnabled: false });

  test("every pin has its section and every section with a place has its pin", async ({ page }) => {
    await page.goto(guidePath);
    const { pins, sections } = await page.evaluate(() => ({
      pins: [...document.querySelectorAll<HTMLElement>('[role="region"] a')].map((link) => {
        const id = decodeURIComponent((link as HTMLAnchorElement).hash.slice(1));
        const section = document.getElementById(id);
        return {
          name: link.textContent?.trim(),
          pin: section?.dataset.pin,
          inside: section?.textContent,
        };
      }),
      sections: [...document.querySelectorAll<HTMLElement>("section[data-pin]")].map(
        (section) => section.dataset.pin,
      ),
    }));
    expect(pins.length).toBeGreaterThan(0);
    for (const { name, pin: id } of pins)
      expect(id, `${name} leads to a section with a pin`).toBeTruthy();
    const led = pins.map((entry) => entry.pin);
    expect(new Set(led).size, "two pins lead to the same section").toBe(led.length);
    expect(new Set(sections)).toEqual(new Set(led));
  });

  test("the map is a still with working pins, and the outcomes still open", async ({ page }) => {
    await page.goto(guidePath);
    await expect(page.getByRole("button")).toHaveCount(0);
    const picture = await map(page).locator("img").boundingBox();
    expect(picture?.width).toBeGreaterThan(300);
    await pin(page, "Blossom of Serenity").click();
    await expect(page).toHaveURL(/#serene-end$/);
    const section = page.getByRole("region", { name: "A Serene End" });
    await expect(section.getByRole("heading")).toBeInViewport();
    await section.locator("summary").click();
    await expect(section.locator("blockquote")).toBeVisible();
  });
});

test("the still map and the live map show the pins in the same place", async ({
  page,
  browser,
  baseURL,
}) => {
  const plain = await browser.newContext({
    javaScriptEnabled: false,
    baseURL: baseURL ?? "",
    viewport: page.viewportSize(),
  });
  const still = await plain.newPage();
  await still.goto(guidePath);
  await live(page);
  for (const name of ["Vine of Chaos", "Giant Creature"]) {
    const [a, b] = [await centre(still, name), await centre(page, name)];
    expect(Math.hypot(a.x - b.x, a.y - b.y), name).toBeLessThan(2);
  }
  await plain.close();
});
