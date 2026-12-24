import { expect, test, type Page } from "@playwright/test";
import { endings, title } from "../src/lib/guide/content.ts";
import { guidePath } from "../src/lib/site.ts";
import { brightness } from "./drawn.ts";

const map = (page: Page) => page.getByRole("region", { name: "Map of the quest" });
const pin = (page: Page, name: string) => map(page).getByRole("link", { name });
const live = async (page: Page) => {
  await page.goto(guidePath);
  await expect(page.getByRole("button", { name: "Zoom in" })).toBeVisible();
};
/** Scrolls past the opening, so that the whole map is in the window. */
const faceMap = async (page: Page) => {
  await map(page).evaluate((node) => {
    // From the top, because the map sticks to the window further down.
    scrollTo({ top: 0, behavior: "instant" });
    node.scrollIntoView({ behavior: "instant" });
  });
  return page.evaluate(() => scrollY);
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
  await expect(section.getByRole("heading", { level: 3 })).toBeInViewport();
  await expect(pin(page, "Vine of Chaos")).toHaveClass(/active/);
  await page
    .getByRole("region", { name: "A Crushing End" })
    .evaluate((node) => node.scrollIntoView());
  await expect(pin(page, "Food store trapdoor")).toHaveClass(/active/);
  await expect(pin(page, "Vine of Chaos")).not.toHaveClass(/active/);
});

test("the map comes closer to the first place that is read", async ({ page }) => {
  await live(page);
  const apart = async () => {
    const [vine, yogek] = [await centre(page, "Vine of Chaos"), await centre(page, "Hermit Yogek")];
    return Math.hypot(vine.x - yogek.x, vine.y - yogek.y);
  };
  const before = await apart();
  await page.goto(`${guidePath}#chaotic-end`);
  await expect.poll(apart).toBeGreaterThan(before * 1.3);
});

test("the light on the map lies on the place being read about", async ({ page }) => {
  await live(page);
  await faceMap(page);
  const unlit = await brightness(page, "vine");
  expect(unlit.near).toBeGreaterThan(0.8);
  expect(unlit.far).toBeGreaterThan(0.8);
  for (const [id, ending] of [
    ["vine", "A Chaotic End"],
    ["trapdoor", "A Crushing End"],
  ] as const) {
    await page.getByRole("region", { name: ending }).evaluate((node) => node.scrollIntoView());
    await expect(page.locator(`.pin.active[data-name="${id}"]`)).toHaveCount(1);
    await expect.poll(async () => (await brightness(page, id)).far).toBeLessThan(0.65);
    await expect.poll(async () => (await brightness(page, id)).near).toBeGreaterThan(0.75);
  }
});

test("the heading names the quest", async ({ page }) => {
  await page.goto(guidePath);
  await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
});

/** The names, numbers and buttons on the map that cover each other, or names that are cut off. */
const collisions = (page: Page) =>
  map(page).evaluate((pane) => {
    const shown = (node: Element) =>
      getComputedStyle(node).opacity !== "0" && getComputedStyle(node).visibility === "visible";
    const parts = [...pane.querySelectorAll(".pin, .name, .place, .note, button")].filter(shown);
    const boxes = parts.map((part) => {
      const { left, right, top, bottom, width } = part.getBoundingClientRect();
      const text = part.matches(".pin") ? `mark of ${part.textContent}` : part.textContent;
      // Names are only for screen readers on a small map.
      return { text: text?.trim(), part, left, right, top, bottom, small: width < 2 };
    });
    const found: string[] = [];
    const edge = pane.getBoundingClientRect();
    const seen = boxes.filter(
      (box) =>
        !box.small &&
        box.right > edge.left &&
        box.left < edge.right &&
        box.bottom > edge.top &&
        box.top < edge.bottom,
    );
    const round = (box: (typeof boxes)[number]) => box.part.matches(".pin");
    for (const [i, a] of seen.entries()) {
      if (a.part.matches(".name, .place") && (a.left < edge.left || a.right > edge.right))
        found.push(`${a.text} is cut off`);
      for (const b of seen.slice(i + 1)) {
        // Marks are circles with an outline of 2 pixels or more.
        const apart = Math.hypot(a.left - b.left, a.top - b.top);
        if (round(a) && round(b) && apart > a.right - a.left + 4) continue;
        if (a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom)
          found.push(`${a.text} covers ${b.text}`);
      }
    }
    return found;
  });

test("nothing on the map covers a name or a number", async ({ page }) => {
  test.slow();
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const width of [320, 390, 768, 900, 1100, 1180, 1280, 1440, 1920, 2560]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto(guidePath);
    await faceMap(page);
    await expect(page.getByRole("button", { name: "Zoom in" })).toBeVisible();
    await expect.poll(() => collisions(page), `whole map at ${width} px`).toEqual([]);
    for (const button of ["Zoom in", "Zoom in", "Zoom out", "Zoom out", "Zoom out"]) {
      await page.getByRole("button", { name: button }).click({ force: true });
      await expect.poll(() => collisions(page), `${button} at ${width} px`).toEqual([]);
    }
    if (width >= 1280) {
      await page.getByRole("button", { name: "Show the whole quest area" }).click({ force: true });
      const names = map(page).locator(".name");
      for (const name of await names.all()) await expect(name).toHaveCSS("opacity", "1");
    }
    if (width < 900) continue;
    for (const section of await page.locator("section[data-pin]").all()) {
      await section.evaluate((node) => node.scrollIntoView({ behavior: "instant" }));
      const id = await section.getAttribute("data-pin");
      await expect(page.locator(`.pin.active[data-name="${id}"]`)).toHaveCount(1);
      await expect(page.locator(`.pin.active .name`)).toHaveCSS("opacity", "1");
      await expect.poll(() => collisions(page), `${id} at ${width} px`).toEqual([]);
    }
  }
});

test("the outcomes stay hidden until the reader opens them", async ({ page }) => {
  await page.goto(guidePath);
  for (const { id, outcome, picture } of endings) {
    const fold = page.locator(`#${id} details`, { hasText: outcome });
    await expect(fold.getByText(outcome)).toBeHidden();
    await expect(page.getByRole("img", { name: picture.alt })).toHaveCount(0);
    await fold.locator("summary").click();
    await expect(fold.getByText(outcome)).toBeVisible();
    await expect(page.getByRole("img", { name: picture.alt })).toBeVisible();
  }
});

test("a wheel over the map scrolls the page, and with Ctrl it zooms the map", async ({ page }) => {
  await live(page);
  const top = await faceMap(page);
  const start = await centre(page, "Hermit Yogek");
  const before = await spread(page);
  await page.mouse.move(start.x + 60, start.y + 40);
  await page.mouse.wheel(0, 200);
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(top + 100);
  expect(await faceMap(page)).toBe(top);
  await expect.poll(async () => Math.abs((await spread(page)) - before)).toBeLessThan(2);
  await page.keyboard.down("Control");
  await page.mouse.wheel(0, -100);
  await page.keyboard.up("Control");
  await expect.poll(() => spread(page)).toBeGreaterThan(before * 1.2);
  expect(await page.evaluate(() => scrollY)).toBe(top);
});

test("the map says nothing to a reader who scrolls the page past it", async ({ page }) => {
  await live(page);
  await faceMap(page);
  const start = await centre(page, "Hermit Yogek");
  await page.mouse.move(start.x + 60, start.y + 40);
  for (let step = 0; step < 5; step++) await page.mouse.wheel(0, 40);
  await page.waitForTimeout(500);
  await expect(page.locator(".hint")).toHaveCSS("opacity", "0");
  await page.getByRole("button", { name: "Zoom in" }).press("Enter");
  await expect(page.locator(".hint")).toHaveCSS("opacity", "1");
});

for (const reducedMotion of ["reduce", "no-preference"] as const) {
  test(`the map waits for the reader to settle with motion set to ${reducedMotion}`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion });
    await live(page);
    await page.evaluate(() => scrollTo(0, 900));
    await page.waitForTimeout(1500);
    const before = await centre(page, "Hermit Yogek");
    // The page scrolls by itself, because a slow test runner would pause long enough for the map to move.
    const strayed = await page.evaluate(async () => {
      const pin = [...document.querySelectorAll(".pin")].find((link) =>
        link.textContent!.includes("Hermit Yogek"),
      )!;
      const { x, y } = pin.getBoundingClientRect();
      let far = 0;
      for (let end = performance.now() + 900; performance.now() < end;) {
        scrollBy(0, 60);
        await new Promise(requestAnimationFrame);
        const now = pin.getBoundingClientRect();
        far = Math.max(far, Math.hypot(now.x - x, now.y - y));
      }
      return far;
    });
    expect(strayed).toBeLessThan(1);
    await expect
      .poll(async () => {
        const now = await centre(page, "Hermit Yogek");
        return Math.hypot(now.x - before.x, now.y - before.y);
      })
      .toBeGreaterThan(20);
  });
}

test("a jump lands below the header and leaves nothing half faded", async ({ page }) => {
  await page.goto(guidePath);
  await page.locator('nav a[href="#gold"]').first().press("Enter");
  const target = page.locator("#gold");
  await expect(target).toHaveCSS("opacity", "1");
  const [header, box] = [
    await page.locator("header").first().boundingBox(),
    await target.boundingBox(),
  ];
  expect(box!.y).toBeGreaterThanOrEqual(header!.y + header!.height);
  expect(box!.y).toBeLessThan(header!.y + header!.height + 40);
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
  await faceMap(page);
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

  test("nothing on the still map covers a name or a number", async ({ page }) => {
    for (const width of [320, 390, 768, 1100, 1180, 1280, 1440, 1920, 2560]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(guidePath);
      expect(await collisions(page), `at ${width} px`).toEqual([]);
    }
  });

  test("the map is a still with working pins, and the outcomes still open", async ({ page }) => {
    await page.goto(guidePath);
    await expect(page.getByRole("button")).toHaveCount(0);
    const picture = await map(page).locator("img").boundingBox();
    expect(picture?.width).toBeGreaterThan(300);
    await pin(page, "Blossom of Serenity").click();
    await expect(page).toHaveURL(/#serene-end$/);
    const section = page.getByRole("region", { name: "A Serene End" });
    await expect(section.getByRole("heading", { level: 3 })).toBeInViewport();
    const outcome = section.locator("details").last();
    await outcome.locator("summary").click();
    await expect(outcome.locator("p").first()).toBeVisible();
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
