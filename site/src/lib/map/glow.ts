import type { WorldMap } from "../../../../pipeline/src/map/world.ts";
import type { Area } from "./area.ts";
import type { Point } from "./camera.ts";
import { loadPicture } from "./layers.ts";

/** How far the glow reaches, and how many metres one of its pixels covers. */
const [REACH, COARSE] = [150, 12];

/**
 * Shallow water around the land, so that it doesn't float in plain darkness. It is made from the coarsest
 * tiles and so small that the graphics card smooths it.
 */
export async function glow(
  map: WorldMap,
  tileUrl: (tile: string) => string,
  colour: string,
): Promise<
  | {
      image: HTMLCanvasElement;
      area: Area;
      /** Whether the picture of the world shows ground at a spot. */
      isLand: (spot: Point) => boolean;
    }
  | undefined
> {
  const area = {
    west: map.west - REACH * 2,
    east: map.east + REACH * 2,
    south: map.south - REACH * 2,
    north: map.north + REACH * 2,
  };
  const sheet = () => {
    const canvas = document.createElement("canvas");
    canvas.width = Math.ceil((area.east - area.west) / COARSE);
    canvas.height = Math.ceil((area.north - area.south) / COARSE);
    return { canvas, pen: canvas.getContext("2d")! };
  };
  const land = sheet();
  const side = map.tileSize / 2 ** map.minZoom;
  try {
    await Promise.all(
      map.tiles
        .filter((tile) => tile.startsWith(`${map.minZoom}/`))
        .map(async (tile) => {
          const [, x, y] = tile.split("/").map(Number) as [number, number, number];
          const image = await loadPicture(tileUrl(tile));
          land.pen.drawImage(
            image,
            (x * side - area.west) / COARSE,
            (area.north - (y + 1) * side) / COARSE,
            side / COARSE,
            side / COARSE,
          );
        }),
    );
  } catch (error) {
    // The map is complete without it.
    console.error(error);
    return undefined;
  }
  const { width, height } = land.canvas;
  const pixels = land.pen.getImageData(0, 0, width, height).data;
  const isLand = ({ x, y }: Point) => {
    const [column, row] = [
      Math.floor((x - area.west) / COARSE),
      Math.floor((area.north - y) / COARSE),
    ];
    const isOut = column < 0 || row < 0 || column >= width || row >= height;
    return !isOut && pixels[(row * width + column) * 4 + 3]! > 127;
  };
  land.pen.globalCompositeOperation = "source-in";
  land.pen.fillStyle = colour;
  land.pen.fillRect(0, 0, land.canvas.width, land.canvas.height);

  const { canvas, pen } = sheet();
  const rings = 8;
  const turns = 20;
  pen.globalAlpha = 0.006;
  for (let ring = 1; ring <= rings; ring++)
    for (let turn = 0; turn < turns; turn++) {
      const angle = ((turn + ring / 2) / turns) * 2 * Math.PI;
      const far = (REACH / COARSE) * (ring / rings);
      pen.drawImage(land.canvas, Math.cos(angle) * far, Math.sin(angle) * far);
    }
  return { image: canvas, area, isLand };
}
