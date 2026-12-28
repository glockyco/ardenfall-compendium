// All pages share the edges of the frame in `Page.svelte`. A part that begins or ends anywhere else makes a page look
// thrown together, and nobody sees it in the code of one component.
import { expect, test } from "@playwright/test";
import { fullUrl } from "../playwright.config.ts";
import { aboutPath, demoRoute, rulesRoute } from "../src/lib/site.ts";
import { cavernPath, islandsPath } from "../src/lib/guide/islands.ts";
import { strayOf } from "./edges.ts";
import { unfold } from "./support.ts";

const pages = [
  rulesRoute,
  aboutPath,
  demoRoute,
  "/achievements",
  "/achievements/island-hopper",
  "/achievements/well-trained",
  // The Demo has written pages for its places and one for its only faction.
  "/places",
  "/places/bisawa",
  "/places/sinang-hollow",
  "/places/katsowa-coastal-cavern",
  "/places/underground-preservium",
  islandsPath,
  cavernPath,
  "/factions",
  ...[
    "/items",
    "/people",
    "/creatures",
    "/spells",
    "/places",
    "/factions",
    "/items/moorhen-sabre",
    "/items/kinds/weapons",
    "/items/draught-of-gloamlight",
    "/items/coot-rapier",
    "/people/merla-thistlewick",
    "/creatures/snorfblatt",
    "/spells/glimmerbolt",
    "/character",
    "/character/light-weapon",
    "/places/zorbleton",
    "/places/zorbleton-cellar",
    "/quests",
    "/quests/between-a-rock-and-a-hard-place",
  ].map((address) => fullUrl + address),
];

for (const address of pages)
  for (const width of [390, 1024, 1280, 1920])
    test(`${address} keeps to the edges of the frame at ${width} px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(address);
      await unfold(page);
      const { stray, sizes } = await strayOf(page);
      expect(stray).toEqual([]);
      expect(sizes.length, "sizes of a part's heading").toBeLessThan(2);
    });
