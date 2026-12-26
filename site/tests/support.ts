import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test, type Browser, type Page } from "@playwright/test";
import type { CharacterDocument } from "../../pipeline/src/publish/document.ts";
import { type GrownText, type Scale, shareOf, textAt } from "../../pipeline/src/rules/scaling.ts";

const { curves, stats } = JSON.parse(
  readFileSync(join(import.meta.dirname, "full/documents/character.json"), "utf8"),
) as CharacterDocument;
const startOf = (isAttribute: boolean) => stats.find((stat) => stat.isAttribute === isAttribute)!.start; // prettier-ignore
/** What a new character makes of a number. */
export const newcomer = (scale: Scale) =>
  shareOf(curves[scale.curve]!, scale, { attribute: startOf(true), skill: startOf(false) });
/** What a new character reads of an effect. */
export const forNewcomer = (effect: GrownText) => textAt(effect, newcomer);

/** For the few tests that also run in Firefox and WebKit before a deployment. */
export const everywhere = { tag: "@everywhere" };

async function hasWebGL(browser: Browser) {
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

/** The ways to get an item or a spell that stand open: those of the only version or of the chosen one. */
export const waysOn = (page: Page) =>
  page.locator("main .ways, main section:has(> #sources)").filter({ visible: true });

/** Opens every folded part of the page at once, so that a check also sees what it hides. */
export async function unfold(page: Page) {
  await page.addStyleTag({
    content: "*, ::before, ::after, ::details-content { transition: none !important }",
  });
  await page.evaluate(() => {
    for (const part of document.querySelectorAll<HTMLDetailsElement>("main details"))
      part.open = true;
    // The sliders of the reader's character.
    for (const button of document.querySelectorAll<HTMLElement>(
      'main .character [aria-expanded="false"]',
    ))
      button.click();
  });
}
