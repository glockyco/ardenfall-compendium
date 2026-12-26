import type { Game } from "../../../pipeline/src/snapshot/identity";
import { isRecord, requireNumber, requireString } from "../values";

/** Something above the ground that the map has to show, such as an arch or the roof of a cave. */
export interface HiddenObject {
  /** A part of the object's name. */
  name: string;
  /** West, east, south and north of the area that holds its middle. Null for everywhere. */
  within: readonly [number, number, number, number] | null;
  /** Something by which a player finds the way, such as a great root. The map still hints at it. */
  landmark: boolean;
}

/** How to draw a map from above. All cells of one map share it. */
export interface MapLook {
  /** The id of the map, such as `overworld`. */
  map: string;
  pixelsPerMetre: number;
  hour: number;
  /** The asset name of a weather, or `clear` for the clear one of the region where the game starts. */
  weather: string;
  /** In stops, in place of the exposure that the game would choose for each picture. */
  exposure: number;
  /** Whether each cell also gets a picture with the trees, which the others leave out. */
  trees: boolean;
  hide: readonly HiddenObject[];
}

export interface Cell {
  readonly x: number;
  readonly y: number;
}

export interface MapPlan {
  game: Game;
  look: MapLook;
  cells: Cell[];
}

/** Reads a plan and refuses whatever it doesn't know, because a misspelled setting would go unnoticed. */
export function parseMapPlan(value: unknown): MapPlan {
  const plan = record(value, "The plan");
  onlyKeys(
    plan,
    ["game", "map", "cells", "pixelsPerMetre", "hour", "weather", "exposure", "trees", "hide"],
    "The plan",
  );
  if (plan.game !== "demo" && plan.game !== "main")
    throw new Error('The plan needs "game" with "demo" or "main".');
  if (typeof plan.trees !== "boolean") throw new Error("trees must be true or false.");
  const [west, east, south, north] = area(plan.cells, "cells");
  const cells: Cell[] = [];
  for (let y = south; y <= north; y++) for (let x = west; x <= east; x++) cells.push({ x, y });
  return {
    game: plan.game,
    look: {
      map: requireString(plan.map, "map"),
      pixelsPerMetre: requireNumber(plan.pixelsPerMetre, "pixelsPerMetre"),
      hour: requireNumber(plan.hour, "hour"),
      weather: requireString(plan.weather, "weather"),
      exposure: requireNumber(plan.exposure, "exposure"),
      trees: plan.trees,
      hide: array(plan.hide, "hide").map((entry) => {
        const found = record(entry, "An entry of hide");
        onlyKeys(found, ["name", "within", "landmark"], "An entry of hide");
        if (found.landmark !== undefined && found.landmark !== true)
          throw new Error("landmark can only be true.");
        const name = requireString(found.name, "The name of a hidden object");
        return {
          name,
          within: found.within === undefined ? null : area(found.within, name),
          landmark: found.landmark === true,
        };
      }),
    },
    cells,
  };
}

/** The cells with these names, such as `-3.-8`. All without names. */
export function chosenCells(cells: readonly Cell[], names: readonly string[]): Cell[] {
  if (names.length === 0) return [...cells];
  const missing = names.filter((name) => !cells.some((cell) => nameOf(cell) === name));
  if (missing.length > 0) throw new Error(`The plan has no cell ${missing.join(", ")}.`);
  return cells.filter((cell) => names.includes(nameOf(cell)));
}

export function nameOf({ x, y }: Cell): string {
  return `${x}.${y}`;
}

function area(value: unknown, label: string): [number, number, number, number] {
  const [west, east, south, north, ...more] = array(value, label).map((entry) =>
    requireNumber(entry, label),
  );
  if (north === undefined || more.length > 0 || west! > east! || south! > north)
    throw new Error(`${label} must be four numbers: west, east, south and north.`);
  return [west!, east!, south!, north];
}

function array(value: unknown, label: string): unknown[] {
  if (!Array.isArray(value)) throw new Error(`${label} must be a list.`);
  return value as unknown[];
}

function record(value: unknown, label: string): Record<string, unknown> {
  if (!isRecord(value)) throw new Error(`${label} must be an object.`);
  return value;
}

function onlyKeys(value: Record<string, unknown>, known: readonly string[], label: string): void {
  const unknown = Object.keys(value).filter((key) => !known.includes(key));
  if (unknown.length > 0) throw new Error(`${label} has unknown settings: ${unknown.join(", ")}.`);
}
