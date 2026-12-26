// Draws the ground of an interior from the shapes of `pipeline/src/map/interiors.ts`. They stay sharp at every zoom.
import type { Layer } from "@deck.gl/core";
import { PathLayer, SolidPolygonLayer } from "@deck.gl/layers";
import type { Shapes } from "../../../../pipeline/src/map/interiors.ts";
import type { Line, Polygon } from "../../../../pipeline/src/map/outline.ts";
import type { Area } from "./area.ts";
import type { Colour } from "./layers.ts";

type Spot = [x: number, y: number];
interface Part {
  rings: Spot[][];
  colour: Colour;
}
interface Sheet {
  parts: Part[];
  unsure: Part[];
  stripes: Spot[][];
  feet: Part[];
  rims: Spot[][];
  hidden: Spot[][];
}

/** The lowest and the highest ground. What lies between has a colour between them. */
const [LOW, HIGH] = [[84, 52, 43] as const, [240, 212, 168] as const];
const SHADE: Colour = [44, 19, 25, 255];
const RIM: Colour = [255, 232, 196, 255];
/** The rim of a layer that is taken away. */
const GONE: Colour = [255, 232, 196, 110];
/** A dash of a hidden wall and the gap behind it, in metres. */
const [DASH, GAP] = [0.8, 0.6];

export interface Cave {
  /** The layers of an interior, without as many of the highest ones as `lifted` says. */
  layers: (lifted: number) => Layer[];
  /** Whether the floors show different ground at a spot. */
  isStack: (spot: { x: number; y: number }) => boolean;
  hasStacks: boolean;
}

/** `ring` is the colour of the rings around the parts in which the floors differ. */
export async function loadCave(url: string, { west, south }: Area, ring: Colour): Promise<Cave> {
  const answer = await fetch(url);
  if (!answer.ok) throw new Error(`${url} answers with ${answer.status}`);
  const { low, high, layers, stacks } = (await answer.json()) as Shapes;
  const rings = stacks.flatMap(({ x, z, radius }) => dashesOf(circleOf([x, z], radius)));
  const pathOf = (line: Line): Spot[] =>
    Array.from({ length: line.length / 2 }, (_, at) => [
      west + line[at * 2]! / 100,
      south + line[at * 2 + 1]! / 100,
    ]);
  const partsOf = (polygons: readonly Polygon[], colour: Colour): Part[] =>
    polygons.map((polygon) => ({ rings: polygon.map(pathOf), colour }));
  const sheets = layers.map(({ ground, steps, feet, unsure, stripes, rims, hidden }): Sheet => {
    const colourAt = (y: number): Colour => {
      const share = Math.max(0, Math.min(1, (y - low) / (high - low || 1)));
      const [red, green, blue] = LOW.map((from, at) => from + (HIGH[at]! - from) * share);
      return [red!, green!, blue!, 255];
    };
    const height = (at: number) => {
      const from = steps[at]!.from;
      return (from + (steps[at + 1]?.from ?? high)) / 2;
    };
    return {
      // All of the ground lies below its steps, so that nothing shines through between two of them.
      parts: [
        ...partsOf(ground, colourAt(height(Math.floor((steps.length - 1) / 2)))),
        ...steps.flatMap(({ polygons }, at) => partsOf(polygons, colourAt(height(at)))),
      ],
      unsure: partsOf(unsure, [24, 7, 10, 115]),
      stripes: stripes.map(pathOf),
      feet: partsOf(feet, [42, 16, 20, 140]),
      rims: rims.map(pathOf),
      hidden: hidden.map(pathOf).flatMap(dashesOf),
    };
  });
  const areas = (id: string, data: Part[]) =>
    new SolidPolygonLayer<Part>({
      id,
      data,
      getPolygon: ({ rings }) => rings,
      getFillColor: ({ colour }) => colour,
    });
  const lines = (id: string, data: Spot[][], colour: Colour, metres: number, pixels = 0) =>
    new PathLayer<Spot[]>({
      id,
      data,
      getPath: (path) => path,
      getColor: colour,
      getWidth: metres,
      widthUnits: "common",
      widthMinPixels: pixels,
      capRounded: true,
      jointRounded: true,
    });
  const drawn = (lifted: number) =>
    sheets
      .map((sheet, number) => ({ sheet, id: `${url} ${number}`, isGone: number < lifted }))
      .toReversed()
      .flatMap(({ sheet, id, isGone }) =>
        isGone
          ? [lines(`${id} gone`, sheet.rims, GONE, 0.12, 1)]
          : [
              lines(`${id} shade`, sheet.rims, SHADE, 1.4, 4),
              areas(`${id} ground`, sheet.parts),
              areas(`${id} unsure`, sheet.unsure),
              lines(`${id} stripes`, sheet.stripes, [24, 7, 10, 130], 0.5),
              areas(`${id} feet`, sheet.feet),
              lines(`${id} rims`, sheet.rims, RIM, 0.16, 1.25),
            ],
      )
      .concat(
        sheets.flatMap(({ hidden }, number) =>
          number > lifted ? [lines(`${url} ${number} hidden`, hidden, SHADE, 0.2, 1.5)] : [],
        ),
        lines(`${url} rings`, rings, ring, 0.3, 2.5),
      );
  return {
    layers: drawn,
    hasStacks: stacks.length > 0,
    isStack: ({ x, y }) =>
      stacks.some((stack) => Math.hypot(stack.x - x, stack.z - y) < stack.radius),
  };
}

const circleOf = ([x, y]: Spot, radius: number): Spot[] =>
  Array.from({ length: 73 }, (_, at) => {
    const turn = (at / 72) * 2 * Math.PI;
    return [x + radius * Math.cos(turn), y + radius * Math.sin(turn)];
  });

function dashesOf(path: Spot[]): Spot[][] {
  const dashes: Spot[][] = [];
  let [dash, left]: [Spot[] | undefined, number] = [[path[0]!], DASH];
  for (let at = 1; at < path.length; at++) {
    let from = path[at - 1]!;
    const to = path[at]!;
    for (let rest = Math.hypot(to[0] - from[0], to[1] - from[1]); rest > 0;) {
      const step = Math.min(rest, left);
      const share = step / rest;
      from = [from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share];
      dash?.push(from);
      rest -= step;
      left -= step;
      if (left > 1e-6) continue;
      if (dash) dashes.push(dash);
      [dash, left] = dash ? [undefined, GAP] : [[from], DASH];
    }
  }
  return dash && dash.length > 1 ? [...dashes, dash] : dashes;
}
