// Writes the pictures in src/lib/assets. Run it only to change a crop or the edge of the map:
//
//   bun run --cwd site pictures <demo-release-dir> <creature-frame.png>
//
// The release is the last Demo release under pipeline/artifacts/releases, which Git ignores. The
// frame is second 64.6 of the Demo trailer on Steam (app 1837770), cut out with ffmpeg.
import { Database } from "bun:sqlite";
import { join } from "node:path";
import { chromium } from "@playwright/test";
import sharp, { type OverlayOptions } from "sharp";
import { mapImage } from "../src/lib/map/area.ts";
import { endings } from "../src/lib/guide/content.ts";

const [release, frame] = Bun.argv.slice(2);
if (!release || !frame) throw new Error("usage: pictures <demo-release-dir> <creature-frame.png>");
const assets = join(import.meta.dirname, "../src/lib/assets");

/** One tile of zoom level 2 covers a cell of 150 game units and is 512 pixels wide. */
const UNITS = 150;
const TILE = 512;
const scale = TILE / UNITS;

async function drawMap(releaseDir: string) {
  const db = new Database(join(releaseDir, "data.sqlite"), { readonly: true });
  const tiles = db.query<{ asset_hash: string }, [number, number]>(
    "select asset_hash from map_tiles where map_id = 'overworld' and zoom = 2 and tile_x = ? and tile_y = ?",
  );
  const left = Math.floor(mapImage.west / UNITS);
  const right = Math.ceil(mapImage.east / UNITS);
  const bottom = Math.floor(mapImage.south / UNITS);
  const top = Math.ceil(mapImage.north / UNITS);
  const parts: OverlayOptions[] = [];
  for (let x = left; x < right; x++) {
    for (let y = bottom; y < top; y++) {
      const tile = tiles.get(x, y);
      if (!tile) throw new Error(`the release has no map tile ${x},${y}`);
      parts.push({
        input: join(releaseDir, "assets", `${tile.asset_hash}.webp`),
        left: (x - left) * TILE,
        top: (top - 1 - y) * TILE,
      });
    }
  }
  const sheet = await sharp({
    create: {
      width: (right - left) * TILE,
      height: (top - bottom) * TILE,
      channels: 3,
      background: "#000",
    },
  })
    .composite(parts)
    .png()
    .toBuffer();

  const width = Math.round((mapImage.east - mapImage.west) * scale);
  const height = Math.round((mapImage.north - mapImage.south) * scale);
  // The capture has blurred ground, square cell edges and an unfinished sea outside the quest area.
  // The edge follows the finished ground and fades the rest out. Nothing is drawn over the terrain.
  const outline = (points: [number, number][]) =>
    points
      .map(([x, y]) => `${(x - mapImage.west) * scale},${(mapImage.north - y) * scale}`)
      .join(" ");
  const mask =
    Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
    <filter id="far" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="46"/></filter>
    <filter id="near" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="17"/></filter>
    <polygon points="${outline(surroundings)}" fill="#fff" fill-opacity=".42" filter="url(#far)"/>
    <polygon points="${outline(questGround)}" fill="#fff" filter="url(#near)"/>
  </svg>`);
  const cut = await sharp(sheet)
    .extract({
      left: Math.round((mapImage.west - left * UNITS) * scale),
      top: Math.round((top * UNITS - mapImage.north) * scale),
      width,
      height,
    })
    .modulate({ saturation: 1.12 })
    .linear(1.08, -8)
    .ensureAlpha()
    .composite([{ input: mask, blend: "dest-in" }])
    .png()
    .toBuffer();
  await sharp(cut).avif({ quality: 60, effort: 7 }).toFile(join(assets, "map.avif"));
}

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
  [-40, -1062],
  [-18, -1088],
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
/** Gekki's beach in the west and the harbour of Akaga in the east, shown dimly for orientation. */
const surroundings: [number, number][] = [
  [-420, -1070],
  [-330, -1050],
  [-300, -930],
  [-240, -905],
  [-150, -930],
  [-110, -1020],
  [-30, -1035],
  [40, -1010],
  [80, -1050],
  [70, -1120],
  [-10, -1150],
  [-120, -1180],
  [-230, -1205],
  [-330, -1160],
  [-420, -1160],
];

async function drawIcons() {
  for (const ending of endings) {
    const response = await fetch(
      `https://shared.akamai.steamstatic.com/community_assets/images/apps/1837770/${ending.steamIcon}.jpg`,
    );
    if (!response.ok) throw new Error(`Steam has no icon for ${ending.achievement}`);
    // The game's own frame around each icon is cut off, because the tile draws one.
    const picture = sharp(await response.arrayBuffer());
    const { width = 0 } = await picture.metadata();
    const edge = Math.round(width * 0.08);
    await picture
      .extract({ left: edge, top: edge, width: width - 2 * edge, height: width - 2 * edge })
      .resize(160)
      .webp({ quality: 80 })
      .toFile(join(assets, `icon-${ending.id}.webp`));
  }
}

async function drawCreature(source: string) {
  const picture = sharp(source);
  await picture
    .clone()
    .resize(1920)
    .webp({ quality: 74, effort: 6 })
    .toFile(join(assets, "creature-1920.webp"));
  // Phones get the middle of the frame, with the whole creature in it.
  await picture
    .clone()
    .extract({ left: 215, top: 60, width: 1130, height: 940 })
    .resize(860)
    .webp({ quality: 72, effort: 6 })
    .toFile(join(assets, "creature-phone.webp"));
}

/** The picture that chat apps and social sites show beside a link. */
async function drawPreview() {
  const url = async (path: string, type: string) =>
    `data:${type};base64,${Buffer.from(await Bun.file(join(assets, path)).arrayBuffer()).toString("base64")}`;
  const icons = await Promise.all(
    endings.map(
      async (ending) => `<img src="${await url(`icon-${ending.id}.webp`, "image/webp")}">`,
    ),
  );
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  await page.setContent(`<style>
    @font-face { font-family: A; src: url(${await url("../fonts/alegreya-sans-bold.woff2", "font/woff2")}) }
    body { margin: 0; height: 630px; color: #f4f0e4; font: 40px/1.1 A;
      background: linear-gradient(to top, #0f2529 26%, #0f252900 62%), url(${await url("creature-1920.webp", "image/webp")}) 50% 20% / cover }
    div { position: absolute; left: 56px; bottom: 44px }
    b { display: block; font: 76px/1.05 A } span { color: #ff8f73 }
    p { position: absolute; right: 56px; bottom: 48px; margin: 0; display: flex; gap: 10px }
    img { width: 76px; border-radius: 8px }
  </style><div><b>All five endings</b>Ardenfall <span>Compendium</span></div><p>${icons.join("")}</p>`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: join(assets, "preview.jpg"), type: "jpeg", quality: 82 });
  await browser.close();
}

await drawMap(release);
await drawIcons();
await drawCreature(frame);
await drawPreview();
