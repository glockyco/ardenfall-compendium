import { afterAll, beforeAll, beforeEach, expect, test } from "bun:test";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import sharp from "sharp";
import { fingerprint } from "../../pipeline/src/snapshot/identity";
import { BUDGETS, CLIP_KILOBYTES, placePictures, type PlaceOptions } from "../src/photos/place";
import { sha256 } from "../src/photos/record";

let folder: string;
let to: string;
beforeAll(async () => {
  folder = await mkdtemp(join(tmpdir(), "place-"));
});
afterAll(() => rm(folder, { recursive: true }));
beforeEach(async () => {
  to = await mkdtemp(join(folder, "to-"));
});

/** Noise, which no encoding makes small. */
async function noise(width: number): Promise<Buffer> {
  const data = Buffer.from(crypto.getRandomValues(new Uint8Array(65536)));
  const raw = Buffer.alloc(width * width * 3);
  for (let at = 0; at < raw.length; at++) raw[at] = data[(at * 7919 + (at >> 12)) % data.length]!;
  return sharp(raw, { raw: { width, height: width, channels: 3 } })
    .png()
    .toBuffer();
}

async function run(
  game: string,
  pages: string[],
  problems: string[] = [],
  view = "lying",
  book = false,
): Promise<string> {
  const from = await mkdtemp(join(folder, "run-"));
  await mkdir(join(from, "item"));
  await writeFile(join(from, "item/a.png"), await noise(600));
  const model = {
    subject: { kind: "item", id: "a", name: "A", level: 1, bust: false, book, pages },
    model: pages.join(),
    view,
    file: "item/a.png",
    sha256: await sha256(join(from, "item/a.png")),
    problems,
  };
  await writeFile(
    join(from, "models.json"),
    JSON.stringify({ build: { productName: game }, models: [model] }),
  );
  return from;
}

const place = (more: Partial<PlaceOptions>) =>
  placePictures({
    audience: "public",
    models: [],
    photos: [],
    chosen: {},
    to,
    refusal: () => null,
    ...more,
  });

test("a picture that costs too much gets smaller until it keeps to its budget", async () => {
  const [placed] = await place({ models: [await run("demo", ["item/cup"])] });
  expect(placed?.name).toBe("items/cup/cutout");
  expect(placed!.kilobytes).toBeLessThanOrEqual(BUDGETS.item.kilobytes);
  const { width } = await sharp(join(to, "items/cup/cutout.png")).metadata();
  expect(width).toBe(placed!.width);
  expect(width).toBeLessThan(BUDGETS.item.width);
});

test("a model that stands for many pages leaves them their icons", async () => {
  expect(await place({ models: [await run("demo", ["item/cup", "item/mug"])] })).toHaveLength(2);
  to = join(folder, "stand-in");
  const scrolls = ["item/scroll-a", "item/scroll-b", "item/scroll-c"];
  expect(await place({ models: [await run("demo", scrolls)] })).toEqual([]);
  // Three names of one sword still show the sword.
  expect(await place({ models: [await run("demo", scrolls, [], "hand")] })).toHaveLength(3);
});

test("books keep the model they share, but not the sheet that is also a recipe", async () => {
  const pages = ["item/tale-a", "item/tale-b", "item/tale-c"];
  const books = await run("demo", pages, [], "upright", true);
  expect(await place({ models: [books] })).toHaveLength(3);

  to = join(folder, "sheet");
  const path = join(books, "models.json");
  const record = JSON.parse(await readFile(path, "utf8"));
  const [letter] = record.models;
  const recipe = {
    ...letter,
    subject: { ...letter.subject, id: "b", book: false, pages: ["item/recipe"] },
  };
  await writeFile(path, JSON.stringify({ ...record, models: [letter, recipe] }));
  expect(await place({ models: [books] })).toEqual([]);
});

test("the newest good picture of a page counts", async () => {
  const [newer, older] = [await run("demo", ["item/cup"]), await run("demo", ["item/cup"])];
  const small = await noise(100);
  const record = JSON.parse(await readFile(join(newer, "models.json"), "utf8"));
  await writeFile(join(newer, "item/a.png"), small);
  record.models[0].sha256 = await sha256(join(newer, "item/a.png"));
  await writeFile(join(newer, "models.json"), JSON.stringify(record));
  expect(await place({ models: [newer, older] })).toMatchObject([{ width: 100 }]);
  const dark = await run("demo", ["item/cup"], ["It is dark."]);
  expect(await place({ models: [dark, older] })).toHaveLength(1);
  expect(await place({ models: [dark] })).toEqual([]);
});

test("the public site refuses another build, and nothing overrides that", async () => {
  const models = [await run("main", ["item/cup"])];
  const refusal = () => "It is not public.";
  await expect(place({ models, refusal })).rejects.toThrow("It is not public.");
  expect(await place({ models, refusal, audience: "protected" })).toHaveLength(1);
});

test("a folder never holds the pictures of two games", async () => {
  const [demo, main] = [await run("demo", ["item/cup"]), await run("main", ["item/bowl"])];
  await expect(place({ models: [demo, main] })).rejects.toThrow("two games");
  await place({ models: [demo] });
  await expect(place({ models: [main] })).rejects.toThrow("two games");
});

test("a shot that no run has is a mistake in the choice", async () => {
  const models = [await run("demo", ["item/cup"])];
  const choose = (name: string) => place({ models, chosen: { [name]: { shot: "bay" } } });
  await expect(choose("places/bay/scene")).rejects.toThrow('"bay"');
  await expect(choose("places/bay")).rejects.toThrow("no place");
});

/** A run with one shot, whose right half has this grey and whose left half is black. */
async function shot(name: string, grey = 255): Promise<string> {
  const from = await mkdtemp(join(folder, "shots-"));
  const half = {
    create: {
      width: 50,
      height: 60,
      channels: 3 as const,
      background: { r: grey, g: grey, b: grey },
    },
  };
  await sharp({ create: { width: 100, height: 60, channels: 3, background: "#000" } })
    .composite([{ input: await sharp(half).png().toBuffer(), left: 50, top: 0 }])
    .png()
    .toFile(join(from, "a.png"));
  const entry = {
    shot: { name },
    file: "a.png",
    sha256: await sha256(join(from, "a.png")),
    problems: [],
  };
  await writeFile(join(from, "photos.json"), JSON.stringify({ build: {}, pictures: [entry] }));
  return from;
}

test("a cut picture is that part of the shot, never larger and with the same colours", async () => {
  const photos = [await shot("bay")];
  const chosen = { "factions/bay/scene": { shot: "bay", cut: [50, 0, 50, 40] as const } };
  expect(await place({ photos, chosen })).toMatchObject([{ width: 50 }]);
  const { data, info } = await sharp(join(to, "factions/bay/scene.png")).raw().toBuffer({ resolveWithObject: true }); // prettier-ignore
  expect([info.width, info.height]).toEqual([50, 40]);
  expect(data.every((value) => value === 255)).toBe(true);
});

test("of two runs with a shot of one name, the choice can name the run", async () => {
  const [first, last] = [await shot("bay", 100), await shot("bay", 200)];
  const cut = [50, 0, 50, 60] as const;
  const greyOf = async (name: string) =>
    (
      await sharp(join(to, `${name}.png`))
        .raw()
        .toBuffer()
    )[0];
  await place({
    photos: [first, last],
    chosen: {
      "quests/bay/scene": { shot: "bay", run: basename(first), cut },
      "places/bay/entrance": { shot: "bay", cut },
    },
  });
  expect(await greyOf("quests/bay/scene")).toBe(100);
  expect(await greyOf("places/bay/entrance")).toBe(200);
});

/** A folder with one filmed spell. Its clips are only bytes, because nothing here reads them. */
async function filmed(build: object, address: string, bytes = 1000): Promise<string> {
  const from = await mkdtemp(join(folder, "clips-"));
  const files = { still: "a.png", webm: "a.webm", mp4: "a.mp4" };
  await writeFile(join(from, files.still), await noise(300));
  for (const each of [files.webm, files.mp4])
    await writeFile(join(from, each), Buffer.alloc(bytes, each));
  const entries = await Promise.all(
    Object.entries(files).map(async ([kind, file]) => [
      kind,
      { file, sha256: await sha256(join(from, file)) },
    ]),
  );
  const spell = { address, ...Object.fromEntries(entries) };
  await writeFile(join(from, "clips.json"), JSON.stringify({ build, spells: [spell] }));
  return from;
}
const identity = (productName: string) => ({
  productName,
  gameVersion: "1",
  gameAssemblySha256: "ab",
});

test("a filmed spell gets its still and both clips", async () => {
  const clips = [await filmed(identity("one"), "spark")];
  expect((await place({ clips })).map(({ name }) => name)).toEqual(["spells/spark/scene"]);
  for (const file of ["scene.png", "cast.webm", "cast.mp4"])
    expect(await Bun.file(join(to, "spells/spark", file)).exists()).toBe(true);
});

test("a clip that is too large or was changed since stays away", async () => {
  const large = await filmed(identity("one"), "spark", CLIP_KILOBYTES * 1000 + 1);
  await expect(place({ clips: [large] })).rejects.toThrow("more than");
  const changed = await filmed(identity("one"), "spark");
  await writeFile(join(changed, "a.webm"), "other");
  await expect(place({ clips: [changed] })).rejects.toThrow("not what was filmed");
});

test("a clip of another build needs the word that the spell looks the same there", async () => {
  const [one, two] = [identity("one"), identity("two")];
  await place({ clips: [await filmed(one, "spark")] });
  const clips = [await filmed(two, "gust")];
  await expect(place({ clips })).rejects.toThrow("gust looks the same");
  const builds = [fingerprint(one), fingerprint(two)];
  await expect(place({ clips, same: { builds, spells: ["spark"] } })).rejects.toThrow("gust");
  const others = [fingerprint(two), fingerprint(identity("three"))];
  await expect(place({ clips, same: { builds: others, spells: ["gust"] } })).rejects.toThrow(
    "gust",
  );
  expect(await place({ clips, same: { builds, spells: ["gust"] } })).toHaveLength(1);
});
