import type { Position } from "../../../contract/generated/snapshot.ts";
import type { LoadedSnapshot } from "../snapshot/load.ts";

/** A spot in words for the person who decides, such as `at 12, 3, -40 near Westford`. */
export function whereIs({ snapshot, rows }: LoadedSnapshot, position: Position): string {
  const { map, cell, x, y, z } = position;
  const at = `at ${[x, y, z].map((metres) => Math.round(metres)).join(", ")}`;
  if (rows.map.get(map.id)?.doorName === null)
    return `${at} in ${rows.cell.get(cell?.id ?? "")?.name ?? `the interior ${cell?.id}`}`;
  let nearest: { readonly name: string; readonly far: number } | null = null;
  for (const { name, position: mark, volumes } of snapshot.places) {
    const [box] = volumes;
    const middle = mark ?? (box === undefined ? null : { x: box.centerX, z: box.centerZ });
    if (name === null || middle === null) continue;
    const far = Math.hypot(middle.x - x, middle.z - z);
    if (far < (nearest?.far ?? Infinity)) nearest = { name, far };
  }
  return nearest === null ? at : `${at} near ${nearest.name}`;
}
