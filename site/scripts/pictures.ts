// Writes the pictures in src/lib/assets. Run it only to change a crop, a still or the edge of the map:
//
//   bun run --cwd site pictures <captures-dir> <studio-dir> [name...]
//
// Without names it draws all of them. The names stand at the end of this file.
//
// The captures are our own from the running Demo: `pictures` and `map` with their descriptions, which
// Git ignores. The studio's folder holds the unpacked archives of https://ardenfall.com/press-kit
// (LogosAndBranding, Screenshots and Trailers) and the screenshots of the Demo's Steam page as Steam
// names them. Stills from the trailer are cut out with ffmpeg, which has to be on the PATH.
import { mkdtemp, readdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "@playwright/test";
import sharp, { type Region, type Sharp } from "sharp";
import { mapImage, type Area } from "../src/lib/map/area.ts";
import { panorama } from "../src/lib/map/panorama.ts";
import { endings } from "../src/lib/guide/content.ts";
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
const pressShot = (name: string) => join(studio, "Screenshots/Screenshots", `${name}.png`);
const steamShots = await readdir(studio);
function steamShot(start: string) {
  const file = steamShots.find((name) => name.startsWith(`ss_${start}`));
  if (!file) throw new Error(`the studio's folder has no Steam screenshot ${start}`);
  return join(studio, file);
}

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
  await write(sharp(cut), "map", [1560, 3120], 50);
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

/** The quest area from the south, for home. src/lib/map/panorama.ts puts the places on it. */
async function drawPanorama() {
  const { left, top, width, height } = panorama;
  // Behind the rim of Sinang Hollow the ground is coarse and has seams, and past the pass lies Akaga, where
  // the Demo ends. The picture fades out before both. Nothing is drawn over the terrain.
  const points = questSight.map(([x, y]) => `${x - left},${y - top}`).join(" ");
  const mask =
    Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
    <filter id="near" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="70"/></filter>
    <polygon points="${points}" fill="#fff" filter="url(#near)"/>
  </svg>`);
  const cut = await sharp(join(captures, "map/oblique-cut.png"), { limitInputPixels: false })
    .extract({ left, top, width, height })
    .modulate({ saturation: 1.12 })
    .linear(1.14, -8)
    .ensureAlpha()
    .composite([{ input: mask, blend: "dest-in" }])
    .png()
    .toBuffer();
  await write(sharp(cut), "panorama", [960, 1600, 2400], 46);
}

/** What the panorama shows, in the pixels of its capture. */
const questSight: [number, number][] = [
  [270, 1583],
  [1034, 1551],
  [1484, 1430],
  [1686, 1214],
  [1780, 899],
  [1834, 607],
  [2046, 441],
  [2518, 396],
  [3102, 405],
  [3462, 504],
  [3741, 697],
  [3867, 1057],
  [3979, 1461],
  [4339, 1551],
  [4653, 1731],
  [4910, 1978],
  [5045, 2248],
  [5036, 2608],
  [4901, 2877],
  [4721, 3417],
  [270, 3417],
];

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

async function drawIcons() {
  const ground = "#171013";
  const size = 192;
  for (const ending of endings) {
    const response = await fetch(
      `https://shared.akamai.steamstatic.com/community_assets/images/apps/1837770/${ending.steamIcon}.jpg`,
    );
    if (!response.ok) throw new Error(`Steam has no icon for ${ending.achievement}`);
    // The game's own frame around each icon is cut off, because the site sets it in a painted ring.
    const picture = sharp(await response.arrayBuffer());
    const { width = 0 } = await picture.metadata();
    const edge = Math.round(width * 0.08);
    // The burst fills its square. The other icons need room to fit into a circle.
    const inner = ending.id === "chaotic-end" ? size : Math.round(size * 0.76);
    const border = Math.round((size - inner) / 2);
    await sharp(
      await picture
        .extract({ left: edge, top: edge, width: width - 2 * edge, height: width - 2 * edge })
        .resize(inner)
        .png()
        .toBuffer(),
    )
      .extend({ top: border, bottom: border, left: border, right: border, background: ground })
      .webp({ quality: 82 })
      .toFile(join(assets, `icon-${ending.id}.webp`));
  }
}

/** Writes a crop in several widths, as `<name>-<width>.avif`. */
async function write(picture: Sharp, name: string, widths: number[], quality: number) {
  const whole = await picture.png().toBuffer();
  for (const width of widths)
    await sharp(whole)
      .resize(width)
      .avif({ quality, effort: 7 })
      .toFile(join(assets, `${name}-${width}.avif`));
}

/**
 * Takes the haze out of a picture. Haze mixes its own colour into everything far away, and hardly anything
 * else is bright in all three channels. So the darkest channel, against the colour of the haze, tells how much
 * of it lies over a spot. `share` of that is taken out.
 */
async function withoutHaze(file: string, haze: readonly [number, number, number], share: number) {
  const { data, info } = await sharp(file)
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width, height } = info;
  const grey = { raw: { width, height, channels: 1 as const } };
  const over = Buffer.alloc(width * height);
  for (let spot = 0; spot < over.length; spot++)
    over[spot] = Math.min(
      255,
      255 * Math.min(...haze.map((colour, channel) => data[spot * 3 + channel]! / colour)),
    );
  // A spot takes the haze of its surroundings, so that light things don't turn grey.
  const around = await sharp(await sharp(over, grey).erode(3).raw().toBuffer(), grey)
    .blur(18)
    .extractChannel(0)
    .raw()
    .toBuffer();
  const clear = Buffer.alloc(data.length);
  for (let spot = 0; spot < over.length; spot++) {
    const here = Math.min(around[spot]!, over[spot]! * 1.15 + 12) / 255;
    const left = Math.max(0.32, 1 - share * here);
    for (const [channel, colour] of haze.entries()) {
      const at = spot * 3 + channel;
      clear[at] = Math.max(0, Math.min(255, (data[at]! - colour) / left + colour));
    }
  }
  return sharp(clear, { raw: { width, height, channels: 3 } });
}

/** The harbor for home, clearer and a little warmer than in the press kit. */
async function drawHarbor() {
  const clear = await withoutHaze(pressShot("screenshot (3)"), [238, 176, 255], 0.55);
  const shot = sharp(await clear.linear([1.03, 1.04, 0.9], [-4, 2, 4]).png().toBuffer());
  await write(shot.clone(), "harbor-wide", [1280, 1920], 58);
  await write(
    shot.clone().extract({ left: 740, top: 0, width: 960, height: 1080 }),
    "harbor-tall",
    [640, 960],
    58,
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
}

async function drawScenes() {
  const slat = [420, 640];
  const wide = [640, 1280];
  /** A picture twice as wide as high, whose upper edge is `top` pixels down in the capture. */
  const across = (name: string, from: string, top: number, light = 1): Scene => ({
    name,
    from: capture(from),
    part: { left: 0, top, width: 3840, height: 1920 },
    widths: wide,
    light,
  });
  /** A stop on a route: a detail in the shape 3 to 2. */
  const stop = (from: string, left: number, top: number, width = 2700, light = 1): Scene => ({
    name: `stop-${from}`,
    from: capture(from),
    part: { left, top, width, height: Math.round((width * 2) / 3) },
    widths: [360, 720],
    light,
  });
  const scenes: Scene[] = [
    across("scene-iago", "iago-house", 200, 1.1),
    across("scene-yogek", "yogek-camp", 180, 1.1),
    across("scene-pass", "creature-pass", 240, 1.1),
    across("scene-island", "island-over-bisawa", 0),
    across("scene-flower", "flower", 120, 1.1),
    across("scene-vine", "vine", 60, 1.1),
    across("scene-store", "store-beam", 200, 1.1),
    across("scene-creature", "creature-side", 0, 1.1),
    stop("vent-blocked", 500, 160),
    stop("way-2-bubble", 560, 300),
    stop("way-5-island-edge", 760, 40, 2900),
    stop("blossom", 1000, 0, 2300),
    stop("flower-pond", 300, 160, 3000, 1.1),
    stop("flower-cave", 1100, 500, 2100, 1.2),
    stop("way-to-red-grass", 0, 100, 2900, 1.1),
    stop("vine-and-kimashi", 300, 120, 2900, 1.15),
    stop("trapdoor-and-creature", 600, 260, 2800, 1.1),
    stop("store-from-ladder", 700, 100, 2700, 1.2),
    stop("key-in-stove", 1000, 500, 2100, 1.2),
    // They stand inside the folded outcomes only.
    across("outcome-serene", "outcomes/serene-pass", 100, 1.1),
    across("outcome-mysterious", "outcomes/mysterious-small-creature", 200, 1.1),
    across("outcome-chaotic", "outcomes/chaotic-bones", 240, 1.1),
    across("outcome-crushing", "outcomes/crushed-store", 240, 1.15),
    across("outcome-violent", "outcomes/violent-deck", 200, 1.1),
    // The six questions on home.
    {
      name: "slat-regions",
      from: await still(13.5),
      part: { left: 0, top: 0, width: 1296, height: 2160 },
      widths: slat,
    },
    {
      name: "slat-settlements",
      from: pressShot("screenshot (15)"),
      part: { left: 0, top: 0, width: 648, height: 1080 },
      widths: slat,
    },
    {
      name: "slat-characters",
      from: pressShot("screenshot (6)"),
      part: { left: 420, top: 0, width: 648, height: 1080 },
      widths: slat,
    },
    {
      name: "slat-monsters",
      from: pressShot("screenshot (10)"),
      part: { left: 340, top: 0, width: 648, height: 1080 },
      widths: slat,
    },
    {
      name: "slat-spells",
      from: steamShot("3d147ad4"),
      part: { left: 1110, top: 0, width: 648, height: 1080 },
      widths: slat,
    },
    {
      name: "slat-skills",
      from: pressShot("screenshot (11)"),
      part: { left: 640, top: 0, width: 648, height: 1080 },
      widths: slat,
    },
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
  for (const { name, from, part, widths, quality = 50, light = 1, dark = 0 } of scenes)
    await write(sharp(from).flatten().extract(part).linear(light, dark), name, widths, quality);
}

async function drawParty() {
  const art = sharp(join(studio, "LogosAndBranding/LogosAndBranding/Key Art/keyart.jpg"));
  await write(
    art.clone().extract({ left: 0, top: 0, width: 1920, height: 960 }),
    "party-wide",
    [1280, 1920],
    52,
  );
  await write(
    art.clone().extract({ left: 60, top: 60, width: 1020, height: 1020 }),
    "party-tall",
    [640, 900],
    48,
  );
}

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
    .scene { width: 1200px; left: 0; top: -70px }
    .ground { position: absolute; inset: 420px 0 0; background: #220c10 }
    h1 { position: absolute; margin: 0; left: 262px; top: 440px; font: 700 96px/.9 D }
    h1 span { display: block; color: #ffc9a0 }
    .book { width: 178px; left: 56px; top: 436px }
  </style><img class="scene" src="${await url("harbor-wide-1920.avif", "image/avif")}"><div class="ground"></div>
  <h1>Ardenfall<span>Compendium</span></h1>
  <img class="book" src="${book}">`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: join(assets, "preview.jpg"), type: "jpeg", quality: 82 });
  await browser.close();
}

const drawings = {
  map: drawMap,
  panorama: drawPanorama,
  icons: drawIcons,
  harbor: drawHarbor,
  creature: drawCreature,
  scenes: drawScenes,
  party: drawParty,
  compendiums: drawCompendiums,
  mark: drawMark,
};
const unknown = wanted.filter((name) => name !== "preview" && !(name in drawings));
if (unknown.length > 0) throw new Error(`there is no picture "${unknown.join('", "')}"`);
const chosen = (name: string) => wanted.length === 0 || wanted.includes(name);
await Promise.all(Object.entries(drawings).map(([name, draw]) => chosen(name) && draw()));
// It is made of the others.
if (chosen("preview")) await drawPreview();
