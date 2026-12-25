import { test, type Browser, type Page } from "@playwright/test";

/** For the few tests that also run in Firefox and WebKit. All others run in Chromium only. */
export const everywhere = { tag: "@everywhere" };
/** The same for a test that moves a map. GitHub's Firefox has no WebGL, so playwright.config.ts leaves it out there. */
export const everywhereWithMap = { tag: ["@everywhere", "@webgl"] };

/** For a test that measures how fast a map draws. GitHub's runners have no graphics card, so it doesn't run there. */
export const withGraphicsCard = { tag: "@graphics-card" };

export async function hasWebGL(browser: Browser) {
  const page = await browser.newPage();
  const has = await page.evaluate(
    () => document.createElement("canvas").getContext("webgl2") !== null,
  );
  await page.close();
  return has;
}

/**
 * A test that needs a map that moves. Without WebGL the pages show none, and a test would wait for it in vain,
 * so it fails at once and says why. A browser that blocks WebGL does so until it closes, so asking once is enough.
 */
export const mapTest = test.extend<object, { graphics: void }>({
  graphics: [
    async ({ browser }, use) => {
      if (!(await hasWebGL(browser)))
        throw new Error(`${browser.browserType().name()} has no WebGL here, so no map can move`);
      await use();
    },
    { scope: "worker", auto: true },
  ],
});

/** Takes WebGL from the pages that open after this. */
export const withoutWebGL = (page: Page) =>
  page.addInitScript(() => {
    const ask = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      ...kind: unknown[]
    ) {
      return String(kind[0]).startsWith("webgl") ? null : Reflect.apply(ask, this, kind);
    } as typeof ask;
  });

/** Opens every folded part of the page at once, so that a check also sees what it hides. */
export async function unfold(page: Page) {
  await page.addStyleTag({ content: "*, ::before, ::after { transition: none !important }" });
  await page.evaluate(() => {
    for (const part of document.querySelectorAll<HTMLDetailsElement>("main details"))
      part.open = true;
  });
}
