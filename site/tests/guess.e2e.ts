// A player who can't finish a round has lost all five guesses.
import { expect } from "@playwright/test";
import { fullUrl } from "../playwright.config.ts";
import { guessPath } from "../src/lib/site.ts";
import { expectLive, mapTest } from "./support.ts";

mapTest("a round goes on to its score with the keyboard alone", async ({ page }) => {
  await page.goto(fullUrl + guessPath);
  const press = (name: string | RegExp) => page.getByRole("button", { name }).press("Enter");
  await expectLive(page);
  await press("Play");
  for (const next of [
    "Next picture",
    "Next picture",
    "Next picture",
    "Next picture",
    "See your score",
  ]) {
    const map = page.getByRole("group", { name: /^Map\./ });
    await map.waitFor();
    // Enter marks the middle of the map, as soon as the map is there.
    await expect(async () => {
      await map.press("Enter");
      await expect(page.getByRole("button", { name: "Guess", exact: true })).toBeVisible({
        timeout: 500,
      });
    }).toPass();
    await press(/^Guess$/);
    await press(next);
  }
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/^[1-9]\d* of 500 points$/);
  await press("Play again");
  await expect(page.getByText("Picture 1 of 5")).toBeVisible();
});
