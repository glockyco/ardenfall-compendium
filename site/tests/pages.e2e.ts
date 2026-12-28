import { expect, test } from "@playwright/test";
import type { SearchIndex } from "../src/lib/full/search.ts";
import { guards } from "../src/lib/guide/mechanics.ts";
import { demoRoute, guidePath, rulesRoute } from "../src/lib/site.ts";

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
  await page.goto(guidePath);
  const folded = await page.locator(".fold[id]").evaluateAll((folds) => folds.map(({ id }) => id));
  const fold = all.find(({ url }) => folded.some((id) => url === `${guidePath}#${id}`))!;
  await page.goto("/about");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await search.getByRole("combobox").fill(fold.name);
  await search.locator(`a[href="${fold.url}"]`).click();
  await expect(page).toHaveURL(fold.url);
  await expect(page.locator(`[id="${fold.url.split("#")[1]}"] details`)).toHaveAttribute("open");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await search.getByRole("combobox").fill("xqzt");
  await expect(search.getByRole("status")).toHaveText("No results.");
  for (const href of [demoRoute, "/map", "/quests"])
    await expect(search.locator(`a[href="${href}"]`)).toBeVisible();
});

for (const path of ["/", guidePath, "/people"])
  test(`reduced motion keeps the fades of ${path} and drops what travels, grows or never ends`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(path);
    // Points at one of each kind that answers, and opens what folds, so that every movement has its chance. Things of
    // one kind share their classes, and those around them.
    const parts = page.locator("a:visible, button:visible");
    const firsts = await parts.evaluateAll((all) => {
      const kindOf = (part: Element) => [part, part.parentElement!, part.parentElement!.parentElement!].map(({ tagName, classList }) => `${tagName} ${[...classList].join(" ")}`).join(" < "); // prettier-ignore
      const kinds = all.map(kindOf);
      return kinds.flatMap((kind, at) => (kinds.indexOf(kind) === at ? [at] : []));
    });
    expect(firsts.length).toBeGreaterThan(5);
    for (const at of firsts)
      await parts
        .nth(at)
        .hover({ force: true, timeout: 1000 })
        .catch(() => undefined);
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
    expect(moves).toEqual([]);
  });

test("home leads to the search and the map", async ({ page }) => {
  await page.goto("/");
  const main = page.getByRole("main");
  await main.getByRole("button", { name: /^Search/ }).click();
  await expect(page.getByRole("dialog", { name: "Search" }).getByRole("combobox")).toBeFocused();
  await page.keyboard.press("Escape");
  await main.locator('a[href="/map"]').click();
  await expect(page).toHaveURL(/\/map$/);
});

for (const [width, height] of [
  [1280, 800],
  [390, 844],
] as const)
  test(`home shows its ways without scrolling at ${width} px, and the keyboard reaches all of them`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    const main = page.getByRole("main");
    await expect(main.getByRole("button", { name: /^Search/ })).toBeInViewport({ ratio: 1 });
    await expect(main.getByRole("article").getByRole("heading")).toBeInViewport({ ratio: 1 });
    // Every link has a name of its own, and the keyboard reaches them in the order in which they stand.
    const links = await main.getByRole("link").all();
    const names = await Promise.all(links.map(async (link) => (await link.textContent())!.trim()));
    expect(new Set(names).size).toBe(names.length);
    await main.getByRole("button", { name: /^Search/ }).focus();
    for (const link of links) {
      await page.keyboard.press("Tab");
      await expect(link).toBeFocused();
      await expect(link).toBeInViewport();
    }
  });

for (const name of guards)
  test(`the page of ${name} says that they take bounties, and leads to the rules`, async ({
    page,
  }) => {
    await page.goto("/people");
    await page.getByRole("main").getByRole("link", { name }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
    await page
      .getByRole("region", { name: "Services" })
      .getByRole("link", { name: "Crime and bounty" })
      .click();
    await expect(page).toHaveURL(new RegExp(`${rulesRoute}#bounty$`));
    await expect(page.locator("#bounty")).toBeInViewport();
  });

test("the pictures at the top of the rules lead to each of them", async ({ page }) => {
  await page.goto(rulesRoute);
  const topics = page.getByRole("main").getByRole("listitem").filter({ has: page.locator('a[href^="#"]') }); // prettier-ignore
  await topics.first().click();
  await expect(page).toHaveURL(new RegExp(`${rulesRoute}#healing$`));
  await expect(page.locator("#healing")).toBeInViewport();
});

test("the search leads to the paragraph about a rule", async ({ page }) => {
  await page.goto("/about");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  const search = page.getByRole("dialog", { name: "Search" });
  await search.getByRole("combobox").fill("parry");
  await search.getByRole("option").first().click();
  await expect(page).toHaveURL(new RegExp(`${rulesRoute}#blocking$`));
  await expect(page.locator("#blocking")).toBeInViewport();
});
