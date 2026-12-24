import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { existsSync, writeFileSync } from "node:fs";
import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import { PUBLIC_BUILDS } from "../../pipeline/src/snapshot/identity";
import { toHostPath } from "../src/paths";
import { measureLight, problems, type Taken } from "../src/photos/judge";
import { pick } from "../src/photos/pick";
import { readRecord } from "../src/photos/record";
import { takePhotos, type PhotoOptions } from "../src/photos/run";
import { candidates, chosen, parseShotList, type Shot } from "../src/photos/shot-list";
import { deployedPlugin, FakeGame, refusal } from "./fake-game";

const DEFAULTS = {
  map: "overworld",
  fov: 50,
  hour: 10,
  weather: "clear",
  width: 64,
  height: 64,
  oversample: 1,
  haze: 1,
  exposure: 0,
  settle: 2,
  hidePeople: false,
  dark: false,
};
const HOUSE = { point: [1, 2, 3], radius: 4 };

function list(over: Record<string, unknown> = {}) {
  return {
    game: "demo",
    defaults: DEFAULTS,
    scoutDefaults: { width: 80 },
    shots: [
      { name: "house", position: [0, 0, 0], subject: HOUSE },
      {
        name: "cook",
        around: { angle: 0, distance: 2, height: 0 },
        subject: { ...HOUSE, character: "Cook" },
      },
    ],
    scouts: [
      {
        name: "bay",
        subject: HOUSE,
        angles: [0, 90],
        distances: [20, 60],
        heights: [5],
        aboveGround: 2,
      },
    ],
    ...over,
  };
}

const TAKEN: Taken = {
  position: [0, 0, 0],
  look: [1, 2, 3],
  inFrame: 1,
  visible: 1,
  hiddenBy: null,
  clearance: 20,
  insideSomething: false,
  steady: true,
  change: 0,
  cellsLoaded: true,
  people: [],
  region: null,
  weather: "clear",
  milliseconds: 10,
};
const LIGHT = { mean: 120, contrast: 50, black: 0.01 };

describe("the list of shots", () => {
  test("a shot takes the defaults and its own settings win", () => {
    const { shots } = parseShotList(
      list({ shots: [{ name: "dusk", position: [0, 0, 0], subject: HOUSE, hour: 17.5 }] }),
    );
    expect(shots[0]).toMatchObject({ hour: 17.5, fov: 50, look: null, around: null });
  });

  test("a scout gives one view for each angle, distance and height", () => {
    const { scouts } = parseShotList(list());
    const views = scouts.flatMap(candidates);
    expect(new Set(views.map(({ name }) => name)).size).toBe(4);
    expect(views[0]).toMatchObject({ width: 80, hour: 10, around: { aboveGround: 2 } });
    expect(chosen(views, ["bay"])).toHaveLength(4);
    expect(chosen(views, [views[2]!.name])).toEqual([views[2]!]);
  });

  test.each([
    [
      "a misspelled setting",
      { shots: [{ name: "a", position: [0, 0, 0], subject: HOUSE, huor: 3 }] },
    ],
    ["a name twice", { shots: [], scouts: [...list().scouts, ...list().scouts] }],
    [
      "a camera with two places",
      { shots: [{ ...list().shots[0], around: list().shots[1]!.around }] },
    ],
    ["no subject", { shots: [{ name: "a", position: [0, 0, 0] }] }],
    ["a name that is a path", { shots: [{ ...list().shots[0], name: "../a" }] }],
    ["no game", { game: "both" }],
  ])("refuses %s", (_, over) => {
    expect(() => parseShotList(list(over))).toThrow();
  });
});

describe("the judging", () => {
  const shot = { dark: false, weather: "clear" };

  test("finds nothing against a good picture", () => {
    expect(problems(shot, TAKEN, LIGHT)).toEqual([]);
  });

  test.each<[string, Partial<Taken>, Partial<typeof LIGHT>]>([
    ["is still loading", { steady: false }, {}],
    ["lacks parts of the world", { cellsLoaded: false }, {}],
    ["misses the subject", { inFrame: 0.2 }, {}],
    ["hides the subject", { visible: 0.1, hiddenBy: "wall" }, {}],
    ["was taken in a wall", { insideSomething: true }, {}],
    ["has a leaf in front", { clearance: 0.2 }, {}],
    ["has other weather", { weather: "rain" }, {}],
    ["is dark", {}, { mean: 10 }],
    ["is empty", {}, { contrast: 1 }],
  ])("finds that a picture %s", (_, taken, light) => {
    expect(problems(shot, { ...TAKEN, ...taken }, { ...LIGHT, ...light })).toHaveLength(1);
  });

  test("a night may be dark but not black", () => {
    const night = { ...shot, dark: true };
    expect(problems(night, TAKEN, { mean: 14, contrast: 9, black: 0.8 })).toEqual([]);
    expect(problems(night, TAKEN, { mean: 0, contrast: 0, black: 1 })).toHaveLength(1);
  });
});

describe("a run", () => {
  let folder: string;
  let plugin: Awaited<ReturnType<typeof deployedPlugin>>;
  const shots = parseShotList(list()).shots;
  const demo = {
    ...PUBLIC_BUILDS[0]!,
    compiledAgainstSha256: PUBLIC_BUILDS[0]!.gameAssemblySha256,
  };

  beforeAll(async () => {
    folder = await mkdtemp(join(tmpdir(), "photos-"));
    plugin = await deployedPlugin();
  });
  afterAll(() => rm(folder, { recursive: true, force: true }));

  async function pictureBytes(): Promise<Buffer> {
    const noise = Buffer.from(
      Array.from({ length: 64 * 64 * 3 }, (_, index) => (index * 37) % 251),
    );
    return sharp(noise, { raw: { width: 64, height: 64, channels: 3 } })
      .png()
      .toBuffer();
  }

  async function game(build: object = demo): Promise<FakeGame> {
    const fake = new FakeGame(plugin.sha256);
    Object.assign(fake.identity, build);
    const bytes = await pictureBytes();
    fake.photograph = (shot) => {
      writeFileSync(toHostPath(String(shot.file)), bytes);
      return { ...TAKEN };
    };
    return fake;
  }

  const options = (
    client: FakeGame,
    run: string,
    more: Partial<PhotoOptions> = {},
  ): PhotoOptions => ({
    client,
    url: "ws://127.0.0.1:1",
    outputBaseDir: folder,
    pluginsDir: plugin.pluginsDir,
    listHotReplProcesses: async () => [{ pid: 101, name: "ardenfall" }],
    pollIntervalMs: 0,
    refusal: () => null,
    game: "demo",
    shots,
    run,
    ...more,
  });

  test("takes the shots, records them and quits", async () => {
    const fake = await game();
    const result = await takePhotos(options(fake, "one"));
    expect(result).toMatchObject({ good: 2, failed: 0, folder: join(folder, "photos/demo/one") });
    expect(await readdir(result.folder)).toEqual(
      expect.arrayContaining(["house.png", "cook.png", "photos.json", "sheet-1.jpg"]),
    );
    expect(fake.steps.at(-1)).toBe("game.quit");
  });

  test("goes on after a shot that the game refuses, and later takes only what is missing", async () => {
    const first = await game();
    const photograph = first.photograph;
    first.photograph = (shot) => {
      if ((shot.subject as Shot["subject"]).character !== null) throw refusal("subjectMissing");
      return photograph(shot);
    };
    expect(await takePhotos(options(first, "two"))).toMatchObject({ good: 1, failed: 1 });

    const second = await game();
    expect(await takePhotos(options(second, "two"))).toMatchObject({ good: 2, failed: 0 });
    expect(second.steps.filter((step) => step === "photos.take")).toHaveLength(1);

    const third = await game();
    await takePhotos(options(third, "two"));
    expect(third.steps).not.toContain("photos.enter");
  });

  test("stops when the connection is gone and leaves the record", async () => {
    const fake = await game();
    const photograph = fake.photograph;
    fake.photograph = (shot) => {
      if ((shot.subject as Shot["subject"]).character !== null) throw new Error("gone");
      return photograph(shot);
    };
    await expect(takePhotos(options(fake, "three"))).rejects.toThrow("gone");
    expect((await readRecord(join(folder, "photos/demo/three")))!.pictures).toHaveLength(1);
  });

  test("the other game gets a folder of its own, and none of its pictures can be picked", async () => {
    const other = { productName: "Ardenfall Alpha", gameVersion: "1.0" };
    await expect(takePhotos(options(await game(other), "four"))).rejects.toThrow('"main" runs');

    const { folder: from } = await takePhotos(options(await game(other), "four", { game: "main" }));
    expect(from).toBe(join(folder, "photos/main/four"));
    const to = join(folder, "site");
    await expect(pick(from, to, ["house"])).rejects.toThrow("public");
    expect(existsSync(to)).toBe(false);
  });

  test("picks an unchanged picture of the public build and refuses a changed one", async () => {
    const { folder: from } = await takePhotos(options(await game(), "five"));
    const to = join(folder, "picked");
    expect(await pick(from, to, ["house"])).toEqual([join(to, "house.png")]);
    await Bun.write(join(from, "cook.png"), "something else");
    await expect(pick(from, to, ["cook"])).rejects.toThrow("not the picture");
  });

  test("measures the light of a file", async () => {
    const file = join(folder, "black.png");
    await sharp({ create: { width: 8, height: 8, channels: 3, background: "#000" } }).toFile(file);
    expect(await measureLight(file)).toEqual({ mean: 0, contrast: 0, black: 1 });
  });
});

test("the Demo's list can be read", async () => {
  const { game, shots, scouts } = parseShotList(
    await Bun.file(join(import.meta.dir, "../photos/demo.json")).json(),
  );
  expect(game).toBe("demo");
  expect(shots).not.toBeEmpty();
  expect(scouts).not.toBeEmpty();
});
