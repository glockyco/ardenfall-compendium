import { expect, test } from "@playwright/test";
import { fullUrl } from "../playwright.config.ts";
import { guidePath, rulesRoute } from "../src/lib/site.ts";

const missing = "/items/no-such-item--00000000";

test("an address without a page answers 404 and leads to the map and the search", async ({
  page,
}) => {
  const failed: string[] = [];
  page.on("response", (response) => {
    if (response.status() >= 400 && !response.url().endsWith(missing)) failed.push(response.url());
  });
  expect((await page.goto(missing))?.status()).toBe(404);
  const main = page.getByRole("main");
  await expect(main.locator('a[href="/map"]')).toBeVisible();
  await main.getByRole("button", { name: "Search" }).click();
  const search = page.getByRole("dialog", { name: "Search" });
  await search.getByRole("combobox").fill("quest");
  await expect(search.getByRole("option").first()).toBeVisible();
  expect(failed, "files that the page can't load at a nested address").toEqual([]);
});

test("a result opens the fold that it leads to, and an empty search offers other ways", async ({
  page,
}) => {
  await page.goto("/about");
  const search = page.getByRole("dialog", { name: "Search" });
  await page.getByRole("button", { name: "Search", exact: true }).click();
  // The written page of the Demo's quest folds the way back out of the cave.
  await search.getByRole("combobox").fill("Getting back down");
  await search.locator(`a[href="${guidePath}#down"]`).click();
  await expect(page).toHaveURL(`${guidePath}#down`);
  await expect(page.locator("#down details")).toHaveAttribute("open");
  await expect(page.locator("#down")).toBeInViewport();
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await search.getByRole("combobox").fill("xqzt");
  await expect(search.getByRole("status")).toHaveText("No results.");
  await expect(search.getByRole("link", { name: "Quests", exact: true })).toBeVisible();
});

test("reduced motion keeps the fades and drops what travels, grows or never ends", async ({
  page,
}) => {
  const menu = page.getByRole("navigation", { name: "Site" });
  const steps: Record<string, () => Promise<unknown>> = {
    "while the map loads": () => page.goto(`${fullUrl}/items/draught-of-gloamlight`),
    "with the mouse on a picture of the menu": async () => {
      await menu.locator("summary").filter({ hasText: "World" }).click();
      await menu.getByRole("link", { name: "Places" }).hover();
    },
    "when a fold opens": async () => {
      await page.keyboard.press("Escape");
      await page.getByText(/^\d+ more$/).click();
    },
  };
  // This keeps the map in the state of loading.
  await page.route("**/map/map.json", () => {});
  // An animation can be over before a test looks, so the page notes each one as it starts.
  await page.addInitScript(() => {
    const calm =
      /^(?:opacity|color|filter|box-shadow|visibility|content-visibility|(?:background|text-decoration).*)$/;
    const known = new WeakSet<Animation>();
    const note = () => {
      for (const animation of document.getAnimations()) {
        if (known.has(animation)) continue;
        known.add(animation);
        const { effect } = animation;
        const { target } = effect as KeyframeEffect;
        const frames = (effect as KeyframeEffect).getKeyframes().flatMap(Object.keys);
        const moving = frames.filter((name) => !/^(?:offset|computedOffset|easing|composite)$/.test(name) && !calm.test(name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`))); // prettier-ignore
        if (effect!.getTiming().iterations === Infinity) moving.push("never ends");
        if (moving.length > 0) moves.push(`${target!.outerHTML.slice(0, 60)}: ${[...new Set(moving)].join()}`); // prettier-ignore
      }
    };
    const moves: string[] = [];
    Object.assign(window, { moves });
    addEventListener("transitionrun", note, true);
    addEventListener("animationstart", note, true);
  });
  const moves = () =>
    page.evaluate(() => (window as unknown as { moves: string[] }).moves.splice(0));
  for (const reducedMotion of ["no-preference", "reduce"] as const) {
    await page.emulateMedia({ reducedMotion });
    for (const [step, act] of Object.entries(steps)) {
      await act();
      if (reducedMotion === "no-preference")
        await expect.poll(async () => (await moves()).length, step).toBeGreaterThan(0); // prettier-ignore
      else {
        await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))); // prettier-ignore
        expect(await moves(), step).toEqual([]);
      }
    }
  }
});

for (const [width, height] of [
  [1280, 800],
  [390, 844],
] as const)
  test(`home shows its ways without scrolling at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    const main = page.getByRole("main");
    await expect(main.getByRole("button", { name: /^Search/ })).toBeInViewport({ ratio: 1 });
    await expect(main.getByRole("heading", { name: "Quests" })).toBeInViewport({ ratio: 1 });
  });

test("the pictures at the top of the rules lead to each of them", async ({ page }) => {
  await page.goto(rulesRoute);
  const topics = page.getByRole("main").getByRole("listitem").filter({ has: page.locator('a[href^="#"]') }); // prettier-ignore
  await topics.first().click();
  const href = (await topics.first().getByRole("link").getAttribute("href"))!;
  await expect(page).toHaveURL(rulesRoute + href);
  await expect(page.locator(href)).toBeInViewport();
});
