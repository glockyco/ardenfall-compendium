import { afterAll, beforeAll, beforeEach, expect, test } from "bun:test";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import { BUDGETS, placePictures, type PlaceOptions } from "../src/photos/place";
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
  await writeFile(join(from, "models.json"), JSON.stringify({ build: { game }, models: [model] }));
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

test("a newer run replaces the pictures of an older one", async () => {
  const [newer, older] = [await run("demo", ["item/cup"]), await run("demo", ["item/cup"])];
  expect(await place({ models: [newer, older] })).toHaveLength(1);
  const failed = await run("demo", ["item/cup"], ["It is dark."]);
  expect(await place({ models: [failed, older] })).toHaveLength(1);
});

test("a picture with a problem stays away", async () => {
  expect(await place({ models: [await run("demo", ["item/cup"], ["It is dark."])] })).toEqual([]);
});

test("the public site refuses another build, and nothing overrides that", async () => {
  const models = [await run("main", ["item/cup"])];
  const refusal = () => "It is not public.";
  expect(place({ models, refusal })).rejects.toThrow("It is not public.");
  expect(await place({ models, refusal, audience: "protected" })).toHaveLength(1);
});

test("a folder never holds the pictures of two builds", async () => {
  const [demo, main] = [await run("demo", ["item/cup"]), await run("main", ["item/bowl"])];
  expect(place({ models: [demo, main] })).rejects.toThrow("two builds");
  await place({ models: [demo] });
  expect(place({ models: [main] })).rejects.toThrow("two builds");
});

test("a shot that no run has is a mistake in the choice", async () => {
  const models = [await run("demo", ["item/cup"])];
  expect(place({ models, chosen: { "places/bay/scene": "bay" } })).rejects.toThrow('"bay"');
  expect(place({ models, chosen: { "places/bay": "bay" } })).rejects.toThrow("no place");
});
