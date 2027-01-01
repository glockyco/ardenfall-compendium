// A player who can't finish a round has lost all five guesses.
import { expect } from "@playwright/test";
import { fullUrl } from "../playwright.config.ts";
import { guessPath } from "../src/lib/site.ts";
import { expectLive, mapTest } from "./support.ts";

mapTest(
  "a round from a friend goes on to both scores with the keyboard alone",
  async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    const round = "a1a.c3c.b2b.d4d.f6f";
    await page.goto(`${fullUrl}${guessPath}?round=${round}&points=310`);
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
    await expect(page.getByText("Your friend got 310 points")).toBeVisible();
    // The way back to the friend holds the same round with the own points.
    const own = (await page.getByRole("heading", { level: 1 }).innerText()).split(" ")[0]!;
    await press("Copy a link");
    await expect(page.getByText("Copied.")).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      `${fullUrl}${guessPath}?round=${round}&points=${own}`,
    );
    await press("Play again");
    await expect(page.getByText("Picture 1 of 5")).toBeVisible();
  },
);
