// What the files of both finished sites have to hold, whatever browser opens them. `bun run build` makes the public
// site and `bun run build:test` the full one from the invented documents in tests/full.
import { existsSync } from "node:fs";
import { cp, mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "bun:test";
import sharp from "sharp";
import type {
  AchievementsDocument,
  CharacterDocument,
  ClosedPlaceDocument,
  CreationDocument,
  CreatureDocument,
  ItemDocument,
  LoreDocument,
  PersonDocument,
  PlaceDocument,
  QuestDocument,
} from "../../pipeline/src/publish/document.ts";
import { isFloating, spotName } from "../../pipeline/src/publish/at-place.ts";
import { ACCEPTED_BUILD } from "../../pipeline/src/snapshot/identity.ts";
import { sellingPrice } from "../../pipeline/src/rules/prices.ts";
import { shareOf } from "../../pipeline/src/rules/scaling.ts";
import { fullBuild, releasedBuild } from "../playwright.config.ts";
import { compare } from "../scripts/compare.ts";
import { leaks } from "../scripts/leaks.ts";
import type { MarkRow } from "../src/lib/full/marks.ts";
import { searcher, type SearchIndex, wordsOf } from "../src/lib/full/search.ts";
import { contrast, ground, meanOf } from "../src/lib/full/contrast.ts";
import { guards } from "../src/lib/guide/mechanics.ts";
import { origin, rulesRoute } from "../src/lib/site.ts";
import { documentsIn, pagesOf, saidIn } from "./pages.ts";
import { islandsPath } from "../src/lib/guide/islands.ts";
import { islandFlight } from "../src/lib/guide/items.ts";

const site = join(import.meta.dirname, "..");
const documents = join(site, "tests/full/documents");
const demo = join(site, "demo");
const publicSite = join(site, "build");
const fullSite = join(site, fullBuild);

/** Calls `use` with a folder that is gone afterwards. */
async function withFolder(use: (folder: string) => Promise<void>) {
  const folder = await mkdtemp(join(tmpdir(), "compendium-"));
  try {
    await use(folder);
  } finally {
    await rm(folder, { recursive: true });
  }
}

test("the public site shows nothing of other documents, and the check would notice", () =>
  withFolder(async (copy) => {
    const [beta, build] = [join(copy, "documents"), join(copy, "build")];
    await cp(documents, beta, { recursive: true });
    await rm(join(beta, "quests"), { recursive: true, force: true });
    const check = (site: string, words: string[] = []) => leaks(site, beta, demo, words);
    const release = JSON.parse(await readFile(join(beta, "release.json"), "utf8"));
    await expect(check(publicSite)).rejects.toThrow("comes from another build");
    await writeFile(join(beta, "release.json"), JSON.stringify({ ...release, build: ACCEPTED_BUILD })); // prettier-ignore
    await expect(check(publicSite)).rejects.toThrow("has no quests");
    // A faction and a quest that no other document names.
    await mkdir(join(beta, "quests"));
    await writeFile(join(beta, "factions/wibble-guild.json"), '{ "name": "Wibble Guild" }');
    await writeFile(join(beta, "quests/a-goose-too-far.json"), '{ "name": "A Goose Too Far" }');
    // Our own words for a spot are no trace, but the place in them is one.
    const [file] = await readdir(join(demo, "places"));
    const { name: known } = JSON.parse(await readFile(join(demo, "places", file!), "utf8"));
    await writeFile(
      join(beta, "places/spots.json"),
      JSON.stringify([`South of ${known}`, "South of Flumpton"].map((name) => ({ name }))),
    );
    expect(await check(publicSite)).toEqual([]);
    // A word of our own text is no excuse for a name, unless somebody has allowed it.
    await writeFile(join(beta, "quests/walkthrough.json"), '{ "name": "Walkthrough" }');
    expect((await check(publicSite)).join("\n")).toContain("names Walkthrough");
    expect(await check(publicSite, ["Walkthrough"])).toEqual([]);
    expect(await check(publicSite, ["Walkthrough", "Flumpton"])).toEqual(["leaks.ts allows Flumpton, which nothing uses"]); // prettier-ignore

    await cp(fullSite, build, { recursive: true });
    const told =
      '<a href="/quests/a-goose-too-far">A Goose Too Far</a> helps the Wibble Guild South of Flumpton.';
    await writeFile(join(build, "told.html"), told);
    await mkdir(join(build, "previews/items"), { recursive: true });
    await writeFile(join(build, "previews/items/gloamgate-key.jpg"), "");
    const found = (await check(build)).join("\n");
    for (const trace of [
      "is about something that only the beta has",
      "/previews/items/gloamgate-key.jpg is about",
      "is a picture",
      "names Gloamgate Key",
      "leads to /items/gloamgate-key",
      "names Wibble Guild",
      "names South of Flumpton",
      "names A Goose Too Far",
      "leads to /quests/a-goose-too-far",
    ])
      expect(found).toContain(trace);
  }));

// Each build runs the comparison. This plants one fault for each thing that it looks for.
test("the comparison finds what a reader would stumble over, and nothing in a good build", () =>
  withFolder(async (build) => {
    expect(await compare(fullSite, documents)).toEqual([]);
    await cp(fullSite, build, { recursive: true });
    const change = async (path: string, by: (text: string) => string) => {
      const before = await readFile(join(build, path), "utf8");
      const after = by(before);
      expect(after, path).not.toBe(before);
      await writeFile(join(build, path), after);
    };
    const inMain = (html: string) => (page: string) => page.replace("</main>", `${html}</main>`);
    // A document whose page is gone, which the search and the map still name.
    await rm(join(build, "places/quaggy-end.html"));
    // Addresses that only scripts read.
    const [picture] = (await readdir(join(build, "pictures"))).filter((file) => /-[0-9a-f]{8}\.webp$/.test(file)); // prettier-ignore
    await rm(join(build, "pictures", picture!));
    await change("search.json", (text) => {
      const index = JSON.parse(text) as SearchIndex;
      return JSON.stringify({ ...index, entries: [...index.entries, ["/about", "Lost part", 0, -1, "", [["Lost", "no-such-part", ""]]]] }); // prettier-ignore
    });
    await change("about.html", inMain('<a href="/map?item=no-such-item">1</a><a href="/map?find=people/nobody">2</a><a href="/map?inside=nowhere">3</a>')); // prettier-ignore
    // An id that stands twice, and a page that doesn't name the quest which leads there.
    await change("people.html", inMain('<p id="twin"></p><p id="twin"></p>'));
    await change("people/old-wimble.html", (page) => page.replaceAll('"/quests/the-missing-teapot"', '"/quests"')); // prettier-ignore
    // A thing whose card is gone, and a link to a page of a kind that nobody has thought of.
    const [card] = await readdir(join(build, "tips/creatures"));
    await writeFile(join(build, "tips/creatures", card!), "{}");
    const creature = `/creatures/${card!.replace(".json", "")}`;
    await change("spells.html", inMain(`<a href="${creature}">1</a><a href="/tips/factions.json">2</a>`)); // prettier-ignore
    // The same people as pictures on one page of a kind and as a list on another.
    const cast = (row: string) => inMain(`<section class="h2"><h2>Crew</h2><ul>${row}</ul></section>`); // prettier-ignore
    const link = '<a href="/people/old-wimble">Old Wimble</a>';
    await change("places/zorbleton.html", cast(`<li class="card">${link}</li>`));
    await change("places/snorf-burrow.html", cast(`<li><div class="head">${link}</div></li>`));
    const found = (await compare(build, documents)).join("\n");
    for (const fault of [
      `spells.html has no card for its link to ${creature}`,
      "spells.html has no card for its link to /tips/factions.json",
      "places/quaggy-end.html wasn't built",
      "search.json leads to /places/quaggy-end",
      "map.html leads to /places/quaggy-end",
      `search.json leads to /pictures/${picture}`,
      "search.json leads to /about#no-such-part",
      "about.html leads to /map?item=no-such-item",
      "about.html leads to /map?find=people/nobody",
      "about.html leads to /map?inside=nowhere",
      "people.html has an id twice: twin",
      'places: the people of "Crew" are',
      "people/old-wimble.html doesn't name the quest /quests/the-missing-teapot, which leads there",
    ])
      expect(found).toContain(fault);
  }));

test("every page of the full site keeps search engines away", async () => {
  const pages = await pagesOf(fullSite);
  expect(pages.size).toBeGreaterThan(20);
  const open = [...pages].filter(([, text]) => !text.includes('<meta name="robots" content="noindex"')); // prettier-ignore
  expect(open.map(([address]) => address)).toEqual([]);
  // The data files can't carry a tag, so a header says it for them.
  expect(await readFile(join(fullSite, "_headers"), "utf8")).toMatch(
    /^\/\*\n(?: {2}.*\n)* {2}X-Robots-Tag: noindex$/m,
  );
});

test("the full game can go public: search engines find it, and it doesn't call itself the Demo", async () => {
  const released = join(site, releasedBuild);
  const pages = await pagesOf(released);
  const sitemap = await readFile(join(released, "sitemap.xml"), "utf8");
  for (const file of await readdir(join(documents, "quests")))
    expect(sitemap).toContain(`<loc>${origin}/quests/${file.replace(".json", "")}</loc>`);
  const hidden = [...pages].filter(([, text]) => text.includes('<meta name="robots"'));
  expect(hidden.map(([address]) => address)).toEqual(["/404"]);
  expect(await readFile(join(released, "_headers"), "utf8")).not.toContain("noindex");
  const ofDemo = [...pages].filter(
    ([, text]) =>
      /<title>[^<]*Demo|<meta name="description" content="[^"]*Demo/.test(text) ||
      /show the Ardenfall\s+Demo/.test(text),
  );
  expect(ofDemo.map(([address]) => address)).toEqual([]);
});

test("the sitemap lists every page that search engines may show, each in words of its own", async () => {
  const sitemap = await readFile(join(publicSite, "sitemap.xml"), "utf8");
  const listed = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(([, url]) => url!);
  const shown = [...(await pagesOf(publicSite))].filter(
    ([, text]) => !text.includes('<meta name="robots"'),
  );
  expect(shown.length).toBeGreaterThan(20);
  expect(listed.toSorted()).toEqual(shown.map(([address]) => origin + address).toSorted());
  expect(await readFile(join(publicSite, "robots.txt"), "utf8")).toContain(`${origin}/sitemap.xml`);
  const seen = new Map<string, string>();
  const own: [address: string, preview: string][] = [];
  for (const [address, text] of shown) {
    for (const words of [
      /<title>([^<]*)<\/title>/.exec(text)?.[1],
      /<meta name="description" content="([^"]*)"/.exec(text)?.[1],
    ]) {
      expect(words, address).toMatch(/Demo|Ardenfall Compendium/);
      expect(seen.get(words!), `${address} repeats "${words}"`).toBeUndefined();
      seen.set(words!, address);
    }
    expect(text, address).toContain(`<link rel="canonical" href="${origin}${address}"`);
    // The picture that a chat shows for a link. Not all of them can read AVIF or WebP.
    const preview = new URL(/<meta property="og:image" content="([^"]*)"/.exec(text)![1]!).pathname;
    const { format, width, height } = await sharp(join(publicSite, preview)).metadata();
    expect({ format, width, height }, address).toEqual({
      format: "jpeg",
      width: 1200,
      height: 630,
    });
    // A page with a picture of its own shows it there, too.
    if (text.includes(`"/photos${address}/`)) own.push([address, preview]);
  }
  expect(own.length).toBeGreaterThan(20);
  for (const [address, preview] of own) expect(preview).toBe(`/previews${address}.jpg`);
});

test.each([
  ["public", publicSite],
  ["full", fullSite],
])("every drawing of an item on the %s site stands out from the page", async (_, build) => {
  const folder = join(build, "pictures");
  const files = (await readdir(folder)).filter((file) => /-[0-9a-f]{8}\.webp$/.test(file));
  expect(files.length).toBeGreaterThan(1);
  for (const file of files) {
    const pixels = await sharp(join(folder, file)).ensureAlpha().raw().toBuffer();
    // A picture that was packed again is off by a hair.
    expect(contrast(meanOf(pixels), ground), file).toBeGreaterThan(2.9);
  }
});

test("every page of a kind stands in the list of its kind", async () => {
  for (const site of [publicSite, fullSite]) {
    const pages = await pagesOf(site);
    const lists = [...pages].filter(([path]) => path.startsWith("/items/kinds/"));
    const goods = lists.map(([, html]) => html).join("");
    const missing = [...pages.keys()].filter((path) => {
      const [, kind, address, more] = path.split("/");
      if (!address || more || address === "kinds" || !pages.has(`/${kind}`)) return false;
      const list = kind === "items" ? goods : pages.get(`/${kind}`)!;
      // The list has what nobody can get only after a press, and so the script holds it.
      if (pages.get(path)!.includes("You can't get this ")) return false;
      return !new RegExp(`href="${path}[#"]`).test(list);
    });
    expect(missing).toEqual([]);
  }
});

test("the page of each guard says that they take bounties, and leads to the rules", async () => {
  const pages = [...(await pagesOf(publicSite)).values()];
  for (const name of guards)
    expect(pages.find((html) => new RegExp(`<h1[^>]*>(?:<[^>]*>|\\s)*${name}<`).test(html)), name).toContain(`href="${rulesRoute}#bounty"`); // prettier-ignore
});

test("the page of each interior with a map shows that map", async () => {
  for (const [folder, site] of [
    [demo, publicSite],
    [documents, fullSite],
  ] as const) {
    const pages = await pagesOf(site);
    const interiors = (await readdir(join(folder, "interiors"))).map((file) =>
      file.replace(/\.json$/, ""),
    );
    expect(interiors.length).toBeGreaterThan(1);
    for (const address of interiors)
      expect(pages.get(`/places/${address}`), address).toContain(`href="/map?inside=${address}`);
  }
});

test("what lives on a floating island stands apart from the ground below it", async () => {
  const pages = await pagesOf(publicSite);
  const folder = join(demo, "places");
  const islands = pages.get(islandsPath) ?? "";
  let count = 0;
  for (const file of await readdir(folder)) {
    const place = JSON.parse(await readFile(join(folder, file), "utf8")) as PlaceDocument;
    const isAloft = ({ where }: PlaceDocument["creatures"][number]) => isFloating(where ?? "");
    const before = pages.get(`/places/${place.address}`) ?? "";
    for (const [name, rows] of Map.groupBy(place.creatures, (row) => row.name)) {
      const page = rows[0]?.page;
      if (!page || !rows.every(isAloft)) continue;
      const href = `href="/creatures/${page.address}"`;
      expect(before.includes(href), name).toBe(false);
      expect(islands.includes(href), name).toBe(true);
      count++;
    }
  }
  expect(count).toBeGreaterThan(0);
});

test("a creature that the game calls by another name is found by it", async () => {
  const folder = join(documents, "creatures");
  const pages = await pagesOf(fullSite);
  let count = 0;
  for (const file of await readdir(folder)) {
    const { address, name, forms } = JSON.parse(await readFile(join(folder, file), "utf8")) as CreatureDocument; // prettier-ignore
    for (const { name: called } of forms) {
      if (called === name) continue;
      expect(saidIn(pages.get(`/creatures/${address}`) ?? "")).toContain(`|${called}|`);
      count++;
    }
  }
  expect(count).toBeGreaterThan(0);
});

test("what lies on a floating island leads to the part of the page about that island", async () => {
  const pages = await pagesOf(publicSite);
  const islands = pages.get(islandsPath) ?? "";
  const parts = new Set<string>();
  for (const [path, text] of pages) {
    if (path === islandsPath) continue;
    for (const [, part, name] of text.matchAll(
      /<a[^>]* href="\/places\/floating-islands#([^"]*)"[^>]*>([^<]*)</g,
    )) {
      // prettier-ignore
      parts.add(part!);
      if (/^floating island /i.test(name!)) expect(name!.split(" ")[2], path).toBe(part!);
    }
    // The village below has nothing of them.
    expect(text, path).not.toMatch(/<a[^>]* href="\/places\/[^"#]*"[^>]*>\s*floating island /i);
  }
  expect(parts.size).toBeGreaterThan(1);
  for (const part of parts) expect(islands).toContain(`id="${part}"`);
});

test("a list whose rows ask a player to fly says once how", async () => {
  // A link in a sentence would take the spaces around it.
  const lettersOf = (text: string) => saidIn(text).replace(/[|\s]/g, "");
  let told = 0;
  for (const [path, html] of await pagesOf(publicSite)) {
    if (!/^\/(?:items|spells)\/./.test(path)) continue;
    if (!html.includes(`href="${islandsPath}#up"`)) continue;
    told++;
    // Each version has a list of its own, and a reader sees that of one.
    const lists = Math.max(1, [...html.matchAll(/class="ways[ "]/g)].length);
    const flights = lettersOf(html).split(lettersOf(islandFlight)).length - 1;
    expect(flights, path).toBeGreaterThan(0);
    expect(flights, path).toBeLessThanOrEqual(lists);
  }
  expect(told).toBeGreaterThan(1);
});

test("the search names no achievement that gives an ending away", async () => {
  const { all } = JSON.parse(await readFile(join(documents, "achievements.json"), "utf8")) as AchievementsDocument; // prettier-ignore
  const { entries } = JSON.parse(await readFile(join(fullSite, "search.json"), "utf8")) as SearchIndex; // prettier-ignore
  const others = entries.flatMap((entry) => entry[5]);
  for (const { name } of all.filter(({ isSecret }) => isSecret)) {
    expect(entries.filter((entry) => entry[1] === name)).toEqual([]);
    expect(others.filter(([other]) => other === name).map((other) => other[5])).toEqual([
      "outcome",
    ]);
  }
});

test("someone who looks for a place that nobody gets to learns that", async () => {
  const closed = JSON.parse(await readFile(join(documents, "closed.json"), "utf8")) as ClosedPlaceDocument[]; // prettier-ignore
  const { entries } = JSON.parse(await readFile(join(fullSite, "search.json"), "utf8")) as SearchIndex; // prettier-ignore
  const pages = await pagesOf(fullSite);
  expect(closed.length).toBeGreaterThan(0);
  for (const { name, opening, beside } of closed) {
    const [address, , , , line] = entries.find((entry) => entry[1] === name)!;
    expect(line).toContain("can't get there");
    const [path, part] = address!.split("#");
    const [, after] = pages.get(path!)!.split(`id="${part}"`);
    expect(saidIn(after!)).toContain(name);
    if (beside !== null) expect(saidIn(pages.get(`/places/${beside}`)!)).toContain(opening!);
  }
});

test("each answer about the lore leads to the words on the page of the person, and they lead back", async () => {
  const { questions } = JSON.parse(await readFile(join(documents, "lore.json"), "utf8")) as LoreDocument; // prettier-ignore
  const pages = await pagesOf(fullSite);
  let answers = 0;
  for (const { address, exchanges, pages: about } of questions) {
    const own = `/lore/${address}`;
    const html = pages.get(own)!;
    for (const { person, quote, answer } of exchanges.flat()) {
      if (person === null || answer === null) continue;
      const [, part] = new RegExp(`href="/people/${person.address}#([^"]+)"`).exec(html)!;
      const [, after] = pages.get(`/people/${person.address}`)!.split(`id="${part}"`);
      const [row] = after!.split('id="ask-');
      expect(saidIn(row!)).toContain(quote);
      expect(row).toContain(`href="${own}"`);
      answers++;
    }
    for (const page of about)
      expect(pages.get(page.split("#")[0]!), page).toContain(`href="${own}"`);
  }
  expect(answers).toBeGreaterThan(0);
});

test("what a quest reveals about the lore stays out of the search and the cards", async () => {
  const { questions } = JSON.parse(await readFile(join(documents, "lore.json"), "utf8")) as LoreDocument; // prettier-ignore
  const search = await readFile(join(fullSite, "search.json"), "utf8");
  const hidden = questions.flatMap(({ address, spoilers }) => spoilers.flatMap(({ exchanges }) => exchanges.flat().map(({ quote }) => ({ address, text: quote })))); // prettier-ignore
  expect(hidden.length).toBeGreaterThan(0);
  for (const { address, text } of hidden) {
    const card = await readFile(join(fullSite, "tips/lore", `${address}.json`), "utf8");
    expect(card).toContain("What ");
    // The first word stands nowhere else.
    for (const file of [card, search]) expect(file.toLowerCase()).not.toContain(wordsOf(text)[0]!);
  }
});

test("a place that has a picture shows it wherever a list or the search leads there", async () => {
  const pages = await pagesOf(publicSite);
  const has = (href: string) => existsSync(join(publicSite, `photos${href}`));
  const index = JSON.parse(await readFile(join(publicSite, "search.json"), "utf8")) as SearchIndex;
  const found = index.entries.filter(([url]) => url?.startsWith("/places/") && has(url));
  expect(found.length).toBeGreaterThan(0);
  for (const [url, , , icon] of found) expect(icon, url!).toBeGreaterThanOrEqual(0);

  const [seen, bare]: [Set<string>, string[]] = [new Set(), []];
  for (const [path, text] of pages) {
    let list = "";
    let href = "";
    let isShown = false;
    await new HTMLRewriter()
      .on("section[aria-labelledby]", {
        element: (part) => void (list = part.getAttribute("aria-labelledby")!),
      })
      .on("section li", { element: () => void ([href, isShown] = ["", false]) })
      .on("section li img", { element: () => void (isShown = true) })
      .on("section li a", {
        element(link) {
          href = link.getAttribute("href") ?? "";
          if (!/^(?:near|ways)$/.test(list) || !/^\/places\//.test(href) || !has(href)) return; // prettier-ignore
          seen.add(list);
          if (!isShown) bare.push(`${path} ${list} ${href}`);
        },
      })
      .transform(new Response(text))
      .text();
  }
  expect(bare).toEqual([]);
  expect([...seen].sort()).toEqual(["near"]);
});

test("the search shows everyone who has a picture as the lists do", async () => {
  const index = JSON.parse(await readFile(join(publicSite, "search.json"), "utf8")) as SearchIndex;
  for (const [folder, kind, figure] of [
    ["people", "Person", "person"],
    ["creatures", "Creature", "creature"],
  ] as const) {
    let count = 0;
    for (const file of await readdir(join(demo, folder))) {
      const { address, name } = JSON.parse(await readFile(join(demo, folder, file), "utf8")) as { address: string; name: string }; // prettier-ignore
      const own = join(publicSite, "photos", folder, address);
      const hasCutout = existsSync(own) && (await readdir(own)).some((each) => each.startsWith("cutout-")); // prettier-ignore
      if (!hasCutout) continue;
      const entry = index.entries.find(([, other, at]) => other === name && index.kinds[at] === kind); // prettier-ignore
      const icon = index.icons[entry?.[3] ?? -1];
      expect(typeof icon === "object" && icon.figure, name).toBe(figure);
      count++;
    }
    expect(count).toBeGreaterThan(0);
  }
});

test("a quest shows who starts it, or its place, and every potion its own symbol", async () => {
  const index = JSON.parse(await readFile(join(publicSite, "search.json"), "utf8")) as SearchIndex;
  const iconsOf = (kind: string) =>
    index.entries.filter(([, , at]) => index.kinds[at] === kind).map(([, , , icon]) => index.icons[icon]); // prettier-ignore
  const quests = iconsOf("Quest");
  expect(quests.length).toBeGreaterThan(0);
  for (const icon of quests) expect(typeof icon === "object" && Boolean(icon.figure ?? icon.isScene)).toBe(true); // prettier-ignore
  const potions = iconsOf("Potion");
  expect(potions.length).toBeGreaterThan(0);
  for (const icon of potions) expect(typeof icon).toBe("string");
});

test("a bow does the damage of a shot, with its arrow, wherever a page shows it", async () => {
  const read = async (path: string) => JSON.parse(await readFile(join(demo, path), "utf8")) as unknown; // prettier-ignore
  const character = (await read("character.json")) as CharacterDocument;
  const files = await readdir(join(demo, "items"));
  const all = (await Promise.all(files.map((file) => read(`items/${file}`)))) as ItemDocument[];
  const facts = all.flatMap(({ name, address, versions: [first] }) => ({ name, address, ...first!.facts })); // prettier-ignore
  const onBow = facts.filter(({ scale }) => scale?.curve === "bow");
  const arrows = onBow.filter(({ addsToBow }) => addsToBow);
  const bows = onBow.filter(({ addsToBow }) => !addsToBow);
  expect([arrows.length, bows.length > 0]).toEqual([1, true]);
  const pages = await pagesOf(publicSite);
  const startOf = (id: string | null) => character.stats.find((stat) => stat.id === id)!.start;
  for (const { name, address, damage, scale } of bows) {
    const { times, plus } = shareOf(character.curves.bow!, scale!, { attribute: startOf(scale!.attribute), skill: startOf(scale!.skill) }); // prettier-ignore
    const shot = (damage! + arrows[0]!.damage!) * times + plus;
    const wrong: string[] = [];
    let told = 0;
    for (const [path, html] of pages) {
      if (!html.includes(`href="/items/${address}"`) && path !== `/items/${address}`) continue;
      const text = saidIn(html);
      const after = text.split(`|${name}|`).slice(1);
      // A row of a list, a row that shows only the number, the page itself and the first bar of a drawing.
      const numbers = after.flatMap((rest) => /^(?:[^|]*\|){0,2}Damage\|([\d.]+)|^([\d.]+)\|damage|^with a\|[^|]*\|Shot at the body\|([\d.]+)/.exec(rest)?.slice(1).filter(Boolean) ?? []); // prettier-ignore
      if (numbers.length > 0) told++;
      for (const number of numbers) if (Math.abs(Number(number) - shot) > 0.5) wrong.push(`${path}: ${number}`); // prettier-ignore
    }
    expect(wrong, `${name}, ${shot}`).toEqual([]);
    expect(told, name).toBeGreaterThan(3);
    const own = saidIn(pages.get(`/items/${address}`)!);
    expect(own.split(`with a|${arrows[0]!.name}|`)).toHaveLength(2);
    expect(pages.get(`/items/${address}`)).toContain(`href="/items/${arrows[0]!.address}"`);
  }
});

/** Everything in a finished page but what waits for a press. */
const inSight = (html: string): string =>
  new HTMLRewriter()
    .on(".secret, .branch, .splits, .join, .only", { element: (part) => void part.remove() })
    .transform(html);

test("no page, card or result of the search tells how a quest ends before a reader asks", async () => {
  const quests = documentsIn<QuestDocument>(join(documents, "quests"));
  const endings = quests.flatMap(({ guide }) => guide?.endings.map(({ name }) => name) ?? []);
  const { traits } = JSON.parse(await readFile(join(documents, "creation.json"), "utf8")) as CreationDocument; // prettier-ignore
  const replies = traits.flatMap(({ rewards }) => rewards.flatMap(({ quest, reply }) => (quest && reply) || [])); // prettier-ignore
  const conditions = documentsIn<CreatureDocument>(join(documents, "creatures")).flatMap(({ places }) => places.flatMap((place) => place.conditions)); // prettier-ignore
  const choices = conditions.flatMap((one) => ("moment" in one && one.moment?.secret) || []);
  /** The names of the endings, and in quotes what a player says for one of them. */
  const untold = [...endings, ...[...replies, ...choices].flatMap((text) => /"[^"]+"/.exec(text) ?? [])]; // prettier-ignore
  for (const all of [endings, replies, choices]) expect(all.length).toBeGreaterThan(0);
  const tells = (text: string) => untold.filter((words) => text.includes(words));

  const pages = await pagesOf(fullSite);
  const whole = [...pages.values()].map(saidIn).join();
  // What is hidden still has to be there for whoever asks.
  expect(tells(whole)).toEqual(untold);
  for (const [address, html] of pages) expect(tells(saidIn(inSight(html))), address).toEqual([]);
  for (const file of await readdir(join(fullSite, "tips"), { recursive: true }))
    if (file.endsWith(".json"))
      expect(tells(await readFile(join(fullSite, "tips", file), "utf8")), file).toEqual([]);

  const find = searcher(JSON.parse(await readFile(join(fullSite, "search.json"), "utf8")) as SearchIndex); // prettier-ignore
  const words = new Set([...quests.flatMap(({ name }) => wordsOf(name)), ...untold.flatMap(wordsOf)]); // prettier-ignore
  for (const word of words)
    expect(tells(find(word, 99).map(({ name }) => name).join()), word).toEqual([]); // prettier-ignore
});

test("the page of every weapon names its kind and says as the rules do how fast it attacks", async () => {
  const pages = await pagesOf(publicSite);
  const files = await readdir(join(demo, "items"));
  const all = (await Promise.all(files.map(async (file) => JSON.parse(await readFile(join(demo, "items", file), "utf8"))))) as ItemDocument[]; // prettier-ignore
  const weapons = all.filter(({ versions: [first] }) => first!.facts.damage !== null && !first!.facts.addsToBow); // prettier-ignore
  const rules = pages.get("/game-mechanics")!;
  let fast = 0;
  for (const { name, address, versions } of weapons) {
    const page = pages.get(`/items/${address}`)!;
    const [, part, kind] = /href="\/game-mechanics#([\w-]+)"[^>]*>(?:<!--.*?-->)*([^<]+)<\/a>(?:<!--.*?-->)*: /.exec(page) ?? []; // prettier-ignore
    expect(part, name).toBeDefined();
    expect(rules, name).toContain(`id="${part}"`);
    const speed = /\|Attacks per second\|([\d.]+)\|/.exec(saidIn(page))?.[1];
    // Only a weapon that a player can swing has a heavy attack, and a number for its speed.
    expect(speed !== undefined, name).toBe(versions[0]!.facts.heavyAttackDamage !== null);
    if (speed === undefined) continue;
    fast++;
    expect(saidIn(rules).split(`|${kind}|`).slice(1).some((rest) => /^(?:[^|\d]*\|)*([\d.]+)\|/.exec(rest)?.[1] === speed), name).toBe(true); // prettier-ignore
  }
  expect(fast).toBeGreaterThan(0);
});

test("the page of the character says the XP of every reply that a trait opens", async () => {
  const { traits } = JSON.parse(await readFile(join(demo, "creation.json"), "utf8")) as CreationDocument; // prettier-ignore
  const said = saidIn((await pagesOf(publicSite)).get("/character")!);
  const given = traits.flatMap(({ name, rewards }) => rewards.map(({ experience }) => ({ name, experience }))); // prettier-ignore
  expect(new Set(given.map(({ experience }) => experience)).size).toBeGreaterThan(1);
  for (const { name, experience } of given) {
    if (experience === null || !said.includes(`|${name}|`)) continue;
    expect(said, name).toContain(`|+${experience}|XP|`);
  }
});

test("a number that a missing skill halves has the whole one beside it, whatever the version", async () => {
  const halved = [...(await pagesOf(publicSite))].flatMap(([address, html]) => {
    const [top] = saidIn(html).split("|Your character:");
    const label = /\|Below that, it (?:does|gives) half its (damage|armor)\.\|/.exec(top!)?.[1];
    return label ? [{ address, top: top!, label }] : [];
  });
  expect(new Set(halved.map(({ label }) => label)).size).toBe(2);
  const isTold = ({ top, label }: (typeof halved)[number]) =>
    (label === "damage" ? /\|Damage\|[\d.]+\|[\d.]+ with skill \d/ : /\|Physical armor\|[\d.]+\|[\d.]+ with skill \d/).test(top); // prettier-ignore
  expect(halved.filter((page) => !isTold(page)).map(({ address }) => address)).toEqual([]);
});

test("the page of a village has the chances for a thief of the pages of its people", async () => {
  const pages = await pagesOf(publicSite);
  const pockets = (path: string) => {
    // The links to the parts say their names too.
    const [, list = ""] = saidIn(pages.get(path)!.replace(/<nav[\s\S]*?<\/nav>/g, ""))
      .replaceAll("|Only here|", "|")
      .split("|Pickpocketing|")
      .slice(-2);
    return new Map([...list.matchAll(/(?<=\|)([^|]+)\|((?:under )?\d+%)\|/g)].map(([, name, chance]) => [name!, chance!])); // prettier-ignore
  };
  const people = [...pages.keys()].filter((path) => path.startsWith("/people/"));
  const chances = new Map(people.map((path) => [path, pockets(path)]));
  let told = 0;
  for (const [path, html] of pages) {
    if (!/^\/places\//.test(path) || !saidIn(html).includes("|Pickpocketing|")) continue;
    const [, section = ""] = html.split(/>\s*Pickpocketing\s*</);
    const rows = [
      ...section.split(/>\s*Clothes and weapons\s*</)[0]!.matchAll(/<li[\s>].*?<\/li>/gs),
    ];
    expect(rows.length).toBeGreaterThan(0);
    for (const [row] of rows) {
      const [, who = ""] = /href="(\/people\/[^"#]+)"/.exec(row) ?? [];
      const [, name = "", chance] = /\|([^|]+)\|((?:under )?\d+%)?/.exec(saidIn(row)) ?? [];
      expect(chance, `${name} on ${path}`).toBeDefined();
      expect(chance, `${name} on ${path}`).toBe(chances.get(who)?.get(name) ?? "nothing");
      told++;
    }
  }
  expect(told).toBeGreaterThan(0);
});

test("each mark of a place on the map has a name of its own, and a village is known as one", async () => {
  const html = await readFile(join(publicSite, "map.html"), "utf8");
  // The page brings its first marks along in the script that starts it.
  const [, data = ""] = /^\s*data: (\[.*\]),$/m.exec(html) ?? [];
  const nodes = new Function(`return ${data}`)() as ({ data: { rows?: MarkRow[] } } | null)[];
  const rows = nodes.flatMap((node) => node?.data.rows ?? []).filter(({ kind }) => kind === "places"); // prettier-ignore
  expect(rows.length).toBeGreaterThan(2);
  expect(new Set(rows.map(({ name }) => name)).size).toBe(rows.length);
  expect(rows.some(({ isTown }) => isTown)).toBe(true);
});

test("a list and the page of an item give one chance for a place", async () => {
  const text = (html: string) => html.replace(/<!--.*?-->/gs, "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " "); // prettier-ignore
  let told = 0;
  for (const site of [publicSite, fullSite]) {
    const pages = await pagesOf(site);
    for (const [path, html] of pages) {
      if (!path.startsWith("/items/kinds/")) continue;
      for (const [row] of html.matchAll(/<tr[\s>].*?<\/tr>/gs)) {
        const [, item = ""] = /href="(\/items\/[^"#]+)/.exec(row) ?? [];
        const [, share] = /, ((?:under )?\d+%) chance/.exec(text(row)) ?? [];
        if (share === undefined) continue;
        told++;
        expect(`${item}: ${text(pages.get(item)!)}`).toMatch(
          new RegExp(`(?<!\\d)${share} chance|a chance of ${share}`),
        );
      }
    }
  }
  expect(told).toBeGreaterThan(0);
});

test("what a key opens or a quest takes stands before where to get it, and names what surely lies behind the door", async () => {
  let told = 0;
  for (const [folder, site] of [
    [demo, publicSite],
    [documents, fullSite],
  ] as const) {
    const read = async (file: string) => JSON.parse(await readFile(join(folder, "items", file), "utf8")) as ItemDocument; // prettier-ignore
    const all = await Promise.all((await readdir(join(folder, "items"))).map(read));
    for (const { address, uses } of all) {
      if (uses.opens.length + uses.quests.length === 0) continue;
      const html = await readFile(join(site, `items/${address}.html`), "utf8");
      const [use, source] = [/<h2 id="uses"/, /<h2 id="(?:sources|versions)"/].map((heading) => html.search(heading)); // prettier-ignore
      expect(use!, address).toBeGreaterThan(-1);
      if (source! > -1) expect(use!, address).toBeLessThan(source!);
      for (const { address: other, type, versions } of all) {
        const behind = versions
          .flatMap(({ sources }) => sources)
          .filter(
            ({ conditions }) =>
            conditions.some(({ kind, text, items }) => kind === "locked" && text.startsWith("Behind") && items.some((key) => key.address === address)), // prettier-ignore
          );
        if (behind.length === 0) continue;
        const link = `href="/items/${other}"`;
        // A barrel in the room can hold almost anything, and of the rest only what is worth the door has a name.
        if (behind.every(({ chance }) => chance.kind !== "certain")) {
          expect(html.slice(use, source), address).not.toContain(link);
        } else if (type === "Key") {
          told++;
          expect(html.slice(use, source), address).toContain(link);
        }
      }
    }
  }
  expect(told).toBeGreaterThan(0);
});

/** What a reader sees of a page. */
const readable = (html: string) => html.replace(/<(script|style)\b.*?<\/\1>/gs, "").replace(/<!--.*?-->/gs, "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " "); // prettier-ignore
const itemsOf = async (folder: string) =>
  Promise.all((await readdir(join(folder, "items"))).map(async (file) => JSON.parse(await readFile(join(folder, "items", file), "utf8")) as ItemDocument)); // prettier-ignore

test("merchants pay the most only where another one pays less", async () => {
  const seen = { same: 0, most: 0 };
  const people = await Promise.all((await readdir(join(demo, "people"))).map(async (file) => JSON.parse(await readFile(join(demo, "people", file), "utf8")) as PersonDocument)); // prettier-ignore
  const merchants = people.filter(({ buys }) => buys !== null);
  for (const { address, versions } of await itemsOf(demo)) {
    const page = readable(await readFile(join(publicSite, `items/${address}.html`), "utf8"));
    const isMost = / pays? the most for it/.test(page);
    if (!isMost && !page.includes("You can sell it to ")) continue;
    const isLess = versions.some(({ dealers, facts }) => {
      const takers = merchants.filter(({ buys }) => !facts.illegal || buys!.takesStolen);
      const deals = takers.filter((one) => dealers.some((dealer) => dealer.address === one.address)); // prettier-ignore
      return deals.length > 0 && deals.length < takers.length;
    });
    expect(isMost, address).toBe(isLess);
    seen[isMost ? "most" : "same"]++;
  }
  expect(Math.min(...Object.values(seen))).toBeGreaterThan(0);
});

test("no page calls one way to an item the only one beside another", async () => {
  let many = 0;
  for (const { address, versions } of await itemsOf(demo)) {
    if (!versions.some(({ sources }) => sources.length > 1)) continue;
    many++;
    const page = readable(await readFile(join(publicSite, `items/${address}.html`), "utf8"));
    expect(page, address).not.toMatch(/\bonly get it\b/);
  }
  expect(many).toBeGreaterThan(0);
});

test("what a merchant pays stands on the page of an item and in its list, with who pays it", async () => {
  const { stats, trade } = JSON.parse(await readFile(join(documents, "character.json"), "utf8")) as CharacterDocument; // prettier-ignore
  const startOf = (id: string) => stats.find((stat) => stat.id === id)!.start;
  const seller = { speech: startOf(trade.skill), charisma: startOf(trade.attribute) };
  const lists = (await pagesOf(fullSite)).entries().filter(([path]) => path.startsWith("/items/kinds/")).map(([, html]) => html).toArray(); // prettier-ignore
  const text = (html: string) => html.replace(/<!--.*?-->/gs, "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " "); // prettier-ignore
  const seen = { full: 0, less: 0, never: 0 };
  for (const file of await readdir(join(documents, "items"))) {
    const { address, versions, obtainable } = JSON.parse(await readFile(join(documents, "items", file), "utf8")) as ItemDocument; // prettier-ignore
    const [version, ...others] = versions;
    if (others.length > 0 || !obtainable) continue;
    const { facts, dealers } = version!;
    const page = text(await readFile(join(fullSite, `items/${address}.html`), "utf8"));
    if (facts.value === 0 || facts.questItem) {
      seen.never++;
      expect(page, address).not.toContain("Selling price");
      continue;
    }
    seen[dealers.length > 0 ? "full" : "less"]++;
    const paid = sellingPrice(trade, seller, facts.value, dealers.length > 0);
    expect(page, address).toContain(`Selling price ${paid} Diyuul from `);
    const row = lists.flatMap((html) => html.match(/<tr[\s>].*?<\/tr>/gs) ?? []).find((each) => each.includes(`href="/items/${address}"`)); // prettier-ignore
    expect(text(row!), address).toContain(`${paid}`);
  }
  // Someone deals in it, nobody does, and nobody takes it.
  expect(Math.min(...Object.values(seen))).toBeGreaterThan(0);
});

test("every row of a list links the place where a player gets something", async () => {
  const places = (await Promise.all((await readdir(join(documents, "places"))).map(async (file) => JSON.parse(await readFile(join(documents, "places", file), "utf8")) as PlaceDocument))).map(({ name }) => name); // prettier-ignore
  const cells = [...(await pagesOf(fullSite))]
    .filter(([path]) => path.startsWith("/items/kinds/"))
    .flatMap(([, page]) => page.split("<tbody").slice(1))
    .map(
      (row) =>
        /<td class="words[^"]*"[^>]*>(?:(?!<td)[\s\S])*$/.exec(row.split("</tr>")[0]!)?.[0] ?? "",
    ) // prettier-ignore
    .filter((cell) => places.some((name) => cell.replace(/<[^>]+>/g, "").includes(name)));
  expect(cells.length).toBeGreaterThan(1);
  for (const cell of cells) expect(cell).toMatch(/<a href="\/places\//);
});

test("a page of many parts leads to each of them, and every link of it finds its part", async () => {
  let long = 0;
  for (const [path, html] of await pagesOf(fullSite)) {
    if (!/^\/(?:places|people|creatures)\/|^\/character$/.test(path)) continue;
    const main = html.slice(html.indexOf("<main"), html.indexOf("</main>"));
    // The address of a heading that stays in view is that of its part.
    const parts = [...main.matchAll(/<h2[^>]* id="([^"]+)"/g)].map(([, id]) => id!.replace(/-heading$/, "")); // prettier-ignore
    const [links] = /<nav[^>]*aria-label="On this page"[\s\S]*?<\/nav>/.exec(main) ?? [];
    const led = [...(links ?? "").matchAll(/href="#([^"]+)"/g)].map(([, id]) => id!);
    if (path === "/character") for (const id of led) expect(main, path).toContain(`id="${id}"`);
    else if (parts.length >= 6 || led.length > 0) expect(led, path).toEqual(parts);
    long += Number(led.length > 0);
  }
  expect(long).toBeGreaterThan(0);
});

test("no fold hides less than it takes to open it", async () => {
  const tiny = /<summary[^>]*>\s*(?:[12] more|Show all [12]|[^<]*\([12]\))\s*<\/summary>/; // prettier-ignore
  for (const site of [publicSite, fullSite])
    for (const [path, html] of await pagesOf(site))
      expect(tiny.exec(html.replace(/<!--.*?-->/gs, ""))?.[0], path).toBeUndefined();
});

test("a ride says where in the place it ends, on the pages of the driver and of the place", async () => {
  const pages = await pagesOf(fullSite);
  const drivers = documentsIn<PersonDocument>(join(documents, "people"));
  const rides = drivers.flatMap(({ address, rides }) => rides.flatMap(({ to, arrival }) => arrival ? [{ driver: address, to, arrival }] : [])); // prettier-ignore
  expect(rides.length).toBeGreaterThan(0);
  for (const { driver, to, arrival } of rides)
    for (const path of [`/people/${driver}`, `/places/${to.address}`])
      // A page has no link to itself, so there the name stands in the sentence.
      expect(saidIn(pages.get(path)!).replaceAll("|", " "), path).toContain(`You arrive ${spotName(arrival.name)}`); // prettier-ignore
});
