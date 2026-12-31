// What the files of both finished sites have to hold, whatever browser opens them. `bun run build` makes the public
// site and `bun run build:test` the full one from the invented documents in tests/full. `facts.test.ts` compares the
// facts on the pages with those documents.
import { cp, mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { expect, test } from "bun:test";
import sharp from "sharp";
import type {
  AchievementsDocument,
  CreationDocument,
  CreatureDocument,
  GuidePart,
  LoreDocument,
  QuestDocument,
} from "../../pipeline/src/publish/document.ts";
import { ACCEPTED_BUILD } from "../../pipeline/src/snapshot/identity.ts";
import { fullBuild, releasedBuild } from "../playwright.config.ts";
import { compare } from "../scripts/compare.ts";
import { leaks } from "../scripts/leaks.ts";
import { publicProblem } from "../scripts/release.ts";
import type { MarkRow } from "../src/lib/full/marks.ts";
import { searcher, type SearchIndex, wordsOf } from "../src/lib/full/search.ts";
import { contrast, ground, meanOf } from "../src/lib/full/contrast.ts";
import { guidePath, origin } from "../src/lib/site.ts";
import { documentsIn, pagesOf, partOf, saidIn, some } from "./pages.ts";

const site = join(import.meta.dirname, "..");
const documents = join(site, "tests/full/documents");
const demo = join(site, "demo");
const publicSite = join(site, "build");
const fullSite = join(site, fullBuild);
const kinds = ["items", "places", "people", "creatures", "spells", "factions", "quests"];
const json = async <T>(...path: string[]) => JSON.parse(await readFile(join(...path), "utf8")) as T;

/** Calls `use` with a folder that is gone afterwards. */
async function withFolder(use: (folder: string) => Promise<void>) {
  const folder = await mkdtemp(join(tmpdir(), "compendium-"));
  try {
    await use(folder);
  } finally {
    await rm(folder, { recursive: true });
  }
}
/** Writes files by their paths, and an object as JSON. */
async function write(folder: string, files: Record<string, unknown>) {
  for (const [path, content] of Object.entries(files)) {
    await mkdir(dirname(join(folder, path)), { recursive: true });
    await writeFile(join(folder, path), typeof content === "string" ? content : JSON.stringify(content)); // prettier-ignore
  }
}
/** The documents of an unreleased game with one thing of each kind. */
const release = { audience: "protected", game: "main", build: ACCEPTED_BUILD };
const unreleased = {
  "release.json": release,
  "items/mirkas-key.json": { name: "Mirka's Key", iconSha256: "ab".repeat(32) },
  "places/flumpton.json": { name: "Flumpton" },
  "people/odo-quill.json": { name: "Odo Quill" },
  "creatures/mudgrub.json": { name: "Mudgrub" },
  "spells/glimmerfall.json": { name: "Glimmerfall" },
  "factions/wibble-guild.json": { name: "Wibble Guild" },
  "quests/a-goose-too-far.json": { name: "A Goose Too Far" },
  // Our own words for a spot are no trace, but the place in them is one.
  "spots.json": [{ name: "South of Westford" }, { name: "East of Flumpton" }],
};

test("the public site takes no documents of a protected site or of an unreleased game", () =>
  withFolder(async (folder) => {
    const released = await json<object>(demo, "release.json");
    await write(folder, { "release.json": released });
    expect(publicProblem(folder)).toBeNull();
    await write(folder, { "release.json": { ...released, audience: "protected" } });
    expect(publicProblem(folder)).not.toBeNull();
    await write(folder, { "release.json": { ...released, build: "unreleased" } });
    expect(publicProblem(folder)).not.toBeNull();
  }));

test("the check for leaks refuses documents that can't show every leak", () =>
  withFolder(async (folder) => {
    const [beta, build, shown] = ["beta", "build", "shown"].map((name) => join(folder, name)) as [string, string, string]; // prettier-ignore
    await write(beta, unreleased);
    await write(build, { "index.html": "" });
    await write(shown, { "places/westford.json": { name: "Westford" } });
    const check = () => leaks(build, beta, shown, []);
    expect(await check()).toEqual([]);
    await write(beta, { "release.json": { ...release, build: "another" } });
    await expect(check()).rejects.toThrow("another build");
    await write(beta, { "release.json": { ...release, audience: "public" } });
    await expect(check()).rejects.toThrow("public");
    await write(beta, { "release.json": release });
    await rm(join(beta, "quests"), { recursive: true });
    await expect(check()).rejects.toThrow("no quests");
  }));

test("the check for leaks finds every name, link, page and picture that only the unreleased game has", () =>
  withFolder(async (folder) => {
    const [beta, build, shown] = ["beta", "build", "shown"].map((name) => join(folder, name)) as [string, string, string]; // prettier-ignore
    await write(beta, unreleased);
    await write(shown, { "places/westford.json": { name: "Westford" } });
    await write(build, {
      "index.html": "South of Westford",
      // A name of one word can be part of a program.
      "app.js": "const Mudgrub = 1;",
    });
    const check = (words: string[] = []) => leaks(build, beta, shown, words);
    expect(await check()).toEqual([]);

    await write(build, {
      "told.html": '<a href="/creatures/mudgrub">It</a> has Mirka&#39;s Key, East of Flumpton.',
      "search.json": ["Mudgrub", "Glimmerfall", "Odo Quill"],
      "app.js": 'const name = "Wibble Guild";',
      "sitemap.xml": "<loc>https://example.org/quests/a-goose-too-far</loc>",
      "people/odo-quill.html": "",
      "previews/items/mirkas-key.jpg": "",
      [`pictures/${"ab".repeat(10)}-0123abcd.webp`]: "",
    });
    const found = await check();
    for (const [path, trace] of [
      ["/told.html", "/creatures/mudgrub"],
      ["/told.html", "Mirka's Key"],
      ["/told.html", "East of Flumpton"],
      ["/search.json", "Mudgrub"],
      ["/search.json", "Glimmerfall"],
      ["/search.json", "Odo Quill"],
      ["/app.js", "Wibble Guild"],
      ["/sitemap.xml", "/quests/a-goose-too-far"],
      ["/people/odo-quill.html", ""],
      ["/previews/items/mirkas-key.jpg", ""],
      [`/pictures/${"ab".repeat(10)}-0123abcd.webp`, ""],
    ] as const)
      expect(found.some((one) => one.startsWith(`${path} `) && one.endsWith(trace)), `${path} ${trace}`).toBe(true); // prettier-ignore

    // Somebody can allow a name as a word of our own text, for as long as it stands there.
    expect(await check(["Mudgrub"])).not.toContain("/search.json names Mudgrub");
    expect((await check(["Westford"])).join("\n")).toContain("allows Westford");
  }));

test("the check for leaks knows the files of a finished site", () =>
  withFolder(async (folder) => {
    const [beta, shown] = [join(folder, "beta"), join(folder, "shown")];
    await cp(documents, beta, { recursive: true });
    await mkdir(shown);
    await write(beta, { "release.json": { ...(await json<object>(beta, "release.json")), build: ACCEPTED_BUILD } }); // prettier-ignore
    // This build has the pictures for links too, which a protected site leaves out.
    const found = await leaks(join(site, releasedBuild), beta, shown, []);
    for (const kind of kinds)
      for (const { address, name } of documentsIn<{ address: string; name: string }>(
        join(documents, kind),
      )) {
        // prettier-ignore
        const page = `/${kind}/${address}`;
        expect(
          found.some((one) => one.startsWith(`${page}.html is about`)),
          page,
        ).toBe(true);
        expect(found).toContain(`${page}.html names ${name}`);
        expect(
          found.some((one) => one.endsWith(` leads to ${page}`)),
          page,
        ).toBe(true);
      }
    expect(found.some((one) => one.startsWith("/pictures/"))).toBe(true);
    expect(found.some((one) => one.startsWith("/photos/"))).toBe(true);
    expect(found.some((one) => one.startsWith("/previews/"))).toBe(true);
  }));

// Each build runs the comparison. This plants one fault for each thing that it looks for.
test("the comparison finds what a reader would stumble over", () =>
  withFolder(async (build) => {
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
  some("page", [...pages]);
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
  for (const { address } of documentsIn<QuestDocument>(join(documents, "quests")))
    expect(sitemap).toContain(`<loc>${origin}/quests/${address}</loc>`);
  const hidden = [...pages].filter(([, text]) => text.includes('<meta name="robots"'));
  expect(hidden.map(([address]) => address)).toEqual(["/404"]);
  expect(await readFile(join(released, "_headers"), "utf8")).not.toContain("noindex");
  // The rules may say that a save of the Demo doesn't load.
  const ofDemo = [...pages].filter(([address, text]) => /<title>[^<]*Demo|<meta name="description" content="[^"]*Demo/.test(text) || (address !== "/game-mechanics" && /\bDemo\b/.test(saidIn(text)))); // prettier-ignore
  expect(ofDemo.map(([address]) => address)).toEqual([]);
});

/** The pages of the public site that search engines may show. */
const openPages = async () => some("open page", [...(await pagesOf(publicSite))].filter(([, text]) => !text.includes('<meta name="robots"'))); // prettier-ignore

test("the sitemap lists every page that search engines may show", async () => {
  const sitemap = await readFile(join(publicSite, "sitemap.xml"), "utf8");
  const listed = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(([, url]) => url!);
  const pages = await openPages();
  expect(listed.toSorted()).toEqual(pages.map(([address]) => origin + address).toSorted());
  for (const [address, text] of pages)
    expect(text, address).toContain(`<link rel="canonical" href="${origin}${address}"`);
  expect(await readFile(join(publicSite, "robots.txt"), "utf8")).toContain(`${origin}/sitemap.xml`);
});

test("no two pages have the same title or description in a search engine", async () => {
  const seen = new Map<string, string>();
  for (const [address, text] of await openPages())
    for (const words of [
      /<title>([^<]+)<\/title>/.exec(text)?.[1],
      /<meta name="description" content="([^"]+)"/.exec(text)?.[1],
    ]) {
      expect(words, address).toBeDefined();
      expect(seen.get(words!), `${address} repeats "${words}"`).toBeUndefined();
      seen.set(words!, address);
    }
});

test("a link to a page shows a picture in a chat, its own where the page has one", async () => {
  for (const [address, text] of await openPages()) {
    const preview = new URL(/<meta property="og:image" content="([^"]*)"/.exec(text)![1]!).pathname;
    // Not every chat can read AVIF or WebP, and each of them expects this size.
    const { format, width, height } = await sharp(join(publicSite, preview)).metadata();
    expect({ format, width, height }, address).toEqual({ format: "jpeg", width: 1200, height: 630 }); // prettier-ignore
    if (text.includes(`"/photos${address}/`)) expect(preview).toBe(`/previews${address}.jpg`);
  }
});

test("every drawing of an item stands out from the page", async () => {
  const folder = join(publicSite, "pictures");
  const files = (await readdir(folder)).filter((file) => /-[0-9a-f]{8}\.webp$/.test(file));
  for (const file of some("drawing", files)) {
    const pixels = await sharp(join(folder, file)).ensureAlpha().raw().toBuffer();
    // A picture that was packed again is off by a hair.
    expect(contrast(meanOf(pixels), ground), file).toBeGreaterThan(2.9);
  }
});

test.each([
  ["public", publicSite, demo],
  ["full", fullSite, documents],
])("every page of a kind on the %s site stands in the list of its kind", async (_, build, from) => {
  const pages = await pagesOf(build);
  const goods = [...pages].flatMap(([path, html]) => (path.startsWith("/items/kinds/") ? [html] : [])); // prettier-ignore
  const listOf = (kind: string) => (kind === "items" ? goods.join("") : pages.get(`/${kind}`)!);
  const missing = kinds.flatMap((kind) =>
    documentsIn<{ address: string; obtainable?: boolean }>(join(from, kind))
      // The list has what nobody can get only after a press, and so the script holds it.
      .filter(({ obtainable }) => obtainable !== false)
      .map(({ address }) => `/${kind}/${address}`)
      .filter((path) => pages.has(path) && !new RegExp(`href="${path}[#"]`).test(listOf(kind))),
  );
  expect(missing).toEqual([]);
});

test("each mark of a place on the map has a name of its own", async () => {
  const html = await readFile(join(publicSite, "map.html"), "utf8");
  // The page brings its first marks along in the script that starts it.
  const [, data = ""] = /^\s*data: (\[.*\]),$/m.exec(html) ?? [];
  const nodes = new Function(`return ${data}`)() as ({ data: { rows?: MarkRow[] } } | null)[];
  const names = nodes.flatMap((node) => node?.data.rows ?? []).filter(({ kind }) => kind === "places").map(({ name }) => name); // prettier-ignore
  expect(some("place", names).filter((name, at) => names.indexOf(name) !== at)).toEqual([]);
});

test("a list and the page of an item give one chance for a place", async () => {
  let told = 0;
  for (const build of [publicSite, fullSite]) {
    const pages = await pagesOf(build);
    for (const [path, html] of pages) {
      if (!path.startsWith("/items/kinds/")) continue;
      for (const row of html.split("<tr").slice(1)) {
        const [, item = ""] = /href="(\/items\/[^"#]+)/.exec(row) ?? [];
        const [share] = /(?:under |over )?\d+%(?= chance)/.exec(saidIn(row)) ?? [];
        if (share === undefined) continue;
        told++;
        expect(saidIn(pages.get(item)!), item).toMatch(new RegExp(`(?<!\\d)${share}`));
      }
    }
  }
  expect(told).toBeGreaterThan(0);
});

test("the page of an item that a quest gives leads to the step that gets it", async () => {
  const pages = await pagesOf(fullSite);
  const gotIn = (part: GuidePart): string[] => [...part.gets, ...[...part.parts, ...part.folds].flatMap(gotIn)]; // prettier-ignore
  const got = documentsIn<QuestDocument>(join(documents, "quests")).flatMap(({ address, guide }) =>
    (guide?.steps ?? []).flatMap(gotIn).map((item) => ({ address, item })),
  );
  for (const { address, item } of some("step that gets an item", got)) {
    const [, id] = new RegExp(`href="/quests/${address}#([^"]+)">Step `).exec(partOf(pages.get(`/items/${item}`)!, "way")) ?? []; // prettier-ignore
    expect(pages.get(`/quests/${address}`), item).toContain(`id="${id}"`);
  }
});

test("the links at the top of a long page lead to each of its parts", async () => {
  const long = [...(await pagesOf(fullSite))].flatMap(([path, html]) => {
    const [links] = /<nav[^>]*aria-label="On this page"[\s\S]*?<\/nav>/.exec(html) ?? [];
    return links && /^\/(?:places|people|creatures)\//.test(path) ? [{ path, html, links }] : [];
  });
  for (const { path, html, links } of some("long page", long)) {
    // The address of a heading that stays in view is that of its part.
    const parts = [...html.matchAll(/<h2[^>]* id="([^"]+)"/g)].map(([, id]) => id!.replace(/-heading$/, "")); // prettier-ignore
    expect(
      [...links.matchAll(/href="#([^"]+)"/g)].map(([, id]) => id!),
      path,
    ).toEqual(parts);
  }
});

test("the search names no achievement that gives an ending away", async () => {
  const { all } = await json<AchievementsDocument>(documents, "achievements.json");
  const { entries } = await json<SearchIndex>(fullSite, "search.json");
  const others = entries.flatMap((entry) => entry[5]);
  for (const { name } of some(
    "secret achievement",
    all.filter(({ isSecret }) => isSecret),
  )) {
    expect(entries.filter((entry) => entry[1] === name)).toEqual([]);
    expect(others.filter(([other]) => other === name).map((other) => other[5])).toEqual(["outcome"]); // prettier-ignore
  }
});

test("what a quest reveals about the lore stays out of the search and the cards", async () => {
  const { questions } = await json<LoreDocument>(documents, "lore.json");
  const search = await readFile(join(fullSite, "search.json"), "utf8");
  const hidden = questions.flatMap(({ address, spoilers }) => spoilers.flatMap(({ exchanges }) => exchanges.flat().map(({ quote }) => ({ address, quote })))); // prettier-ignore
  for (const { address, quote } of some("quote that a quest reveals", hidden)) {
    const card = await readFile(join(fullSite, "tips/lore", `${address}.json`), "utf8");
    // The search holds the words of a page one by one, and the first one stands nowhere else.
    for (const file of [card, search]) expect(file.toLowerCase()).not.toContain(wordsOf(quote)[0]!);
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
  const { traits } = await json<CreationDocument>(documents, "creation.json");
  const replies = traits.flatMap(({ rewards }) => rewards.flatMap(({ quest, reply }) => (quest && reply) || [])); // prettier-ignore
  const conditions = documentsIn<CreatureDocument>(join(documents, "creatures")).flatMap(({ places }) => places.flatMap((place) => place.conditions)); // prettier-ignore
  const choices = conditions.flatMap((one) => ("moment" in one && one.moment?.secret) || []);
  for (const all of [endings, replies, choices]) some("ending, reply or choice", all);
  /** The names of the endings, and in quotes what a player says for one of them. */
  const untold = [...endings, ...[...replies, ...choices].flatMap((text) => /"[^"]+"/.exec(text) ?? [])]; // prettier-ignore
  const tells = (text: string) => untold.filter((words) => text.includes(words));

  const pages = await pagesOf(fullSite);
  // What is hidden still has to be there for whoever asks.
  expect(tells([...pages.values()].map(saidIn).join())).toEqual(untold);
  for (const [address, html] of pages) expect(tells(saidIn(inSight(html))), address).toEqual([]);
  for (const file of await readdir(join(fullSite, "tips"), { recursive: true }))
    if (file.endsWith(".json"))
      expect(tells(await readFile(join(fullSite, "tips", file), "utf8")), file).toEqual([]);

  const find = searcher(await json<SearchIndex>(fullSite, "search.json"));
  const words = new Set([...quests.flatMap(({ name }) => wordsOf(name)), ...untold.flatMap(wordsOf)]); // prettier-ignore
  for (const word of words)
    expect(tells(find(word, 99).map(({ name }) => name).join()), word).toEqual([]); // prettier-ignore
});

test("the footer says who the game belongs to", async () => {
  // Only the map leaves the footer out, because it fills the window.
  for (const [address, html] of await openPages())
    if (address !== "/map") expect(html, address).toMatch(/<footer[^]*Spellcast Studios/);
});

test("the guide of the Demo has every part to which links from outside lead", async () => {
  const html = (await pagesOf(publicSite)).get(guidePath)!;
  const anchors = "steps iago yogek plant creature endings serene-end mysterious-end chaotic-end crushing-end violent-end vent cave climb store down gold hermit-dead achievements".split(" "); // prettier-ignore
  expect(anchors.filter((id) => !html.includes(`id="${id}"`))).toEqual([]);
});

test("the map of an achievement names the whirlpools where a step warns of them, and only there", async () => {
  const guides = [...(await pagesOf(publicSite))].filter(([path]) => path.startsWith("/achievements/")); // prettier-ignore
  const warns = (html: string) => /<main[^]*#whirlpools"/.test(html);
  some(
    "warning of whirlpools",
    guides.filter(([, html]) => warns(html)),
  );
  for (const [path, html] of guides) {
    const legends = [...html.matchAll(/<figcaption[^]*?<\/figcaption>/g)].map(([text]) => saidIn(text)); // prettier-ignore
    expect(
      legends.some((text) => text.includes("|Whirlpools|")),
      path,
    ).toBe(warns(html));
  }
});
