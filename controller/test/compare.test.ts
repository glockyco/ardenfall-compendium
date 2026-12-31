import { afterAll, beforeAll, expect, test } from "bun:test";
import { writeFileSync } from "node:fs";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import { toHostPath } from "../src/paths";
import { compareWithPlayer, difference, isAlike, parseStands } from "../src/photos/compare";
import { deployedPlugin, FakeGame, FakeProcesses } from "./fake-game";

let folder: string;
let plugin: Awaited<ReturnType<typeof deployedPlugin>>;
beforeAll(async () => {
  folder = await mkdtemp(join(tmpdir(), "compare-"));
  plugin = await deployedPlugin();
});
afterAll(() => rm(folder, { recursive: true, force: true }));

/** Sky over ground, with leaves that stand elsewhere in each picture. */
function scene(leaves: number, light = 1): Promise<Buffer> {
  const [width, height] = [320, 180];
  const pixels = Buffer.alloc(3 * width * height);
  for (let at = 0; at < width * height; at++) {
    const y = Math.floor(at / width);
    const leaf = y > 90 && (at * 7 + leaves) % 11 < 4;
    const colour = y < 60 ? [120, 160, 200] : leaf ? [30, 60, 20] : [90, 80, 60];
    for (let of = 0; of < 3; of++) pixels[3 * at + of] = Math.min(255, colour[of]! * light);
  }
  return sharp(pixels, { raw: { width, height, channels: 3 } })
    .png()
    .toBuffer();
}

test("moving leaves are no difference, and a brighter picture is one", async () => {
  const file = async (name: string, bytes: Promise<Buffer>) => {
    await Bun.write(join(folder, name), await bytes);
    return join(folder, name);
  };
  const seen = await file("seen.png", scene(0));
  expect(isAlike(await difference(seen, await file("moved.png", scene(5))))).toBe(true);
  // Less than the third of a stop that nobody would notice alone.
  expect(isAlike(await difference(seen, await file("brighter.png", scene(0, 1.1))))).toBe(false);
});

test("compares in every weather of a place from the eyes of the player", async () => {
  const fake = new FakeGame(plugin.sha256);
  const [same, white] = [await scene(0), await scene(0, 2)];
  const eyes = { camera: "camera-fp", position: [1, 2, 3], look: [4, 2, 3], fov: 82 };
  fake.see = ({ file, weather }) => {
    writeFileSync(toHostPath(String(file)), same);
    const named = weather === "clear" ? "coast_clear" : weather;
    return { ...eyes, width: 320, height: 180, weather: named, weathers: ["coast_clear", "rain"] };
  };
  fake.photograph = (shot) => {
    expect(shot).toMatchObject({ position: eyes.position, look: eyes.look, fov: 82, width: 320 });
    writeFileSync(toHostPath(String(shot.file)), shot.weather === "rain" ? white : same);
    return {};
  };
  const stand = { name: "pier", map: "overworld", above: [1, 5, 3], towards: 180, up: 0 };
  const result = await compareWithPlayer({
    client: fake,
    maxMemory: 16_000,
    processes: new FakeProcesses(fake),
    url: "ws://127.0.0.1:1",
    outputBaseDir: folder,
    pluginsDir: plugin.pluginsDir,
    listHotReplProcesses: async () => [{ pid: 101, name: "ardenfall" }],
    pollIntervalMs: 0,
    measure: async () => ({ total: 5000, peak: 6000, largest: {} }),
    refusal: () => null,
    list: parseStands({ game: "main", stands: [{ ...stand, hours: [10] }] }),
    run: "one",
  });
  expect(result).toMatchObject({ pairs: 2, unlike: 1, failed: 0 });
  const record = JSON.parse(await readFile(join(result.folder, "comparison.json"), "utf8"));
  expect(record.pairs).toMatchObject([
    { weather: "clear", alike: true },
    { weather: "rain", alike: false },
  ]);
});
