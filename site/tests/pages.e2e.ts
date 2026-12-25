import { readdir } from "node:fs/promises";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { guidePath, origin, pages, siteName } from "../src/lib/site.ts";

const missing = "/items/potion-of-lesser-restore-health--069eebd8";
const everyPage = [...pages, missing];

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
    await page.goto(path);
    if ((await page.locator('meta[name="robots"]').count()) === 0) built.push(origin + path);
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

test("an old Demo address answers 404 and leads to home and the guide", async ({ page }) => {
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

test("reduced motion keeps the fades and drops what travels, grows or never ends", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const path of ["/", guidePath]) {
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

test("folds fade in and out, also with reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(guidePath);
  const fold = page.locator("#iago details");
  for (const open of [true, false]) {
    await fold.locator("summary").click();
    const between = await fold.evaluate(async (part) => {
      const opacity = () => Number(getComputedStyle(part, "::details-content").opacity);
      let count = 0;
      for (let frame = 0; frame < 60 && (frame < 4 || opacity() % 1 !== 0); frame++) {
        if (opacity() > 0.05 && opacity() < 0.95) count++;
        await new Promise((done) => requestAnimationFrame(done));
      }
      return count;
    });
    expect(between, open ? "opening" : "closing").toBeGreaterThan(1);
    await expect(fold).toHaveJSProperty("open", open);
  }
});

test("every picture loads and has a text for readers who can't see it", async ({ page }) => {
  for (const path of ["/", guidePath]) {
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
  for (const width of [390, 768, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/");
    const covered = await page.locator(".picture").evaluate((picture) => {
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
