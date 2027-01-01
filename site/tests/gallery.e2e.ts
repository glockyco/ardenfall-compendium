import { expect, test } from "@playwright/test";
import { fullUrl } from "../playwright.config.ts";
import { galleryPath } from "../src/lib/site.ts";

test("a reader goes through the pictures of a choice and comes back to it", async ({ page }) => {
  await page.goto(`${fullUrl}${galleryPath}?show=people`);
  const title = page.getByRole("heading", { level: 1 });
  const choice = page.locator("[aria-current=true]", { hasText: "People" });
  await expect(choice).toBeVisible();
  await page.getByRole("link", { name: "Merla at the gate" }).click();
  await expect(title).toHaveText("Merla at the gate");
  await expect(page.getByText("1 of 2 in People")).toBeVisible();
  // There are only two people among the pictures, so the third one is the first again.
  await page.keyboard.press("ArrowRight");
  await expect(title).toHaveText("Old Wimble alone");
  await page.getByRole("link", { name: "Next picture" }).click();
  await expect(title).toHaveText("Merla at the gate");
  await page.goBack();
  await expect(title).toHaveText("Pictures");
  await expect(choice).toBeVisible();
  // The map keeps the choice, and the list comes back with it.
  await page.getByRole("button", { name: "Map", exact: true }).click();
  await expect(page).toHaveURL(/show=people&view=map$/);
  await page.reload();
  await expect(choice).toBeVisible();
  await expect(page.getByRole("button", { name: "Map", exact: true })).toHaveAttribute("aria-pressed", "true"); // prettier-ignore
  await expect(page.getByRole("link", { name: "Zorbleton in the fog" })).toHaveCount(0);
});

test("a wallpaper comes in all of its pixels, and upright only where it has enough", async ({
  page,
  request,
}) => {
  const sizeOf = async (name: string) => {
    const href = await page.getByRole("link", { name }).getAttribute("href");
    const file = await request.get(fullUrl + href!);
    expect(file.headers()["content-type"]).toBe("image/jpeg");
    return page.evaluate(async (src) => {
      const image = new Image();
      image.src = src;
      await image.decode();
      return [image.naturalWidth, image.naturalHeight];
    }, fullUrl + href!);
  };
  await page.goto(`${fullUrl}${galleryPath}/snorfblatt-in-the-reeds`);
  expect(await sizeOf("Save desktop wallpaper")).toEqual([2880, 1620]);
  expect(await sizeOf("Save phone wallpaper")).toEqual([748, 1620]);
  await page.goto(`${fullUrl}${galleryPath}/old-wimble-alone`);
  await expect(page.getByRole("link", { name: "Save desktop wallpaper" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Save phone wallpaper" })).toHaveCount(0);
});
