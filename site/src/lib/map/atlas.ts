import type { Atlas } from "./layers.ts";

/** The width of a mark with its outline, in pixels. */
export const markSize = 30;

export interface MarkLook {
  id: string;
  /** What several of them are called. */
  title: string;
  colour: string;
  /** A path in a square of 16. */
  drawing: string;
}

/** Draws the pins of numbered steps, as they stand on the map beside a walkthrough. Each part has its number as name. */
export function drawPins(
  labels: readonly string[],
  { dark, colour }: Pick<NameLook, "dark" | "colour">,
): Atlas {
  // prettier-ignore
  const sharpness = 3;
  const height = markSize * sharpness;
  const image = document.createElement("canvas");
  const pen = image.getContext("2d")!;
  const font = `800 ${17 * sharpness}px "Alegreya Sans", sans-serif`;
  pen.font = font;
  const parts: Atlas["parts"] = {};
  let x = 0;
  for (const label of new Set(labels)) {
    const width = Math.max(height, Math.ceil(pen.measureText(label).width) + 16 * sharpness);
    parts[label] = { x, y: 0, width, height };
    x += width;
  }
  image.width = Math.max(1, x);
  image.height = height;
  Object.assign(pen, { font, textAlign: "center", textBaseline: "middle" });
  for (const [label, { x: left, width }] of Object.entries(parts)) {
    for (const [inset, fill] of [
      [0, dark],
      [2 * sharpness, colour],
    ] as const) {
      const [w, h] = [width - 2 * inset, height - 2 * inset];
      pen.beginPath();
      pen.roundRect(left + inset, inset, w, h, h / 2);
      pen.fillStyle = fill;
      pen.fill();
    }
    pen.fillStyle = dark;
    pen.fillText(label, left + width / 2, height * 0.54);
  }
  return { image, sharpness, parts };
}

/** What a mark says about its height: that other ground lies over it, or that the ground below it is taken away. */
export type Height = "below" | "above";
/** The part of the atlas for a mark. */
export const partOf = (kind: string, isUnconfirmed: boolean, height?: Height) =>
  [kind, isUnconfirmed ? "?" : "", height ? ` ${height}` : ""].join("");

/**
 * Draws the mark of each kind as `<id>`, and as `<id>?` for what is unconfirmed, with a broken outline and without a
 * filling. Both come again with an arrow down and up.
 */
export function drawMarks(looks: readonly MarkLook[], dark: string): Atlas {
  const sharpness = 3;
  const side = markSize * sharpness;
  const image = document.createElement("canvas");
  image.width = side * looks.length;
  image.height = side * 6;
  const pen = image.getContext("2d")!;
  const parts: Atlas["parts"] = {};
  for (const [column, { id, colour, drawing }] of looks.entries()) {
    const looks = ([undefined, "below", "above"] as const).flatMap((height) =>
      [true, false].map((sure) => ({ sure, height })),
    );
    for (const [row, { sure, height }] of looks.entries()) {
      const [x, y] = [column * side, row * side];
      parts[partOf(id, !sure, height)] = { x, y, width: side, height: side };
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
      if (height) drawArrow(pen, x, y, sharpness, height, dark);
    }
  }
  return { image, sharpness, parts };
}

/** A small arrow in the lower right corner of a mark. */
function drawArrow(
  pen: CanvasRenderingContext2D,
  x: number,
  y: number,
  sharpness: number,
  height: Height,
  dark: string,
) {
  pen.save();
  pen.translate(x + (markSize - 7.5) * sharpness, y + (markSize - 7.5) * sharpness);
  pen.scale(sharpness, height === "below" ? sharpness : -sharpness);
  pen.beginPath();
  pen.arc(0, 0, 7.5, 0, 2 * Math.PI);
  pen.fillStyle = dark;
  pen.fill();
  pen.fillStyle = "#fff1dd";
  pen.fill(new Path2D("M-1.4-4.8h2.8v4.2h3L0 4.900-4.400-.6h3z"));
  pen.restore();
}

/** The part of the atlas for a number beside a mark. */
export const countPart = (count: number) => (count > MOST ? `${MOST}+` : `${count}`);
const MOST = 99;

/** The part of the atlas for what the law forbids. */
export const CRIME = "crime";

/** Draws every number that can stand beside a mark, and the point for a crime. */
export function drawCounts({
  dark,
  colour,
  crime,
}: Pick<NameLook, "dark" | "colour"> & { crime: string }): Atlas {
  const sharpness = 3;
  const [height, room] = [18 * sharpness, 34 * sharpness];
  const image = document.createElement("canvas");
  const [across, texts] = [10, Array.from({ length: MOST + 1 }, (_, at) => countPart(at + 1))];
  image.width = room * across;
  image.height = height * (Math.ceil(texts.length / across) + 1);
  const pen = image.getContext("2d")!;
  const parts: Atlas["parts"] = {};
  for (const [at, text] of texts.entries()) {
    const [x, y] = [(at % across) * room, Math.floor(at / across) * height];
    const width = [18, 24, 32][text.length - 1]! * sharpness;
    parts[text] = { x, y, width, height };
    const round = (inset: number, fill: string) => {
      pen.beginPath();
      const [w, h] = [width - 2 * inset, height - 2 * inset];
      pen.roundRect(x + inset, y + inset, w, h, h / 2);
      pen.fillStyle = fill;
      pen.fill();
    };
    round(0, dark);
    round(1.5 * sharpness, colour);
    pen.fillStyle = dark;
    pen.font = `800 ${13 * sharpness}px "Alegreya Sans", sans-serif`;
    Object.assign(pen, { textAlign: "center", textBaseline: "middle" });
    pen.fillText(text, x + width / 2, y + height * 0.54);
  }
  const [size, y] = [13 * sharpness, image.height - height];
  parts[CRIME] = { x: 0, y, width: size, height: size };
  for (const [inset, fill] of [
    [0, dark],
    [2 * sharpness, crime],
  ] as const) {
    pen.beginPath();
    pen.arc(size / 2, y + size / 2, size / 2 - inset, 0, 2 * Math.PI);
    pen.fillStyle = fill;
    pen.fill();
  }
  return { image, sharpness, parts };
}

interface NameLook {
  /** Of the letters, in pixels. */
  size: number;
  colour: string;
  /** The outline that sets the letters off from the ground. */
  dark: string;
  font: string;
}

/** A name on two lines of about the same length, for a map that is narrower than all of it. One word stays whole. */
export function halved(name: string): string {
  const middle = name.length / 2;
  const [space] = [...name.matchAll(/ /g)]
    .map(({ index }) => index)
    .toSorted((a, b) => Math.abs(a - middle) - Math.abs(b - middle));
  return space === undefined ? name : `${name.slice(0, space)}\n${name.slice(space + 1)}`;
}

/** Draws names once, so that the canvas shows them as sharp as the page would. A name can have several lines. */
export async function drawNames(names: readonly string[], look: NameLook): Promise<Atlas> {
  const { size, colour, dark, font } = look;
  await document.fonts.load(`700 ${size}px ${font}`);
  const sharpness = Math.min(3, Math.max(1, devicePixelRatio));
  const image = document.createElement("canvas");
  const pen = image.getContext("2d")!;
  const write = `700 ${size * sharpness}px ${font}`;
  pen.font = write;
  const outline = (size / 3.6) * sharpness;
  const line = Math.ceil((size * 1.35 + 5) * sharpness);
  const height = line * Math.max(1, ...names.map((name) => name.split("\n").length));
  const width = 2048;
  const parts: Atlas["parts"] = {};
  let [x, y] = [0, 0];
  for (const name of new Set(names)) {
    const wide = Math.ceil(Math.max(...name.split("\n").map((own) => pen.measureText(own).width)) + outline * 2); // prettier-ignore
    if (x + wide > width) [x, y] = [0, y + height];
    parts[name] = { x, y, width: wide, height };
    x += wide;
  }
  image.width = width;
  image.height = y + height;
  Object.assign(pen, { font: write, textAlign: "center", textBaseline: "middle", lineJoin: "round", lineWidth: outline, strokeStyle: dark, fillStyle: colour }); // prettier-ignore
  for (const [name, part] of Object.entries(parts)) {
    const lines = name.split("\n");
    /** The lines stand closer than two names do. */
    const step = size * 1.1 * sharpness;
    const spots = lines.map((own, at) => [own, part.x + part.width / 2, part.y + height * (at === 0 && lines.length === 1 ? 0.52 : 0.5) + step * (at - (lines.length - 1) / 2)] as const); // prettier-ignore
    // The outline of one line must not cover the letters of another.
    for (const spot of spots) pen.strokeText(...spot);
    for (const spot of spots) pen.fillText(...spot);
  }
  return { image, sharpness, parts };
}
