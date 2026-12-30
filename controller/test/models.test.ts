import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { existsSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import { PUBLIC_BUILDS } from "../../pipeline/src/snapshot/identity";
import { toHostPath } from "../src/paths";
import { cutOut, turned, writeCutout, type Glow, type Lift } from "../src/photos/matte";
import { createdOf } from "../src/photos/from-snapshot";
import { fileOf, modelProblems, seenFrom, turnOf, SETUP, type Subject } from "../src/photos/models";
import { readModels, renderModels, type RenderOptions } from "../src/photos/render";
import { deployedPlugin, FakeGame, FakeProcesses, refusal } from "./fake-game";

const SIZE = 64;
type Pixel = readonly [red: number, green: number, blue: number, alpha: number];
const CLEAR: Pixel = [0, 0, 0, 0];

/** The numbers a file holds for a mix of light, as the game's camera writes them. */
const toLight = (value: number) =>
  value / 255 <= 0.04045 ? value / 255 / 12.92 : ((value / 255 + 0.055) / 1.055) ** 2.4;
const toValue = (light: number) =>
  Math.round(255 * (light <= 0.0031308 ? light * 12.92 : 1.055 * light ** (1 / 2.4) - 0.055));

/** What the game writes for a model: the same picture on black and on white. */
function onBothGrounds(at: (x: number, y: number) => Pixel): Promise<[Buffer, Buffer]> {
  const on = (ground: number) => {
    const bytes = Buffer.alloc(SIZE * SIZE * 3);
    for (let y = 0; y < SIZE; y++)
      for (let x = 0; x < SIZE; x++) {
        const pixel = at(x, y);
        for (let channel = 0; channel < 3; channel++)
          bytes[(y * SIZE + x) * 3 + channel] = toValue(
            toLight(pixel[channel]!) * pixel[3] + ground * (1 - pixel[3]),
          );
      }
    return sharp(bytes, { raw: { width: SIZE, height: SIZE, channels: 3 } })
      .png()
      .toBuffer();
  };
  return Promise.all([on(0), on(1)]);
}

/** A body that fills most of the picture and has some texture. */
const body = (x: number, y: number): Pixel =>
  x >= 12 && x < 52 && y >= 4 && y < 60 ? [150, x % 2 ? 90 : 60, 40, 1] : CLEAR;

let folder: string;
beforeAll(async () => {
  folder = await mkdtemp(join(tmpdir(), "models-"));
});
afterAll(() => rm(folder, { recursive: true, force: true }));

async function cut(
  at: (x: number, y: number) => Pixel,
  finish: Lift | Glow = { usual: 1, most: 1 },
) {
  const [black, white] = await onBothGrounds(at);
  const files = [join(folder, "b.png"), join(folder, "w.png")] as const;
  writeFileSync(files[0], black);
  writeFileSync(files[1], white);
  return cutOut(...files, finish);
}

describe("cutting out", () => {
  test("gives back colour and transparency, also of what is half clear", async () => {
    const { pixels } = await cut((x) =>
      x < 20 ? [200, 100, 30, 1] : x < 40 ? [120, 180, 240, 0.5] : CLEAR,
    );
    const at = (x: number) => [...pixels.subarray(x * 4, x * 4 + 4)];
    expect(at(5)).toEqual([200, 100, 30, 255]);
    expect(at(60)).toEqual([0, 0, 0, 0]);
    const half = at(30);
    [120, 180, 240, 128].forEach((value, index) =>
      expect(Math.abs(half[index]! - value)).toBeLessThanOrEqual(2),
    );
  });

  test("the lift brightens dark colours, keeps pale ones and the hue", async () => {
    const { pixels } = await cut((x) => (x < 32 ? [40, 20, 10, 1] : [240, 240, 220, 1]), {
      usual: 0.65,
      most: 0.65,
    });
    const [red, green, blue] = pixels.subarray(4 * 4);
    expect(red).toBeGreaterThan(70);
    expect(Math.abs(red! / green! - 2)).toBeLessThan(0.05);
    expect(Math.abs(red! / blue! - 4)).toBeLessThan(0.1);
    expect(pixels[60 * 4]).toBeLessThan(250);
  });

  test("the glow keeps black hair black and brightens a face without burning it out", async () => {
    const { pixels } = await cut((x) => (x < 32 ? [20, 18, 26, 1] : [180, 130, 90, 1]), {
      gain: 1.35,
      saturation: 1.3,
    });
    expect(Math.max(...pixels.subarray(4 * 4, 4 * 4 + 3))).toBeLessThan(45);
    const [red, green, blue] = pixels.subarray(60 * 4);
    expect(red).toBeGreaterThan(220);
    expect(red).toBeLessThan(255);
    expect(red! - blue!).toBeGreaterThan(110);
    expect(green).toBeGreaterThan(150);
  });

  test("a black body stays opaque", async () => {
    const { pixels } = await cut((x) => (x < 20 ? [0, 0, 0, 1] : CLEAR));
    expect(pixels[5 * 4 + 3]).toBe(255);
  });

  test("a whole model loses the space around it but for an even margin", async () => {
    const cutout = await cut((x, y) => (x >= 20 && x < 30 && y < 50 ? [90, 90, 90, 1] : CLEAR));
    const file = join(folder, "whole.png");
    expect(await writeCutout(cutout, file, 1024, true)).toEqual({ width: 14, height: 54 });
    expect(await writeCutout(cutout, file, 32, false)).toEqual({ width: 32, height: 32 });
  });
});

describe("the way a model stands", () => {
  test("what hangs with its neck down is turned, and loses no part and no colour", async () => {
    // A bottle with a red body above and a green neck below.
    const hanging = await cut((x, y) =>
      y >= 8 && y < 40 && x >= 16 && x < 48
        ? [200, 40, 40, 1]
        : y >= 40 && y < 60 && x >= 28 && x < 36
          ? [40, 200, 40, 1]
          : CLEAR,
    );
    const { pixels, width, height } = await turned(hanging, 180);
    const colourOf = (row: number) => {
      const at = Array.from({ length: width }, (_, x) => (row * width + x) * 4).find((each) => pixels[each + 3]! > 200)!; // prettier-ignore
      return [...pixels.subarray(at, at + 3)];
    };
    expect(height).toBe(64);
    expect(colourOf(12)[1]).toBeGreaterThan(190);
    expect(colourOf(40)[0]).toBeGreaterThan(190);

    // Askew, the edge gets more transparent and not darker.
    const askew = await turned(hanging, 155);
    for (let at = 0; at < askew.pixels.length; at += 4) {
      if (askew.pixels[at + 3]! < 60) continue;
      expect(Math.max(askew.pixels[at]!, askew.pixels[at + 1]!)).toBeGreaterThan(100);
    }
  });

  test("a mesh is turned only in the view in which it lies wrong", () => {
    const setup = { turns: [{ mesh: "msh_knife.", view: "flat", degrees: 225 }] } as const;
    expect(turnOf(setup, { model: "msh_knife.001/mat_steel", view: "flat" })).toBe(225);
    expect(turnOf(setup, { model: "msh_knife.001/mat_steel", view: "hand" })).toBe(0);
    expect(turnOf(setup, { model: "msh_fork.001/mat_steel", view: "flat" })).toBe(0);
  });
});

describe("the judging of a model", () => {
  const whole = { kind: "character", bust: false } as const;
  const idle = { clip: "idle", view: "whole", eyes: { off: 0, apart: 3 } } as const;

  test("finds nothing against a whole body", async () => {
    expect(modelProblems(whole, idle, (await cut(body)).measured)).toEqual([]);
  });

  test.each<[string, (x: number, y: number) => Pixel, string]>([
    ["empty", () => CLEAR, "empty"],
    ["cut off", (x, y) => (y < 50 ? body(x, Math.max(y, 4)) : CLEAR), "cut off"],
    ["small", (x, y) => (x > 24 && x < 38 && y > 24 && y < 38 ? body(x, y) : CLEAR), "longer side"],
    ["of one colour", (x, y) => (body(x, y)[3] ? [90, 90, 90, 1] : CLEAR), "one colour"],
    ["white", (x, y) => (body(x, y)[3] ? [x % 2 ? 250 : 228, 240, 240, 1] : CLEAR), "white"],
    ["black", (x, y) => (body(x, y)[3] ? [x % 2 ? 8 : 3, 3, 3, 1] : CLEAR), "dark"],
    ["without a material", (x, y) => (body(x, y)[3] ? [255, 0, 255, 1] : CLEAR), "no material"],
    ["not alone", (x, y) => (x > 26 && x < 38 ? CLEAR : body(x, y)), "apart"],
  ])("finds a picture that is %s", async (_, at, words) => {
    expect(modelProblems(whole, idle, (await cut(at)).measured).join()).toContain(words);
  });

  test("a bust runs out at the bottom and nowhere else", async () => {
    const bust = { kind: "person", bust: true } as const;
    const chest = await cut((x, y) => (y >= 4 ? body(x, Math.min(y, 59)) : CLEAR));
    expect(modelProblems(bust, idle, chest.measured)).toEqual([]);
    const floating = await cut(body);
    expect(modelProblems(bust, idle, floating.measured).join()).toContain("chest");
  });

  test("finds eyes that look apart, and those of a bust that miss the camera", async () => {
    const { measured } = await cut((x, y) => (y >= 4 ? body(x, Math.min(y, 59)) : CLEAR));
    const bust = { kind: "person", bust: true } as const;
    const looking = (off: number, apart: number) =>
      modelProblems(bust, { ...idle, eyes: { off, apart } }, measured);
    expect(looking(45, 90).join()).toContain("apart");
    expect(looking(20, 3)).toHaveLength(1);
    expect(looking(1, 4)).toEqual([]);
    const turnedAway = { ...idle, eyes: { off: 20, apart: 3 } };
    expect(modelProblems(whole, turnedAway, (await cut(body)).measured)).toEqual([]);
  });

  test("an outline in the colour of the page is lost, and a lift can save it", async () => {
    const dim = (x: number, y: number): Pixel =>
      body(x, y)[3] ? [40, x % 2 ? 45 : 20, 28, 1] : CLEAR;
    const found = modelProblems(whole, idle, (await cut(dim)).measured).join();
    expect(found).toContain("outline");
    expect(modelProblems(whole, idle, (await cut(dim, { usual: 1, most: 0.4 })).measured)).toEqual(
      [],
    );
  });

  test("a pair of shoes and a sheet of paper are as they should be", async () => {
    const item = { kind: "item", bust: false } as const;
    const pair = await cut((x, y) => (x > 26 && x < 38 ? CLEAR : body(x, y)));
    expect(modelProblems(item, { clip: null, view: "worn", eyes: null }, pair.measured)).toEqual(
      [],
    );
    const paper = await cut((x, y) => (body(x, y)[3] ? [190, 180, 170, 1] : CLEAR));
    expect(modelProblems(item, { clip: null, view: "flat", eyes: null }, paper.measured)).toEqual(
      [],
    );
  });

  test("a body without a movement counts as unposed", async () => {
    const { measured } = await cut(body);
    expect(modelProblems(whole, { clip: null, view: "whole", eyes: null }, measured)).toHaveLength(
      1,
    );
  });
});

test("the name of a file comes from the id and stays inside its folder", () => {
  expect(fileOf({ kind: "character", id: "ab12.11400000" })).toBe("character/ab12.11400000.png");
  expect(() => fileOf({ kind: "person", id: "../x" })).toThrow();
});

describe("a run over models", () => {
  const subject = (id: string, more: Partial<Subject> = {}): Subject => ({
    kind: "character",
    id,
    name: id,
    level: 1,
    bust: false,
    book: false,
    pages: [`creature/${id}`],
    ...more,
  });
  const demo = {
    ...PUBLIC_BUILDS[0]!,
    compiledAgainstSha256: PUBLIC_BUILDS[0]!.gameAssemblySha256,
  };

  async function game(modelOf: (id: string) => string): Promise<[FakeGame, RenderOptions]> {
    const plugin = await deployedPlugin();
    const client = new FakeGame(plugin.sha256);
    Object.assign(client.identity, demo);
    const [black, white] = await onBothGrounds(body);
    client.render = (model) => {
      writeFileSync(toHostPath(`${String(model.file)}-black.png`), black);
      writeFileSync(toHostPath(`${String(model.file)}-white.png`), white);
      return {
        model: modelOf(String(model.id)),
        asset: "a",
        view: "whole",
        clip: "idle",
        worn: [],
        eyes: null,
      };
    };
    return [
      client,
      {
        client,
        maxMemory: 16_000,
        processes: new FakeProcesses(client),
        url: "ws://127.0.0.1:1",
        outputBaseDir: folder,
        pluginsDir: plugin.pluginsDir,
        listHotReplProcesses: async () => [{ pid: 101, name: "ardenfall" }],
        pollIntervalMs: 0,
        measure: async () => ({ total: 2000, peak: 2100, largest: {} }),
        refusal: () => null,
        game: "demo",
        subjects: [],
        run: "one",
      },
    ];
  }

  test("writes one file for each model, by the id of the first that has it", async () => {
    const [, options] = await game((id) => (id === "wolf" ? "fur" : "scales"));
    const subjects = [subject("wolf"), subject("snake"), subject("viper")];
    const result = await renderModels({ ...options, subjects });
    expect(result).toMatchObject({ good: 3, failed: 0, folder: join(folder, "models/demo/one") });
    const { models, build, setup } = (await readModels(result.folder))!;
    expect(models.map((entry) => ("file" in entry ? entry.file : null))).toEqual([
      "character/wolf.png",
      "character/snake.png",
      "character/snake.png",
    ]);
    expect(build).toEqual(demo);
    expect(setup).toEqual(SETUP);
    expect(existsSync(join(result.folder, "character/viper.png"))).toBe(false);
    expect(existsSync(join(result.folder, "character/wolf-black.png"))).toBe(false);
  });

  test("people keep pictures of their own, because a face can differ under the same meshes", async () => {
    const [, options] = await game(() => "elf");
    const people = ["iago", "zoa"].map((id) => subject(id, { kind: "person" }));
    const { folder: at } = await renderModels({
      ...options,
      run: "people",
      subjects: people.map((one) => ({ ...one, bust: true })),
    });
    expect(existsSync(join(at, "person/iago.png")) && existsSync(join(at, "person/zoa.png"))).toBe(
      true,
    );
  });

  test("ends with a mod that doesn't say where the eyes look", async () => {
    const [client, options] = await game((id) => id);
    const render = client.render;
    client.render = (model) => ({ ...render(model), eyes: undefined });
    const subjects = [subject("wolf")];
    await expect(renderModels({ ...options, run: "old", subjects })).rejects.toThrow("eyes");
  });

  test("records what the game refuses, and a later run draws only that", async () => {
    const [first, options] = await game((id) => id);
    const render = first.render;
    first.render = (model) => {
      if (model.id === "ghost") throw refusal("noModel");
      return render(model);
    };
    const subjects = [subject("ghost"), subject("wolf")];
    expect(await renderModels({ ...options, run: "two", subjects })).toMatchObject({ failed: 1 });

    const [second, again] = await game((id) => id);
    expect(await renderModels({ ...again, run: "two", subjects })).toMatchObject({ good: 2 });
    expect(second.steps.filter((step) => step === "photos.render")).toHaveLength(1);
  });
});

test("a playable race gives several men and women, each with a file of its own", () => {
  const subjects = createdOf([
    { id: "racepreset_gnome", name: "Gnome" },
    { id: "racepreset_ogre", name: "Ogre" },
  ]);
  expect(new Set(subjects.map(fileOf)).size).toBe(subjects.length);
  for (const who of ["Gnome woman 1", "Gnome man 1", "Ogre woman 1", "Ogre man 1"])
    expect(subjects.find(({ name }) => name === who)).toMatchObject({ kind: "race", bust: true });
});

test("another side moves only the angles that it names", () => {
  const { views, ...others } = seenFrom(SETUP, { above: -8 });
  expect(others).toEqual((({ views: _, ...rest }) => rest)(SETUP));
  expect(views.whole).toEqual({ angle: SETUP.views.whole.angle, above: -8 });
});
