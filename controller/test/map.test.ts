import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { writeFileSync } from "node:fs";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { readCapture } from "../../pipeline/src/map/capture";
import { PUBLIC_BUILDS } from "../../pipeline/src/snapshot/identity";
import { captureMap, type MapCaptureOptions } from "../src/map/capture";
import { chosenCells, parseMapPlan } from "../src/map/plan";
import { toHostPath } from "../src/paths";
import { deployedPlugin, FakeGame } from "./fake-game";

const PLAN = {
  game: "demo",
  map: "overworld",
  cells: [-2, -1, -9, -8],
  pixelsPerMetre: 12,
  hour: 13,
  weather: "clear",
  exposure: 0,
  trees: true,
  hide: [{ name: "arch" }, { name: "roof", within: [-20, -10, 5, 9], landmark: true }],
};

describe("a plan", () => {
  test("names each cell of the area once, and those that were asked for", () => {
    const { cells, look } = parseMapPlan(PLAN);
    expect(cells).toEqual([
      { x: -2, y: -9 },
      { x: -1, y: -9 },
      { x: -2, y: -8 },
      { x: -1, y: -8 },
    ]);
    expect(look.hide).toEqual([
      { name: "arch", within: null, landmark: false },
      { name: "roof", within: [-20, -10, 5, 9], landmark: true },
    ]);
    expect(chosenCells(cells, ["-1.-8"])).toEqual([{ x: -1, y: -8 }]);
    expect(() => chosenCells(cells, ["1.1"])).toThrow("1.1");
  });

  test.each([
    ["a misspelled setting", { huor: 3 }],
    ["an area whose west lies east", { cells: [2, 1, 0, 0] }],
    ["an area of a hidden object with three numbers", { hide: [{ name: "a", within: [1, 2, 3] }] }],
    ["no game", { game: "both" }],
    ["no word on the trees", { trees: undefined }],
    ["a landmark that is none", { hide: [{ name: "a", landmark: false }] }],
  ])("refuses %s", (_, over) => {
    expect(() => parseMapPlan({ ...PLAN, ...over })).toThrow();
  });
});

describe("a capture", () => {
  let folder: string;
  let plugin: Awaited<ReturnType<typeof deployedPlugin>>;
  beforeAll(async () => {
    folder = await mkdtemp(join(tmpdir(), "maps-"));
    plugin = await deployedPlugin();
  });
  afterAll(() => rm(folder, { recursive: true, force: true }));

  /** A game whose cell -1.-9 lies outside of the world. */
  function game() {
    const fake = new FakeGame(plugin.sha256);
    Object.assign(fake.identity, PUBLIC_BUILDS[0]);
    const asked: Record<string, unknown>[] = [];
    fake.capture = (cell) => {
      asked.push(cell);
      const isEmpty = cell.cellX === -1 && cell.cellY === -9;
      if (!isEmpty)
        for (const file of [cell.file, cell.dryFile, cell.landmarkFile, cell.treeFile])
          writeFileSync(
            toHostPath(String(file)),
            `${cell.cellX as number}.${cell.cellY as number}`,
          );
      return {
        cellSize: 150,
        ground: isEmpty ? "empty" : "authored",
        weather: cell.weather === "clear" ? "weather_coast_clear" : cell.weather,
        water: [],
        hidden: 0,
        memory: {},
        milliseconds: 1,
      };
    };
    return { fake, asked };
  }

  const options = (
    client: FakeGame,
    run: string,
    more: Partial<MapCaptureOptions> = {},
  ): MapCaptureOptions => ({
    client,
    url: "ws://127.0.0.1:1",
    outputBaseDir: folder,
    pluginsDir: plugin.pluginsDir,
    listHotReplProcesses: async () => [{ pid: 101, name: "ardenfall" }],
    pollIntervalMs: 0,
    measure: async () => ({ total: 5000, peak: 6000, largest: {} }),
    refusal: () => null,
    plan: parseMapPlan(PLAN),
    run,
    ...more,
  });

  test("draws every cell in the weather of the first and quits", async () => {
    const { fake, asked } = game();
    const result = await captureMap(options(fake, "one"));
    expect(result).toMatchObject({ drawn: 3, empty: 1, left: 0 });
    expect(asked.map((cell) => cell.weather)).toEqual([
      "clear",
      ...Array<string>(3).fill("weather_coast_clear"),
    ]);
    expect(fake.steps.at(-1)).toBe("game.quit");

    const record = (await readCapture(result.folder))!;
    expect(record).toMatchObject({ map: "overworld", cellSize: 150, pixelsPerMetre: 12, empty: ["-1.-9"] }); // prettier-ignore
    for (const { x, y, file, dryFile, landmarks, trees } of record.cells)
      for (const name of [file, dryFile, landmarks!.file, trees!.file])
        expect(await readFile(join(result.folder, name), "utf8")).toBe(`${x}.${y}`);
  });

  test("ends early when the game needs too much memory, and a new start draws the rest", async () => {
    const first = await captureMap(options(game().fake, "two", { stopAbove: 1 }));
    expect(first).toMatchObject({ drawn: 1, left: 3 });
    const { fake, asked } = game();
    expect(await captureMap(options(fake, "two"))).toMatchObject({ drawn: 3, empty: 1, left: 0 });
    expect(asked).toHaveLength(3);
    // The weather that the first start has found.
    expect(asked[0]!.weather).toBe("weather_coast_clear");

    const third = game();
    await captureMap(options(third.fake, "two"));
    expect(third.fake.steps).not.toContain("photos.enter");
  });

  test("doesn't mix two looks in one folder", async () => {
    await captureMap(options(game().fake, "three"));
    const plan = parseMapPlan({ ...PLAN, hour: 9 });
    await expect(captureMap(options(game().fake, "three", { plan }))).rejects.toThrow("settings");
  });

  test("refuses the other game", async () => {
    const plan = { ...parseMapPlan(PLAN), game: "main" as const };
    await expect(captureMap(options(game().fake, "four", { plan }))).rejects.toThrow('"demo" runs');
  });
});
