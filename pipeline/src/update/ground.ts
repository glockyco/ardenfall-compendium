import type { Position } from "../../../contract/generated/snapshot.ts";
import { type Point, area as sizeOf } from "../reach/shapes.ts";
import type { Finding } from "../snapshot/findings.ts";
import type { Judged } from "./classes.ts";
import { whereIs } from "./where.ts";

/** Pieces in squares of this size that touch count as one stretch of ground. In metres. */
const SQUARE = 25;
/** In square metres. */
const PIECE = 20;
/** Baking the mesh again moves its edges a bit. A stretch below this many square metres isn't a new region. */
const NOTABLE = 50;

interface Square {
  readonly mapId: string;
  readonly west: number;
  readonly south: number;
  size: number;
  /** The part of it that was there before and that nothing led to. */
  known: number;
  /** The middle of a piece. */
  readonly at: Point;
}

/** Ground that a player walks on now and couldn't before. */
export function openedGround(before: Judged, after: Judged): Finding[] {
  const findings: Finding[] = [];
  for (const { map } of after.loaded.snapshot.grounds) {
    const squares = new Map<string, Square>();
    for (const piece of finely(after.evidence.area.groundOf(map.id))) {
      const at = middleOf(piece);
      const was = before.evidence.area.stateOf(map.id, at);
      if (was === "walked") continue;
      const [west, south] = [Math.floor(at.x / SQUARE), Math.floor(at.z / SQUARE)];
      const key = `${west} ${south}`;
      const square = squares.get(key) ?? { mapId: map.id, west, south, size: 0, known: 0, at };
      squares.set(key, square);
      const size = sizeOf(piece);
      square.size += size;
      if (was === "separate") square.known += size;
    }
    let small = 0;
    for (const stretch of stretchesOf(squares)) {
      const size = stretch.reduce((sum, square) => sum + square.size, 0);
      if (size < NOTABLE) {
        small += size;
        continue;
      }
      const known = stretch.reduce((sum, square) => sum + square.known, 0);
      const [largest] = [...stretch].sort((a, b) => b.size - a.size);
      if (largest === undefined) continue;
      const cell = cellAt(after, map.id, largest.at);
      const position: Position = { map, cell, ...largest.at };
      const how =
        known < 1
          ? "There was no ground before"
          : `Of these, ${Math.round(known)} were there before, but nothing led to them`;
      findings.push({
        rule: "update ground opened",
        subject: `${map.id}\n${stretch
          .map(({ west, south }) => `${west} ${south}`)
          .sort()
          .join("\n")}`,
        message: `${Math.round(size)} square metres of ground opened ${whereIs(after.loaded, position)}. ${how}. Is this a part of the game that is ready?`,
      });
    }
    if (small >= NOTABLE)
      findings.push({
        rule: "update ground scattered",
        subject: `${map.id}\n${Math.round(small)}`,
        message: `${Math.round(small)} square metres opened in small pieces on the map ${map.id}. Was the ground only baked again?`,
      });
  }
  return findings;
}

/** Cells of interiors share a map, so the spot has to say which one it is in. */
function cellAt({ loaded }: Judged, mapId: string, { x, z }: { x: number; z: number }) {
  const map = loaded.rows.map.get(mapId);
  const cell = loaded.snapshot.cells.find(
    (one) =>
      map !== undefined &&
      one.map.id === mapId &&
      one.gridX === Math.floor(x / map.cellSize) - map.gridOffsetX &&
      one.gridY === Math.floor(z / map.cellSize) - map.gridOffsetY,
  );
  return cell === undefined ? null : ({ kind: "cell", id: cell.id } as const);
}

function* stretchesOf(squares: Map<string, Square>): Iterable<Square[]> {
  const open = new Map(squares);
  for (const [key, first] of squares) {
    if (!open.delete(key)) continue;
    const stretch = [first];
    // It also visits what is added while it is walked.
    for (const { west, south } of stretch) {
      for (const x of [-1, 0, 1]) {
        for (const z of [-1, 0, 1]) {
          const next = `${west + x} ${south + z}`;
          const square = open.get(next);
          if (square === undefined) continue;
          open.delete(next);
          stretch.push(square);
        }
      }
    }
    yield stretch;
  }
}

/** Cuts what is large into smaller pieces, because the middle of each speaks for the whole piece. */
function* finely(pieces: Iterable<readonly Point[]>): Iterable<readonly Point[]> {
  const open: (readonly Point[])[] = [];
  for (const piece of pieces) {
    open.push(piece);
    for (let next = open.pop(); next !== undefined; next = open.pop()) {
      const [a, b, c, ...others] = next;
      if (sizeOf(next) <= PIECE || a === undefined || b === undefined || c === undefined) {
        yield next;
      } else if (others.length > 0) open.push([a, b, c], [a, c, ...others]);
      else {
        // Across the longest side, so that no sliver comes out.
        const sides = [[a, b, c], [b, c, a], [c, a, b]] as const; // prettier-ignore
        const length = ([from, to]: (typeof sides)[number]) =>
          Math.hypot(from.x - to.x, from.z - to.z);
        const [from, to, across] = sides.reduce((most, side) =>
          length(side) > length(most) ? side : most,
        );
        const half = middleOf([from, to]);
        open.push([from, half, across], [half, to, across]);
      }
    }
  }
}

function middleOf(piece: readonly Point[]) {
  const mean = (read: (point: (typeof piece)[number]) => number) =>
    piece.reduce((sum, point) => sum + read(point), 0) / piece.length;
  return { x: mean(({ x }) => x), y: mean(({ y }) => y), z: mean(({ z }) => z) };
}
