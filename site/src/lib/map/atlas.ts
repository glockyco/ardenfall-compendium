import type { Atlas } from "./layers.ts";

/** The width of a mark with its outline, in pixels. */
export const markSize = 30;

export interface MarkLook {
  id: string;
  colour: string;
  /** A path in a square of 16. */
  drawing: string;
}

/**
 * Draws the mark of each kind twice: as `<id>`, and as `<id>?` for what is unconfirmed, with a broken outline
 * and without a filling.
 */
export function drawMarks(looks: readonly MarkLook[], dark: string): Atlas {
  const sharpness = 3;
  const side = markSize * sharpness;
  const image = document.createElement("canvas");
  image.width = side * looks.length;
  image.height = side * 2;
  const pen = image.getContext("2d")!;
  const parts: Atlas["parts"] = {};
  for (const [column, { id, colour, drawing }] of looks.entries()) {
    for (const [row, sure] of [true, false].entries()) {
      const [x, y] = [column * side, row * side];
      parts[sure ? id : `${id}?`] = { x, y, width: side, height: side };
      pen.save();
      pen.translate(x + side / 2, y + side / 2);
      pen.scale(sharpness, sharpness);
      const circle = (radius: number) => {
        pen.beginPath();
        pen.arc(0, 0, radius, 0, 2 * Math.PI);
      };
      circle(markSize / 2);
      pen.fillStyle = dark;
      pen.fill();
      if (sure) {
        circle(markSize / 2 - 2);
        pen.fillStyle = colour;
        pen.fill();
      } else {
        circle(markSize / 2 - 3);
        pen.setLineDash([4, 3.2]);
        pen.lineWidth = 2;
        pen.strokeStyle = colour;
        pen.stroke();
      }
      pen.scale(1.05, 1.05);
      pen.translate(-8, -8);
      pen.fillStyle = sure ? dark : colour;
      pen.fill(new Path2D(drawing), "evenodd");
      pen.restore();
    }
  }
  return { image, sharpness, parts };
}

export interface NameLook {
  /** Of the letters, in pixels. */
  size: number;
  colour: string;
  /** The outline that sets the letters off from the ground. */
  dark: string;
  font: string;
}

/** Draws names once, so that the canvas shows them as sharp as the page would. */
export async function drawNames(names: readonly string[], look: NameLook): Promise<Atlas> {
  const { size, colour, dark, font } = look;
  await document.fonts.load(`700 ${size}px ${font}`);
  const sharpness = Math.min(3, Math.max(1, devicePixelRatio));
  const image = document.createElement("canvas");
  const pen = image.getContext("2d")!;
  const write = `700 ${size * sharpness}px ${font}`;
  pen.font = write;
  const outline = (size / 3.6) * sharpness;
  const height = Math.ceil((size * 1.35 + 5) * sharpness);
  const width = 2048;
  const parts: Atlas["parts"] = {};
  let [x, y] = [0, 0];
  for (const name of new Set(names)) {
    const wide = Math.ceil(pen.measureText(name).width + outline * 2);
    if (x + wide > width) [x, y] = [0, y + height];
    parts[name] = { x, y, width: wide, height };
    x += wide;
  }
  image.width = width;
  image.height = y + height;
  Object.assign(pen, { font: write, textBaseline: "middle", lineJoin: "round" });
  for (const [name, part] of Object.entries(parts)) {
    const at = [part.x + outline, part.y + height * 0.52] as const;
    pen.lineWidth = outline;
    pen.strokeStyle = dark;
    pen.strokeText(name, ...at);
    pen.fillStyle = colour;
    pen.fillText(name, ...at);
  }
  return { image, sharpness, parts };
}
