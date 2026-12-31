import sharp, { type OverlayOptions } from "sharp";
import { tilePath, worldMap } from "./documents.server.ts";

const { west, east, south, north, tileSize, minZoom, maxZoom, tiles } = worldMap;

/** The whole world as large as fits into the middle of a picture, from the tiles that are just sharp enough for it. */
export async function worldLayers(width: number, height: number): Promise<OverlayOptions[]> {
  const scale = Math.min(width / (east - west), height / (north - south));
  const zoom = Math.min(maxZoom, Math.max(minZoom, Math.ceil(Math.log2(scale))));
  const side = (tileSize / 2 ** zoom) * scale;
  const spots = tiles.flatMap((tile) => {
    const [level, x, y] = tile.split("/").map(Number) as [number, number, number];
    const left = Math.round(width / 2 - ((west + east) / 2) * scale + x * side);
    const top = Math.round(height / 2 + ((south + north) / 2) * scale - (y + 1) * side);
    const isSeen = left < width && top < height && left + side > 0 && top + side > 0;
    return level === zoom && isSeen ? [{ tile, left, top }] : [];
  });
  return Promise.all(
    spots.map(async ({ tile, left, top }) => ({
      input: await sharp(tilePath(tile)).resize(Math.ceil(side), Math.ceil(side)).png({ compressionLevel: 0 }).toBuffer(), // prettier-ignore
      left,
      top,
    })),
  );
}

/** The last one is as wide as the map on the home page of a phone with three pixels for each of the page's. */
const widths = [480, 720, 1040];
const [WIDTH, HEIGHT] = [widths.at(-1)!, Math.round((widths.at(-1)! * (north - south)) / (east - west))]; // prettier-ignore
const urlOf = (width: number) => `/tiles/world-${width}.avif`;
/** The world as one picture, which weighs much less than the tiles of the map. */
export const worldPicture = {
  src: urlOf(widths[1]!),
  srcset: widths.map((width) => `${urlOf(width)} ${width}w`).join(", "),
  width: WIDTH,
  height: HEIGHT,
};

let drawn: Promise<Buffer> | undefined;
export async function drawWorld(width: number): Promise<Buffer> {
  if (!widths.includes(width)) throw new Error(`no page shows the world ${width} px wide`);
  drawn ??= worldLayers(WIDTH, HEIGHT).then(
    (layers) =>
    sharp({ create: { width: WIDTH, height: HEIGHT, channels: 4, background: "#0000" } }).composite(layers).png({ compressionLevel: 0 }).toBuffer(), // prettier-ignore
  );
  return sharp(await drawn)
    .resize({ width })
    .avif({ quality: 50, effort: 2 })
    .toBuffer();
}
