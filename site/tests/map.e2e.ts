import { expect, test, type Page } from "@playwright/test";
import { pins } from "../src/lib/guide/content.ts";
import { guidePath } from "../src/lib/site.ts";
import { expectInPlace, freezable } from "./drawn.ts";

const pane = (page: Page) => page.getByRole("region", { name: "Map of the quest" });
const button = (page: Page, name: string) => page.getByRole("button", { name });
const whole = "Show the whole quest area";

/** Clicks a pin where it is, or follows its link when it lies outside the pane or under a name. */
async function press(page: Page, id: string) {
  const at = await page.locator(`.pin[data-name="${id}"]`).evaluate((pin: HTMLElement) => {
    const { left, top, width, height } = pin.getBoundingClientRect();
    const [x, y] = [left + width / 2, top + height / 2];
    if (pin.contains(document.elementFromPoint(x, y))) return { x, y };
    pin.click();
    return undefined;
  });
  if (at) await page.mouse.click(at.x, at.y);
}

for (const reducedMotion of ["no-preference", "reduce"] as const) {
  test.describe(`with motion set to ${reducedMotion}`, () => {
    test.beforeEach(async ({ page }) => {
      test.slow();
      await page.emulateMedia({ reducedMotion });
      await page.setViewportSize({ width: 1500, height: 900 });
      await freezable(page);
      await page.goto(guidePath);
      await expect(button(page, "Zoom in")).toBeVisible();
      // From here on the map fills the window beside the text.
      await page.evaluate(() => scrollTo(0, 700));
    });

    test("the ways, the ground and the pins stay together from pin to pin", async ({ page }) => {
      let judged = await expectInPlace(page, "at first");
      for (const { id } of pins) {
        await press(page, id);
        // The map waits 180 ms for the reader to settle, and then it flies for 900 ms.
        await page.waitForTimeout(350);
        judged += await expectInPlace(page, `on the way to ${id}`);
        await page.waitForTimeout(200);
        await page.mouse.wheel(0, 120);
        judged += await expectInPlace(page, `on the way to ${id}, while the page scrolls`);
        await page.waitForTimeout(1300);
        judged += await expectInPlace(page, `at ${id}`);
      }
      // One pin after the other, faster than the map can follow.
      for (const { id } of [...pins, ...pins.toReversed()]) {
        await press(page, id);
        await page.waitForTimeout(230);
      }
      judged += await expectInPlace(page, "in a hurry");
      await page.waitForTimeout(1500);
      judged += await expectInPlace(page, "after the hurry");
      expect(judged).toBeGreaterThan(40);
    });

    test("they stay together while the reader moves the map", async ({ page }) => {
      let judged = 0;
      const look = async (when: string) => (judged += await expectInPlace(page, when));
      const box = (await pane(page).boundingBox())!;
      const [x, y] = [box.x + box.width * 0.45, 500];
      const drag = async (dx: number, dy: number) => {
        await page.mouse.move(x, y);
        await page.mouse.down();
        await page.mouse.move(x + dx / 2, y + dy / 2, { steps: 4 });
        await look(`half a drag by ${dx}, ${dy}`);
        await page.mouse.move(x + dx, y + dy, { steps: 4 });
        await page.mouse.up();
        await look(`after a drag by ${dx}, ${dy}`);
      };
      for (const id of ["flower", "blossom"]) {
        await press(page, id);
        await page.waitForTimeout(500);
        await button(page, "Zoom in").click();
        await page.waitForTimeout(100);
        await look(`zooming in on the way to ${id}`);
        await page.waitForTimeout(600);
        await look(`zoomed in at ${id}`);
        await drag(-140, 90);
        await button(page, "Zoom out").click();
        await button(page, "Zoom out").click();
        await look("zooming out twice");
        await button(page, whole).click();
        await page.waitForTimeout(300);
        // A drag takes the map out of its flight.
        await drag(80, -60);
        await button(page, whole).click();
        await page.waitForTimeout(1400);
        await look("the whole area");
        await page.mouse.move(x, y);
        await page.keyboard.down("Control");
        for (let turn = 0; turn < 6; turn++) await page.mouse.wheel(0, -40);
        await look("a pinch on a trackpad");
        for (let turn = 0; turn < 3; turn++) await page.mouse.wheel(0, 40);
        await page.keyboard.up("Control");
        await look("after the pinch");
      }
      expect(judged).toBeGreaterThan(30);
    });

    test("no edge cuts a pin that shows", async ({ page }) => {
      await button(page, "Zoom in").click();
      await page.waitForTimeout(600);
      const box = (await pane(page).boundingBox())!;
      const [x, y] = [box.x + box.width * 0.45, 480];
      let fading = 0;
      for (const [dx, dy] of [
        [17, 5],
        [-26, 13],
        [9, -24],
      ] as const) {
        await page.mouse.move(x, y);
        await page.mouse.down();
        for (let step = 1; step <= 9; step++) {
          await page.mouse.move(x + dx * step, y + dy * step);
          await expectInPlace(page, `${step} steps by ${dx}, ${dy}`);
          fading += await page.locator(".spot[data-pin]").evaluateAll(
            (spots) =>
              spots.filter((spot) => {
                const opacity = Number(getComputedStyle(spot).opacity);
                return opacity > 0.05 && opacity < 0.95;
              }).length,
          );
        }
        await page.mouse.up();
      }
      expect(fading, "pins on their way out").toBeGreaterThan(3);
    });

    test("they stay together when the window changes its size", async ({ page }) => {
      let judged = 0;
      for (const [index, width] of [1280, 1800, 1000, 700, 1440, 390, 1500].entries()) {
        await press(page, pins[index % pins.length]!.id);
        await page.waitForTimeout(450);
        await page.setViewportSize({ width, height: 700 + (index % 3) * 120 });
        await pane(page).evaluate((node) => {
          const { top, bottom } = node.getBoundingClientRect();
          if (bottom < 100 || top > innerHeight - 100) node.scrollIntoView();
        });
        await page.waitForTimeout(60);
        judged += await expectInPlace(page, `just now ${width} px wide`);
        await page.waitForTimeout(1300);
        judged += await expectInPlace(page, `${width} px wide`);
      }
      expect(judged).toBeGreaterThan(14);
    });
  });
}

/** The still map with its picture and its links. */
async function expectStill(page: Page) {
  await expect(pane(page).locator("img")).toBeVisible();
  await expect(button(page, "Zoom in")).toHaveCount(0);
  await expect(pane(page).locator("canvas")).toHaveCount(0);
  await pane(page).getByRole("link", { name: "Vine of Chaos" }).click();
  await expect(page).toHaveURL(/#chaotic-end$/);
}

test("a browser without WebGL keeps the still map", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.addInitScript(() => {
    const ask = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      ...kind: unknown[]
    ) {
      return String(kind[0]).startsWith("webgl") ? null : Reflect.apply(ask, this, kind);
    } as typeof ask;
  });
  await page.goto(guidePath);
  await page.waitForTimeout(3000);
  await expectStill(page);
  expect(errors).toEqual([]);
});

test("the still map comes back when the browser takes WebGL away", async ({ page }) => {
  await page.goto(guidePath);
  await expect(button(page, "Zoom in")).toBeVisible();
  await pane(page)
    .locator("canvas")
    .evaluate((canvas: HTMLCanvasElement) =>
      canvas.getContext("webgl2")!.getExtension("WEBGL_lose_context")!.loseContext(),
    );
  await expectStill(page);
});

test("the map's code loads only when the map comes near", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 500 });
  const sizes: number[] = [];
  page.on("response", async (answer) => {
    if (answer.url().endsWith(".js")) sizes.push((await answer.body()).length);
  });
  await page.goto(guidePath);
  await page.waitForTimeout(1200);
  expect(Math.max(...sizes)).toBeLessThan(200_000);
  await pane(page).evaluate((node) => node.scrollIntoView());
  await expect(button(page, "Zoom in")).toBeVisible();
  expect(Math.max(...sizes)).toBeGreaterThan(200_000);
});
