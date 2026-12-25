import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { guidePath, origin, pages, siteName } from "../src/lib/site.ts";
import { coveredAlong } from "./covered.ts";

const missing = "/items/no-such-item--00000000";
const everyPage = [...pages, "/map", "/items", "/people", "/creatures", "/spells", missing];

/** Opens every folded part of the page, so that a check also sees what it hides, and waits until it has faded in. */
const unfold = (page: Page) =>
  page.evaluate(async () => {
    document
      .querySelectorAll<HTMLDetailsElement>("main details")
      .forEach((part) => (part.open = true));
    const fades = document.getAnimations().filter((each) => each instanceof CSSTransition);
    // A fade that the page replaces ends too, with an error.
    await Promise.allSettled(fades.map((fade) => fade.finished));
  });

test("each page has its own title and description and names its address", async ({ page }) => {
  const seen = new Set<string>();
  for (const path of pages) {
    const response = await page.goto(path);
    expect(response?.status(), path).toBe(200);
    for (const text of [
      await page.title(),
      await page.locator('meta[name="description"]').getAttribute("content"),
    ]) {
      expect(text, path).toBeTruthy();
      expect(seen, `${path} repeats "${text}"`).not.toContain(text);
      seen.add(text ?? "");
    }
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.locator('meta[name="robots"]')).toHaveCount(0);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", origin + path);
    const preview = await page.locator('meta[property="og:image"]').getAttribute("content");
    const picture = await page.request.get(new URL(preview ?? "").pathname);
    expect(picture.headers()["content-type"]).toBe("image/jpeg");
  }
});

test("every page in the sitemap says what it is, in words of its own", async ({ page }) => {
  const sitemap = await (await page.request.get("/sitemap.xml")).text();
  const paths = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(
    ([, url]) => new URL(url!).pathname,
  );
  expect(paths.length).toBeGreaterThan(20);
  const seen = new Map<string, string>();
  for (const path of paths) {
    const response = await page.request.get(path, { maxRedirects: 0 });
    expect(response.status(), path).toBe(200);
    const html = await response.text();
    for (const text of [
      /<title>([^<]*)<\/title>/.exec(html)?.[1],
      /<meta name="description" content="([^"]*)"/.exec(html)?.[1],
    ]) {
      expect(text, path).toBeTruthy();
      expect(text, path).toMatch(/Demo|Ardenfall Compendium/);
      expect(seen.get(text!), `${path} repeats "${text}"`).toBeUndefined();
      seen.set(text!, path);
    }
    expect(html, path).toContain(`<link rel="canonical" href="${origin}${path}"`);
    expect(html, path).not.toContain('name="robots"');
  }
});

test("an old address leads to the page about the same thing", async ({ page }) => {
  const rules = (await readFile(join(import.meta.dirname, "../static/_redirects"), "utf8"))
    .split("\n")
    .filter((line) => line.startsWith("/"))
    .map((line) => line.split(" ") as [string, string]);
  // One of each kind of address.
  const kinds = Map.groupBy(rules, ([from]) => from.split("/")[1]);
  expect(kinds.size).toBeGreaterThan(5);
  for (const [[from, to]] of kinds.values() as Iterable<[[string, string]]>) {
    const moved = await page.request.get(from, { maxRedirects: 0 });
    expect(moved.status(), from).toBe(301);
    expect(moved.headers().location, from).toBe(to);
    expect((await page.request.get(to.replace(/#.*/, ""))).status(), to).toBe(200);
  }
});

test("home tells search engines the name of the site", async ({ page }) => {
  await page.goto("/");
  const data = await page.locator('script[type="application/ld+json"]').textContent();
  expect(JSON.parse(data ?? "")).toMatchObject({
    "@type": "WebSite",
    name: siteName,
    url: `${origin}/`,
  });
});

test("the sitemap lists every built page that search engines may index", async ({ page }) => {
  const build = join(import.meta.dirname, "../build");
  const built: string[] = [];
  for (const file of await readdir(build, { recursive: true })) {
    if (!file.endsWith(".html")) continue;
    const path = `/${file.replace(/(^|\/)index\.html$/, "").replace(/\.html$/, "")}`;
    const html = await readFile(join(build, file), "utf8");
    if (!html.includes('<meta name="robots"')) built.push(origin + path);
  }
  const sitemap = await (await page.request.get("/sitemap.xml")).text();
  const listed = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map((match) => match[1]);
  expect(listed.sort()).toEqual(built.sort());
  expect(await (await page.request.get("/robots.txt")).text()).toContain(`${origin}/sitemap.xml`);
});

test("every internal link and anchor leads somewhere", async ({ browser, baseURL }) => {
  // The files as built, before a script can repair them.
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL: baseURL ?? "" });
  const page = await context.newPage();
  const links = new Set<string>();
  for (const path of everyPage) {
    await page.goto(path);
    const found = await page
      .locator("a[href]")
      .evaluateAll((anchors) =>
        (anchors as HTMLAnchorElement[])
          .filter((anchor) => anchor.origin === location.origin)
          .map((anchor) => anchor.pathname + anchor.hash),
      );
    for (const link of found) links.add(link);
  }
  expect(links.size).toBeGreaterThan(10);
  for (const link of links) {
    const [path = "/", id] = link.split("#");
    if (path === missing) {
      expect(id, "the 404 page only links inside itself to skip the header").toBe("main");
      continue;
    }
    expect((await page.goto(path))?.status(), link).toBeLessThan(400);
    if (id) await expect(page.locator(`[id="${id}"]`), link).toHaveCount(1);
  }
  await context.close();
});

test("an address without a page answers 404 and leads to home and the guide", async ({ page }) => {
  const failed: string[] = [];
  page.on("response", (response) => {
    if (response.status() >= 400 && !response.url().endsWith(missing)) failed.push(response.url());
  });
  expect((await page.goto(missing, { waitUntil: "networkidle" }))?.status()).toBe(404);
  expect(failed, "files that the page can't load at a nested address").toEqual([]);
  const main = page.getByRole("main");
  await expect(main.locator(`a[href="${guidePath}"]`)).toBeVisible();
  await expect(main.locator('a[href="/"]')).toBeVisible();
});

test("no page scrolls sideways", async ({ page }) => {
  for (const path of everyPage) {
    await page.goto(path);
    await unfold(page);
    for (const width of [320, 390, 768, 899, 900, 1100, 1280, 1920]) {
      await page.setViewportSize({ width, height: 800 });
      const extra = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(extra, `${path} at ${width} px`).toBe(0);
    }
  }
});

for (const width of [390, 1280]) {
  test(`each page meets WCAG 2.2 AA at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    for (const path of everyPage) {
      await page.goto(path);
      await unfold(page);
      if (path === guidePath) {
        await page.getByRole("region", { name: "Map" }).scrollIntoViewIfNeeded();
        await expect(page.getByRole("button", { name: "Zoom in" })).toBeVisible();
      }
      const { violations } = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
        .analyze();
      expect(
        violations.map((violation) => [violation.id, violation.nodes.map((node) => node.html)]),
        path,
      ).toEqual([]);
    }
  });
}

test("the open menu of a phone meets WCAG 2.2 AA", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto("/items");
  await page.getByRole("banner").getByText("Menu").click();
  await expect(page.getByRole("banner").getByRole("link", { name: "Creatures" })).toBeVisible();
  const { violations } = await new AxeBuilder({ page }).include("header").analyze();
  expect(violations.map(({ id, nodes }) => [id, nodes.map(({ html }) => html)])).toEqual([]);
});

test("reduced motion keeps the fades and drops what travels, grows or never ends", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const path of everyPage) {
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

for (const reducedMotion of ["reduce", "no-preference"] as const) {
  test(`folds fade in and out with motion set to ${reducedMotion}`, async ({
    page,
    browserName,
  }) => {
    test.skip(browserName !== "chromium", "only Chromium reports the hidden part of a fold");
    await page.emulateMedia({ reducedMotion });
    await page.goto(guidePath);
    for (const fold of [
      page.locator("#iago details"),
      page.locator("#serene-end details.outcome"),
    ]) {
      for (const open of [true, false]) {
        await fold.locator("summary").click();
        const between = await fold.evaluate(async (part) => {
          const seen: number[] = [];
          for (let frame = 0; frame < 60; frame++) {
            seen.push(Number(getComputedStyle(part, "::details-content").opacity));
            await new Promise((done) => requestAnimationFrame(done));
          }
          return seen.filter((opacity) => opacity > 0.05 && opacity < 0.95).length;
        });
        expect(between).toBeGreaterThan(3);
        await expect(fold).toHaveJSProperty("open", open);
      }
    }
  });
}

test("the header stands in the same place on every page", async ({ page }) => {
  for (const width of [390, 1280, 1800]) {
    await page.setViewportSize({ width, height: 800 });
    const places = new Set<string>();
    for (const path of everyPage) {
      await page.goto(path);
      const boxes = await page
        .locator("header :is(.brand img, .name, nav > a)")
        .evaluateAll((parts) =>
          parts.map((part) => {
            const { x, y, width: w, height } = part.getBoundingClientRect();
            return [x, y, w, height];
          }),
        );
      expect(boxes.length).toBeGreaterThan(2);
      places.add(JSON.stringify(boxes));
      await page.mouse.wheel(0, 500);
      await expect(page.locator("header .brand img")).toBeInViewport();
    }
    expect([...places], `at ${width} px`).toHaveLength(1);
  }
});

test("every picture loads and has a text for readers who can't see it", async ({ page }) => {
  for (const path of everyPage) {
    await page.goto(path);
    for (const image of await page.locator("img").all()) {
      await expect(image).toHaveAttribute("alt", /.*/);
      if (!(await image.isVisible())) continue;
      await image.evaluate((node) => node.scrollIntoView());
      await expect
        .poll(() => image.evaluate((node) => (node as HTMLImageElement).naturalWidth), path)
        .toBeGreaterThan(0);
    }
  }
});

test("nothing on the panorama covers a name or a number", async ({ page }) => {
  for (const width of [320, 390, 640, 768, 961, 1100, 1280, 1920]) {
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

test("nothing is painted over a text, from the top of a page to its end", async ({ page }) => {
  test.slow();
  for (const path of everyPage) {
    for (const [width, height] of [
      [390, 844],
      [1280, 800],
      [1800, 992],
    ] as const) {
      await page.setViewportSize({ width, height });
      await page.goto(path);
      expect(await coveredAlong(page), `${path} at ${width} px`).toEqual([]);
    }
  }
});
