import { worldMap } from "#lib/full/documents.server.ts";
import { markRows, regions } from "#lib/full/marks.server.ts";
import { kinds } from "#lib/full/marks.ts";

/** The page holds the kinds that it opens with. `marks.json` holds the rest. */
export function load() {
  const all = markRows();
  const spots = (kind: string, isUnconfirmed: boolean) =>
    all
      .filter((row) => row.kind === kind && (row.unconfirmed !== undefined) === isUnconfirmed)
      .reduce((sum, { spots: own }) => sum + own.length, 0);
  return {
    world: worldMap,
    regions: regions(),
    rows: all.filter(
      ({ kind, unconfirmed }) => !unconfirmed && kinds.find(({ id }) => id === kind)?.first,
    ),
    counts: kinds.map(({ id }) => ({ id, sure: spots(id, false), unsure: spots(id, true) })),
    /** The map fills the window, so the page ends with it. */
    whole: true,
  };
}
