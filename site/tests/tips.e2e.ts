import { expect, test, type Locator, type Page } from "@playwright/test";
import { guidePath } from "../src/lib/site.ts";
import { everywhere } from "./support.ts";

const card = (page: Page) => page.getByRole("tooltip");
/** The links in the texts of a page that lead to a thing and stand open. */
const links = (page: Page) =>
  page.locator('main :is(p, dd) a:is([href^="/items/"], [href^="/people/"], [href^="/places/"]):not([href*="/kinds/"])').filter({ visible: true }); // prettier-ignore
/** Puts the mouse on a link and leaves it there until its card is open. A page doesn't listen from its first moment on. */
async function rest(link: Locator) {
  const page = link.page();
  await link.scrollIntoViewIfNeeded();
  await expect(async () => {
    await page.mouse.move(2, 300);
    await link.hover();
    await expect(card(page)).toBeVisible({ timeout: 2000 });
  }).toPass();
}
interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}
/** Browsers round where something lies, so two edges at the same place can differ a little. */
const isApart = (a: Rect, b: Rect) => a.x > b.x + b.width - 0.5 || a.x + a.width < b.x + 0.5 || a.y > b.y + b.height - 0.5 || a.y + a.height < b.y + 0.5; // prettier-ignore
const boxOf = async (part: Locator) => (await part.boundingBox())!;

test(
  "a card opens beside its link, stays under the mouse and goes with it",
  everywhere,
  async ({ page }) => {
    await page.goto(guidePath);
    const link = links(page).first();
    await rest(link);
    await expect(card(page)).toBeVisible();
    await expect(link).toHaveAttribute("aria-describedby", "tip");
    const { x, y, width, height } = await boxOf(card(page));
    // Both edges of the way between them count, so the mouse goes slowly.
    await page.mouse.move(x + width / 2, y + height / 2, { steps: 10 });
    await page.waitForTimeout(400);
    await expect(card(page)).toBeVisible();
    await page.mouse.move(2, 300);
    await expect(card(page)).toBeHidden();
    await expect(link).not.toHaveAttribute("aria-describedby");
  },
);

test("a mouse that only crosses a link opens nothing", async ({ page }) => {
  await page.clock.install();
  await page.goto(guidePath);
  const link = links(page).first();
  // The page listens once a card has opened, so a crossing that opens none means something.
  await rest(link);
  await page.mouse.move(2, 300);
  await expect(card(page)).toBeHidden();
  // The next card would come sooner right after another one.
  await page.waitForTimeout(400);
  const { x, y, width, height } = await boxOf(link);
  await page.evaluate(() => {
    const tip = document.querySelector("#tip")!;
    tip.addEventListener("beforetoggle", () => (document.body.dataset.opened = "yes"));
  });
  // The clock of the page stands still between the steps, so that a slow computer doesn't turn the crossing into a rest.
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1000);
  for (let at = x - 40; at < x + width + 40; at += 8) {
    await page.mouse.move(at, y + height / 2);
    await page.clock.runFor(16);
  }
  await page.clock.runFor(400);
  await expect(page.locator("body")).not.toHaveAttribute("data-opened");
});

test("Escape closes a card alone, and it stays closed until the mouse comes back", async ({
  page,
}) => {
  await page.goto(guidePath);
  const link = links(page).first();
  await rest(link);
  await expect(card(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(card(page)).toBeHidden();
  const { x, y, height } = await boxOf(link);
  await page.mouse.move(x + 8, y + height / 2, { steps: 3 });
  await page.waitForTimeout(400);
  await expect(card(page)).toBeHidden();
  await page.mouse.move(2, 300);
  await rest(link);
  await expect(card(page)).toBeVisible();
});

test("the keyboard opens a card and leaves it, also when the page scrolls to the link", async ({
  page,
}) => {
  await page.goto(guidePath);
  // The page listens once a card has opened. Before that, it would look for the focus only at its start.
  await rest(links(page).first());
  await page.mouse.move(2, 300);
  await expect(card(page)).toBeHidden();
  const link = links(page).last();
  await expect(link).not.toBeInViewport();
  await page.keyboard.press("Tab");
  await link.focus();
  await expect(card(page)).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(link).not.toHaveAttribute("aria-describedby");
});

test("a link to a version shows that version for the reader's character", async ({ page }) => {
  const read = async (path: string) => (await page.request.get(path)).json();
  const { entries } = await read("/search.json");
  // An item whose versions differ in the time that they last.
  let found: { url: string; name: string; seconds: string } | undefined;
  for (const [url] of entries as [string][]) {
    if (!url?.startsWith("/items/") || url.includes("/kinds/")) continue;
    const tips = Object.entries((await read(`/tips${url}.json`)) as Record<string, { name: string; about: { facts: { effects: { text: string; grows: unknown }[] } }[] }>); // prettier-ignore
    const [first, second] = tips.slice(1).map(([part, { name, about }]) => {
      const [effect] = about[0]!.facts.effects;
      const seconds = effect?.grows ? undefined : /(\d+) seconds/.exec(effect?.text ?? "")?.[1];
      return { url: `${url}#${part}`, name, seconds };
    });
    if (first?.seconds && second?.seconds && first.seconds !== second.seconds)
      found = { ...second, seconds: second.seconds };
    if (found) break;
  }
  await page.goto("/about");
  await page.evaluate(({ url, name }) => {
    const link = Object.assign(document.createElement("a"), { href: url, textContent: name });
    document.querySelector("main p")!.append(link);
  }, found!);
  await rest(page.locator(`main a[href="${found!.url}"]`));
  await expect(card(page)).toContainText(found!.name);
  await expect(card(page)).toContainText(`${found!.seconds} seconds`);
});

test("a card has the numbers of the page that it is about", async ({ page }) => {
  const { entries } = await (await page.request.get("/search.json")).json();
  const pages = (entries as [string | null][]).flatMap(([url]) => url ?? []);
  const isArmed = async (url: string) =>
    JSON.stringify(await (await page.request.get(`/tips${url}.json`)).json()).includes('"curve":"melee"'); // prettier-ignore
  let weapon = "";
  for (const url of pages.filter((each) => /^\/items\/[^/]+$/.test(each)))
    if (await isArmed(url)) {
      weapon = url;
      break;
    }
  for (const [url, label] of [
    [weapon, "Damage"],
    [pages.find((each) => each.startsWith("/creatures/"))!, "Health"],
  ] as const) {
    await page.goto(url);
    const own = page.locator("main dl > div").filter({ has: page.getByText(label, { exact: true }) }).locator("dd"); // prettier-ignore
    const number = /\d+/.exec(await own.first().innerText())![0];
    await page.goto("/about");
    await page.evaluate((href) => {
      const link = Object.assign(document.createElement("a"), { href, textContent: "Thing" });
      document.querySelector("main p")!.append(link);
    }, url);
    await rest(page.locator(`main a[href="${url}"]`));
    await expect(card(page).locator(`dt:text-is("${label}") + dd`)).toContainText(number);
  }
});

test("a card stays in the window and off its link at every edge", async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 700 });
  await page.goto("/about");
  const [person] = (await (await page.request.get("/search.json")).json()).entries.filter(([url]: [string | null]) => url?.startsWith("/people/")); // prettier-ignore
  for (const [left, top] of [
    [4, 70],
    [640, 70],
    [4, 670],
    [640, 670],
  ] as const) {
    await page.mouse.move(400, 350);
    // Else the card of the last edge would count, which leaves a moment later.
    await expect(card(page)).toBeHidden();
    await page.evaluate(
      ({ href, left, top }) => {
        document.querySelector("#edge")?.remove();
        const link = Object.assign(document.createElement("a"), { href, id: "edge", textContent: "Edge" }); // prettier-ignore
        link.style.cssText = `position: fixed; left: ${left}px; top: ${top}px; z-index: 9`;
        document.querySelector("main")!.append(link);
      },
      { href: person[0] as string, left, top },
    );
    await page.locator("#edge").hover();
    await expect(card(page)).toBeVisible();
    const [link, tip] = [await boxOf(page.locator("#edge")), await boxOf(card(page))];
    expect(tip.x).toBeGreaterThanOrEqual(0);
    expect(tip.y).toBeGreaterThanOrEqual(0);
    expect(tip.x + tip.width).toBeLessThanOrEqual(768);
    expect(tip.y + tip.height).toBeLessThanOrEqual(700);
    expect(isApart(tip, link)).toBe(true);
  }
});

test("a picture in a list has a card that leaves all of it in view", async ({ page }) => {
  await page.goto("/creatures");
  const picture = page.locator('main li:has(a[href^="/creatures/"])').first();
  await rest(picture);
  const name = await picture.getByRole("link").innerText();
  await expect(card(page)).toContainText(name);
  await expect(card(page)).toContainText("Health");
  const [tile, tip] = [await boxOf(picture), await boxOf(card(page))];
  expect(isApart(tile, tip)).toBe(true);
});

test("the card of a name in a table leaves the numbers of its row in view", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/items/kinds/weapons");
  const row = page.locator("main tbody tr:has(th a):has(td.number)").nth(2);
  await rest(row.locator("th a").first());
  expect(isApart(await boxOf(row), await boxOf(card(page)))).toBe(true);
});

test("the arrow keys show the card of a result, and typing takes it away", async ({ page }) => {
  await page.goto("/about");
  const { entries } = await (await page.request.get("/search.json")).json();
  const [, name] = (entries as [string | null, string][]).find(([url]) => url?.startsWith("/creatures/"))!; // prettier-ignore
  await page.keyboard.press("/");
  const field = page.getByRole("dialog", { name: "Search" }).getByRole("combobox");
  await field.fill(name.slice(0, -1));
  const results = page.getByRole("dialog", { name: "Search" }).getByRole("option");
  await expect(results.first()).toBeVisible();
  await page.waitForTimeout(400);
  await expect(card(page)).toBeHidden();
  // Down and back up again, because the first result is chosen from the start.
  if ((await results.count()) > 1) await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowUp");
  await expect(card(page)).toContainText(name);
  await expect(field).toBeFocused();
  expect(isApart(await boxOf(field), await boxOf(card(page)))).toBe(true);
  await page.keyboard.type(name.slice(-1));
  await expect(card(page)).toBeHidden();
  await expect(field).toHaveValue(name);
});
