import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import type { FactionDocument } from "../../pipeline/src/publish/document.ts";
import { fullUrl } from "../playwright.config.ts";

test.use({ baseURL: fullUrl });

const folder = join(import.meta.dirname, "full/documents/factions");
const factions = readdirSync(folder).map(
  (file) => JSON.parse(readFileSync(join(folder, file), "utf8")) as FactionDocument,
);

test("a link to the former part of a faction leads to its page", async ({ page }) => {
  for (const { address } of factions) {
    await page.goto(`/factions#${address}`);
    await expect(page).toHaveURL(`/factions/${address}`);
  }
});
