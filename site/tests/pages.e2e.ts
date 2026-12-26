import { expect, test } from "@playwright/test";
import type { SearchIndex } from "../src/lib/full/search.ts";
import { guards } from "../src/lib/guide/rules.ts";
import { demoPath, guidePath, rulesPath } from "../src/lib/site.ts";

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
  const { entries } = await (await page.request.get("/search.json")).json();
  await search.getByRole("combobox").fill(entries[0][1]);
  await expect(search.getByRole("option").first()).toBeVisible();
  expect(failed, "files that the page can't load at a nested address").toEqual([]);
});

test("a result opens the fold that it leads to, and an empty search offers other ways", async ({
  page,
}) => {
  await page.goto("/about");
  const search = page.getByRole("dialog", { name: "Search" });
  const { entries } = (await (await page.request.get("/search.json")).json()) as SearchIndex;
  const all = entries.flatMap(([url, , , , , others]) =>
    others.map(([name, part]) => ({ name, url: `${url?.replace(/#.*$/, "")}#${part}` })),
  );
  // One of a quest and one of the guide, whichever they are.
  for (const path of [guidePath, demoPath]) {
    await page.goto(path);
    const folded = await page
      .locator(".fold[id]")
      .evaluateAll((folds) => folds.map(({ id }) => id));
    const fold = all.find(({ url }) => folded.some((id) => url === `${path}#${id}`))!;
    await page.goto("/about");
    await page.getByRole("button", { name: "Search", exact: true }).click();
    await search.getByRole("combobox").fill(fold.name);
    await search.locator(`a[href="${fold.url}"]`).click();
    await expect(page).toHaveURL(fold.url);
    await expect(page.locator(`[id="${fold.url.split("#")[1]}"] details`)).toHaveAttribute("open");
  }
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await search.getByRole("combobox").fill("xqzt");
  await expect(search.getByRole("status")).toHaveText("No results.");
  for (const href of [demoPath, "/map", "/quests"])
    await expect(search.locator(`a[href="${href}"]`)).toBeVisible();
});

test("reduced motion keeps the fades and drops what travels, grows or never ends", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const path of ["/", guidePath, "/people"]) {
    await page.goto(path);
    // Point at everything that answers, and open what folds, so that every movement has its chance.
    for (const part of await page.locator("a:visible, button:visible").all())
      await part.hover({ force: true, timeout: 1000 }).catch(() => undefined);
    const moves = await page.evaluate(async () => {
      document.querySelectorAll("details").forEach((part) => (part.open = true));
      await new Promise((done) => requestAnimationFrame(done));
      const calm =
        /^(opacity|color|filter|box-shadow|content-visibility|text-decoration.*|background.*|visibility)$/;
      return document.getAnimations().flatMap((each) => {
        const effect = each.effect as KeyframeEffect;
        const endless = effect.getTiming().iterations === Infinity;
        const names = effect
          .getKeyframes()
          .flatMap((frame) => Object.keys(frame))
          .filter((name) => !["offset", "computedOffset", "easing", "composite"].includes(name))
          .map((name) => name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`));
        const wild = names.filter((name) => !calm.test(name));
        return endless || wild.length > 0
          ? [
              `${(effect.target as Element).outerHTML.slice(0, 60)}: ${endless ? "endless " : ""}${wild.join()}`,
            ]
          : [];
      });
    });
    expect(moves, path).toEqual([]);
  }
});

test("nothing on the panorama covers a name or a number", async ({ page }) => {
  for (const width of [390, 768, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/");
    const covered = await page
      .getByRole("region", { name: "Quest area" })
      .locator("div.picture")
      .evaluate((picture) => {
        const boxes = [...picture.querySelectorAll("a, a > span:last-child")]
          .map((part) => ({
            text: part.textContent,
            mark: part.matches("a"),
            box: part.getBoundingClientRect(),
          }))
          .filter(({ box }) => box.width > 2);
        return boxes.flatMap((a, i) =>
          boxes.slice(i + 1).flatMap((b) => {
            // A mark is a circle with an outline of 2 pixels or more.
            const edge = a.mark && b.mark ? 2 : 0;
            const apart = Math.hypot(a.box.x - b.box.x, a.box.y - b.box.y);
            if (a.mark && b.mark && apart > a.box.width + 2 * edge) return [];
            const free =
              a.box.right <= b.box.left ||
              b.box.right <= a.box.left ||
              a.box.bottom <= b.box.top ||
              b.box.bottom <= a.box.top;
            return free ? [] : [`${a.text} and ${b.text}`];
          }),
        );
      });
    expect(covered, `at ${width} px`).toEqual([]);
  }
});

test("a guard's page says that they take bounties, and leads to the rules", async ({ page }) => {
  for (const name of guards) {
    await page.goto("/people");
    await page.getByRole("main").getByRole("link", { name }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
    await page
      .getByRole("region", { name: "Services" })
      .getByRole("link", { name: "Crime and bounty" })
      .click();
    await expect(page).toHaveURL(new RegExp(`${rulesPath}#bounty$`));
    await expect(page.locator("#bounty")).toBeInViewport();
  }
});
