// Writes the pictures in src/lib/assets. Run it only to change a crop, a still or the edge of the map:
//
//   bun run --cwd site pictures <captures-dir> <studio-dir> [name...]
//
// Without names it draws all of them. The names stand at the end of this file.
//
// The captures are our own from the running Demo: `pictures` and `map` with their descriptions, which
// Git ignores. The studio's folder holds the unpacked archives of https://ardenfall.com/press-kit
// (LogosAndBranding and Trailers). Stills from the trailer are cut out with ffmpeg, which has to be on the PATH.
import { mkdir, mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "@playwright/test";
import sharp, { type Region, type Sharp } from "sharp";
import { mapImage, type Area } from "../src/lib/map/area.ts";
import { compendiums } from "../src/lib/site.ts";

const [capturesDir, studioDir, ...wanted] = Bun.argv.slice(2);
if (!capturesDir || !studioDir)
  throw new Error("usage: pictures <captures-dir> <studio-dir> [name...]");
const captures: string = capturesDir;
const studio: string = studioDir;
const site = join(import.meta.dirname, "..");
const assets = join(site, "src/lib/assets");
const temporary = await mkdtemp(join(tmpdir(), "ardenfall-pictures-"));

/** The Early Access trailer of the press kit, in 4K. */
const gameTrailer = join(studio, "Trailers/trailer_announcement.mp4");

async function still(second: number) {
  const file = join(temporary, `${second}.png`);
  await Bun.$`ffmpeg -v error -y -ss ${second} -i ${gameTrailer} -map 0:v:0 -frames:v 1 ${file}`;
  return file;
}
const capture = (name: string) => join(captures, "pictures", `${name}.png`);

/** The captured maps have 12 pixels for each game unit. map/mapping.md has their formulas. */
const captured = { west: -446, north: -750, scale: 12 };

async function drawMap() {
  const file = (name: string) =>
    sharp(join(captures, "map", `${name}.png`), { limitInputPixels: false });
  const part = (area: Area): Region => ({
    left: Math.round((area.west - captured.west) * captured.scale),
    top: Math.round((captured.north - area.north) * captured.scale),
    width: Math.round((area.east - area.west) * captured.scale),
    height: Math.round((area.north - area.south) * captured.scale),
  });
  // Arches, treetops and floating islands are cut away, except the island where the blossom grows.
  const island: Area = { west: -184, east: -152, south: -1081, north: -1046 };
  const ground = part(mapImage);
  const over = part(island);
  const [width, height] = [ground.width / 2, ground.height / 2];
  const picture = await sharp(
    await file("map-cut-no-islands")
      .extract(ground)
      .composite([
        {
          input: await cutIsland(
            await file("map-cut").extract(over).removeAlpha().png().toBuffer(),
            over,
          ),
          left: over.left - ground.left,
          top: over.top - ground.top,
        },
      ])
      .png()
      .toBuffer(),
  )
    .resize(width, height)
    .png()
    .toBuffer();
  // North of -900 the Demo only has coarse ground, and the sea floor has a seam. The edge follows the
  // finished ground and fades the rest out. Nothing is drawn over the terrain.
  const outline = (points: [number, number][]) =>
    points.map(([x, y]) => `${(x - mapImage.west) * 6},${(mapImage.north - y) * 6}`).join(" ");
  const mask =
    Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
    <filter id="far" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="80"/></filter>
    <filter id="near" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="26"/></filter>
    <polygon points="${outline(surroundings)}" fill="#fff" fill-opacity=".5" filter="url(#far)"/>
    <polygon points="${outline(questGround)}" fill="#fff" filter="url(#near)"/>
  </svg>`);
  const cut = await sharp(picture)
    .modulate({ saturation: 1.1 })
    .linear(1.12, -4)
    .ensureAlpha()
    .composite([{ input: mask, blend: "dest-in" }])
    .png()
    .toBuffer();
  await write(sharp(cut), "map", [780, 1560, 3120], 50);
}

/** The island without the beach around it. Its outline is traced in the pixels of the capture. */
async function cutIsland(picture: Buffer, { width, height }: Region) {
  const mask = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><polygon points="${islandOutline}" fill="#fff"/></svg>`,
  );
  return sharp(picture)
    .ensureAlpha()
    .composite([{ input: mask, blend: "dest-in" }])
    .png()
    .toBuffer();
}
const islandOutline =
  "33,132 60,108 68,100 157,72 293,47 312,55 328,100 350,173 350,220 347,287 345,340 335,360 312,377 293,383 242,384 115,392 98,383 72,338 53,272 53,246 48,245 34,213 33,153";

/** Sinang Hollow up to its rim, the beach of Bisawa and the pass, in game units. */
const questGround: [number, number][] = [
  [-292, -950],
  [-284, -918],
  [-262, -908],
  [-222, -912],
  [-196, -934],
  [-160, -946],
  [-140, -966],
  [-133, -990],
  [-132, -1014],
  [-112, -1040],
  [-92, -1046],
  [-64, -1048],
  [-56, -1064],
  [-26, -1092],
  [-24, -1112],
  [-42, -1126],
  [-74, -1134],
  [-104, -1140],
  [-122, -1158],
  [-148, -1172],
  [-176, -1170],
  [-206, -1190],
  [-226, -1190],
  [-246, -1172],
  [-276, -1158],
  [-300, -1148],
  [-304, -1118],
  [-300, -1086],
  [-296, -1050],
  [-298, -1010],
  [-298, -976],
];

/** Gekki's beach in the west and the headland behind the pass, shown dimly for orientation. */
const surroundings: [number, number][] = [
  [-420, -1070],
  [-330, -1050],
  [-300, -930],
  [-240, -905],
  [-150, -930],
  [-110, -1020],
  [-70, -1036],
  [-52, -1062],
  [-30, -1110],
  [-50, -1150],
  [-120, -1180],
  [-230, -1205],
  [-330, -1160],
  [-420, -1160],
];

/** Writes a crop in several widths, as `<name>-<width>.avif`. */
async function write(picture: Sharp, name: string, widths: number[], quality: number) {
  const whole = await picture.png().toBuffer();
  for (const width of widths)
    await sharp(whole)
      .resize(width)
      .avif({ quality, effort: 7 })
      .toFile(join(assets, `${name}-${width}.avif`));
}

/** Akaga's harbor in the evening for home, a little brighter than in the game. */
async function drawHarbor() {
  const shot = sharp(
    await sharp(capture("harbor-evening"))
      .removeAlpha()
      .linear([1.16, 1.13, 1.1], [12, 8, 10])
      .png()
      .toBuffer(),
  );
  await write(shot.clone(), "harbor-wide", [1280, 1920, 2560, 3600], 52);
  await write(
    shot.clone().extract({ left: 1730, top: 0, width: 1920, height: 2160 }),
    "harbor-tall",
    [640, 1080],
    52,
  );
}

/** The Giant Creature without the pass around it. creature-outline.svg holds its traced outline. */
async function drawCreature() {
  const area = { left: 850, top: 250, width: 2650, height: 1600 };
  const mask = await sharp(join(import.meta.dirname, "creature-outline.svg"))
    .extractChannel("alpha")
    .blur(1.4)
    .toBuffer();
  const cut = await sharp(
    await sharp(capture("creature-three-quarter")).removeAlpha().extract(area).toBuffer(),
  )
    .linear(1.12, 2)
    .joinChannel(mask)
    .png()
    .toBuffer();
  await write(sharp(cut), "creature", [640, 1100, 1800], 56);
}

/** The part of a still that a scene shows. */
interface Scene {
  name: string;
  from: string;
  part: Region;
  widths: number[];
  quality?: number;
  /** Lifts a dark still. */
  light?: number;
  /** Takes the haze out of a still, together with `light`. */
  dark?: number;
  /** The share of the light that a dark layer over the whole part lets through, to take it off again. */
  layer?: number;
}

async function drawScenes() {
  const scenes: Scene[] = [
    // The page that doesn't exist.
    {
      name: "rain-wide",
      from: await still(17),
      part: { left: 0, top: 0, width: 3840, height: 2160 },
      widths: [1280, 1920],
    },
    {
      name: "rain-tall",
      from: await still(17),
      part: { left: 2560, top: 0, width: 1160, height: 2160 },
      widths: [640],
    },
  ];
  await writeScenes(scenes);
}
async function writeScenes(scenes: readonly Scene[]) {
  for (const { name, from, part, widths, quality = 50, light = 1, dark = 0, layer } of scenes) {
    const cut = sharp(from).flatten().extract(part).linear(light, dark);
    await write(layer ? await withoutLayer(cut, layer) : cut, name, widths, quality);
  }
}
/** The game darkens light and not the numbers of an sRGB pixel, so each goes there and back. */
async function withoutLayer(picture: Sharp, share: number) {
  const { data, info } = await picture.raw().toBuffer({ resolveWithObject: true });
  const lit = Uint8Array.from({ length: 256 }, (_, value) => {
    const of = value / 255;
    const light = Math.min((of <= 0.04045 ? of / 12.92 : ((of + 0.055) / 1.055) ** 2.4) / share, 1);
    return Math.round(
      255 * (light <= 0.0031308 ? light * 12.92 : 1.055 * light ** (1 / 2.4) - 0.055),
    );
  });
  const { width, height, channels } = info;
  return sharp(
    data.map((value) => lit[value]!),
    { raw: { width, height, channels } },
  );
}

/**
 * The pictures at the top of a quest and beside its steps, for `demo/photos/quests`. The build makes the smaller ones, and the
 * written text about the quest names each. `light` lifts a dark capture.
 */
async function drawQuests() {
  const crops: [name: string, from: string, part: Region, light: number][] = [
    // At the top of the page.
    ["scene", "creature-three-quarter", { left: 0, top: 120, width: 3840, height: 1920 }, 1.1],
    ["scene-iago", "iago-house", { left: 0, top: 200, width: 3840, height: 1920 }, 1.1],
    ["scene-yogek", "yogek-camp", { left: 0, top: 180, width: 3840, height: 1920 }, 1.1],
    ["scene-pass", "creature-pass", { left: 0, top: 240, width: 3840, height: 1920 }, 1.1],
    ["scene-island", "island-over-bisawa", { left: 0, top: 0, width: 3840, height: 1920 }, 1],
    ["scene-flower", "flower", { left: 0, top: 120, width: 3840, height: 1920 }, 1.1],
    ["scene-vine", "vine", { left: 0, top: 60, width: 3840, height: 1920 }, 1.1],
    ["scene-store", "store-beam", { left: 0, top: 200, width: 3840, height: 1920 }, 1.1],
    ["scene-creature", "creature-side", { left: 0, top: 0, width: 3840, height: 1920 }, 1.1],
    ["stop-vent-blocked", "vent-blocked", { left: 500, top: 160, width: 2700, height: 1800 }, 1],
    ["stop-way-2-bubble", "way-2-bubble", { left: 560, top: 300, width: 2700, height: 1800 }, 1],
    [
      "stop-way-5-island-edge",
      "way-5-island-edge",
      { left: 760, top: 40, width: 2900, height: 1933 },
      1,
    ],
    ["stop-blossom", "blossom", { left: 1000, top: 0, width: 2300, height: 1533 }, 1],
    ["stop-flower-pond", "flower-pond", { left: 300, top: 160, width: 3000, height: 2000 }, 1.1],
    ["stop-flower-cave", "flower-cave", { left: 1100, top: 500, width: 2100, height: 1400 }, 1.2],
    [
      "stop-way-to-red-grass",
      "way-to-red-grass",
      { left: 0, top: 100, width: 2900, height: 1933 },
      1.1,
    ],
    [
      "stop-vine-and-kimashi",
      "vine-and-kimashi",
      { left: 300, top: 120, width: 2900, height: 1933 },
      1.15,
    ],
    [
      "stop-trapdoor-and-creature",
      "trapdoor-and-creature",
      { left: 600, top: 260, width: 2800, height: 1867 },
      1.1,
    ],
    [
      "stop-store-from-ladder",
      "store-from-ladder",
      { left: 700, top: 100, width: 2700, height: 1800 },
      1.2,
    ],
    ["stop-key-in-stove", "key-in-stove", { left: 1000, top: 500, width: 2100, height: 1400 }, 1.2],
    [
      "outcome-serene",
      "outcomes/serene-pass",
      { left: 0, top: 100, width: 3840, height: 1920 },
      1.1,
    ],
    [
      "outcome-mysterious",
      "outcomes/mysterious-small-creature",
      { left: 0, top: 200, width: 3840, height: 1920 },
      1.1,
    ],
    [
      "outcome-chaotic",
      "outcomes/chaotic-bones",
      { left: 0, top: 240, width: 3840, height: 1920 },
      1.1,
    ],
    [
      "outcome-crushing",
      "outcomes/crushed-store",
      { left: 0, top: 240, width: 3840, height: 1920 },
      1.15,
    ],
    [
      "outcome-violent",
      "outcomes/violent-deck",
      { left: 0, top: 200, width: 3840, height: 1920 },
      1.1,
    ],
  ];
  const draw = async (address: string, [name, from, part, light]: (typeof crops)[number]) => {
    const folder = join(site, "demo/photos/quests", address);
    await mkdir(folder, { recursive: true });
    await sharp(capture(from))
      .flatten()
      .extract(part)
      .linear(light, 0)
      // The one at the top of the page is as wide as the page.
      .resize(name === "scene" ? 1920 : 1280)
      .webp({ quality: 85 })
      .toFile(join(folder, `${name}.webp`));
  };
  for (const crop of crops) await draw("between-a-rock-and-a-hard-place", crop);
  const sea = { left: 0, top: 500, width: 2900, height: 1450 };
  await draw("a-lantern-for-the-sea", ["scene", "jellyfish", sea, 1.1]);
  const arms = { left: 2500, top: 1000, width: 1200, height: 800 };
  await draw("a-lantern-for-the-sea", ["stop-jellyfish", "jellyfish-floating", arms, 1.1]);
}
/** The Demo guide and Game Mechanics. Their captures are smaller than the others. */
const drawDemoGuide = () =>
  writeScenes([
    {
      name: "demo-beach",
      from: capture("start-beach"),
      part: { left: 0, top: 0, width: 3840, height: 1920 },
      widths: [640, 1280],
    },
    {
      name: "demo-campfire",
      from: capture("campfire-dusk"),
      part: { left: 0, top: 160, width: 3840, height: 1920 },
      widths: [640, 1280, 1920],
      light: 1.1,
    },
    {
      name: "demo-gekki",
      from: capture("gekki"),
      part: { left: 240, top: 400, width: 1680, height: 2100 },
      widths: [240, 480],
      light: 1.1,
    },
    {
      name: "demo-stave",
      from: capture("torches-and-stave"),
      part: { left: 0, top: 120, width: 2560, height: 1280 },
      widths: [640, 1280],
      light: 1.15,
    },
    // The first stave, for the page about the rules.
    {
      name: "rules",
      from: capture("torches-and-stave"),
      part: { left: 0, top: 0, width: 2560, height: 1440 },
      widths: [640, 1280, 1920],
      light: 1.15,
    },
    {
      name: "demo-frost-vines",
      from: capture("frost-vines"),
      part: { left: 0, top: 80, width: 2560, height: 1280 },
      widths: [640, 1280],
      light: 1.15,
    },
    {
      name: "red-sparks",
      from: capture("red-sparks"),
      // Round in the list of what heals, so it holds only the brightest of them.
      part: { left: 1290, top: 510, width: 360, height: 360 },
      widths: [160],
      light: 2,
      dark: -20,
    },
    {
      name: "demo-red-sparks",
      from: capture("red-sparks"),
      part: { left: 640, top: 360, width: 1600, height: 800 },
      widths: [640, 1280],
      light: 1.3,
    },
    {
      name: "demo-treasured-ogobi",
      from: capture("treasured-ogobi"),
      part: { left: 700, top: 60, width: 2800, height: 1400 },
      widths: [640, 1280],
      light: 1.4,
    },
    {
      name: "effects-play",
      from: capture("effects-play"),
      part: { left: 2880, top: 1620, width: 960, height: 480 },
      widths: [720],
    },
    {
      name: "effects-inventory",
      from: capture("effects-inventory"),
      part: { left: 2560, top: 1215, width: 1010, height: 505 },
      widths: [720, 1010],
      // Measured at the edge of the tutorial's layer, on the sand.
      layer: 0.0775,
    },
    {
      name: "effects-enemy",
      from: capture("effects-enemy"),
      part: { left: 1440, top: 20, width: 960, height: 480 },
      widths: [720],
    },
    {
      name: "crime-pickpocket",
      from: capture("crime-pickpocket"),
      part: { left: 1420, top: 980, width: 1000, height: 800 },
      widths: [768],
    },
    {
      name: "crime-steal",
      from: capture("crime-steal"),
      part: { left: 1420, top: 840, width: 1000, height: 800 },
      widths: [768],
    },
    {
      name: "moon-chest-night",
      from: capture("moon-chest-night"),
      part: { left: 1000, top: 80, width: 1800, height: 1350 },
      widths: [480],
      light: 1.2,
    },
    {
      name: "moon-chest-noon",
      from: capture("moon-chest-noon"),
      part: { left: 1000, top: 80, width: 1800, height: 1350 },
      widths: [480],
    },
    // Untouched, because they show how dark it is.
    ...["night-nothing", "night-torch"].map((name) => ({
      name,
      from: capture(name),
      part: { left: 0, top: 0, width: 2560, height: 1440 },
      widths: [640, 1280],
    })),
  ]);

/** The marks that the other compendiums use for themselves, as compendiums.org shows them. */
async function drawCompendiums() {
  for (const { name, href } of compendiums) {
    const id = new URL(href).hostname.split(".")[0];
    const response = await fetch(`https://compendiums.org/icons/${id}.webp`);
    if (!response.ok) throw new Error(`compendiums.org has no icon for ${name}`);
    await sharp(await response.arrayBuffer())
      .resize(64)
      .webp({ quality: 82 })
      .toFile(join(assets, `compendium-${id}.webp`));
  }
}

/**
 * The book that is the mark of the site, in every size that something asks for. `scripts/mark` holds one
 * drawing for each small size, because a large one turns to mush there.
 */
async function drawMark() {
  const drawing = (size: number) => join(site, "scripts/mark", `book-${size}.png`);
  const fixed = join(site, "static");
  for (const [size, from] of [
    [40, 40],
    [80, 80],
    [120, 240],
  ] as const)
    await sharp(drawing(from))
      .resize(size)
      .webp({ quality: 90, alphaQuality: 100 })
      .toFile(join(assets, `mark-${size}.webp`));

  // An .ico file is a list of pictures behind a small directory.
  const icons = [
    { size: 16, data: await Bun.file(drawing(16)).bytes() },
    { size: 32, data: await Bun.file(drawing(32)).bytes() },
    { size: 48, data: await sharp(drawing(240)).resize(48).png().toBuffer() },
  ];
  const head = Buffer.alloc(6 + icons.length * 16);
  head.writeUInt16LE(1, 2);
  head.writeUInt16LE(icons.length, 4);
  let start = head.length;
  for (const [index, { size, data }] of icons.entries()) {
    const at = 6 + index * 16;
    head.writeUInt8(size, at);
    head.writeUInt8(size, at + 1);
    head.writeUInt16LE(1, at + 4);
    head.writeUInt16LE(32, at + 6);
    head.writeUInt32LE(data.length, at + 8);
    head.writeUInt32LE(start, at + 12);
    start += data.length;
  }
  await Bun.write(
    join(fixed, "favicon.ico"),
    Buffer.concat([head, ...icons.map(({ data }) => data)]),
  );

  // A phone cuts the corners of an app icon, so the book keeps away from them.
  for (const [size, name] of [
    [180, "apple-touch-icon"],
    [192, "icon-192"],
    [512, "icon-512"],
  ] as const) {
    const book = await sharp(drawing(512))
      .resize(Math.round(size * 0.74))
      .toBuffer();
    await sharp({ create: { width: size, height: size, channels: 3, background: "#7a221f" } })
      .composite([{ input: book }])
      .png({ compressionLevel: 9, palette: size > 200 })
      .toFile(join(fixed, `${name}.png`));
  }
}

/** The picture that chat apps and social sites show beside a link. */
async function drawPreview() {
  const url = async (path: string, type: string) =>
    `data:${type};base64,${Buffer.from(await Bun.file(join(assets, path)).arrayBuffer()).toString("base64")}`;
  const book = await url("../../../scripts/mark/book-512.png", "image/png");
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  await page.setContent(`<style>
    @font-face { font-family: D; src: url(${await url("../fonts/compendium-display.woff2", "font/woff2")}) }
    body { margin: 0; height: 630px; overflow: hidden; position: relative; background: #220c10; color: #fff1dd; font: 700 40px/1 D }
    img { position: absolute; display: block }
    .scene { width: 1200px; left: 0; top: -36px }
    /* The name stands on the water, which only gets darker towards the edge. */
    .shade { position: absolute; inset: 0; background: linear-gradient(to top, #1c0a10f5 0, #1c0a10db 17%, #1c0a1070 29%, #1c0a1000 42%) }
    h1 { position: absolute; margin: 0; left: 222px; bottom: 38px; font: 700 84px/.9 D; white-space: nowrap; text-shadow: 0 2px 14px #1c0a10 }
    h1 span { color: #ffc9a0 }
    .book { width: 134px; left: 58px; bottom: 28px }
  </style><img class="scene" src="${await url("harbor-wide-1920.avif", "image/avif")}"><div class="shade"></div>
  <h1>Ardenfall <span>Compendium</span></h1>
  <img class="book" src="${book}">`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: join(assets, "preview.jpg"), type: "jpeg", quality: 82 });
  await browser.close();
}

const drawings = {
  map: drawMap,
  harbor: drawHarbor,
  creature: drawCreature,
  scenes: drawScenes,
  quests: drawQuests,
  demo: drawDemoGuide,
  compendiums: drawCompendiums,
  mark: drawMark,
};
const unknown = wanted.filter((name) => name !== "preview" && !(name in drawings));
if (unknown.length > 0) throw new Error(`there is no picture "${unknown.join('", "')}"`);
const chosen = (name: string) => wanted.length === 0 || wanted.includes(name);
await Promise.all(Object.entries(drawings).map(([name, draw]) => chosen(name) && draw()));
// It is made of the others.
if (chosen("preview")) await drawPreview();
