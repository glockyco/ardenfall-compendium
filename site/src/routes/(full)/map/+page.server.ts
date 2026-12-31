import { worldMap } from "#lib/full/documents.server.ts";
import { markRows, regions } from "#lib/full/marks.server.ts";
import { kinds } from "#lib/full/marks.ts";

/** The page holds the kinds that it opens with. `marks.json` holds the rest. */
export function load() {
  const all = markRows();
  const present = new Set(all.map(({ kind }) => kind));
  return {
    world: worldMap,
    regions: regions(),
    rows: all.filter(({ kind }) => kinds.find(({ id }) => id === kind)?.first),
    /** The kinds that have a mark on it. */
    present: kinds.flatMap(({ id }) => (present.has(id) ? [id] : [])),
    /** The map fills the window, so the page ends with it. */
    whole: true,
  };
}
