import { itemAt, items, names } from "#lib/full/documents.server.ts";
import { iconUrl } from "#lib/full/pictures.ts";
import { best, groupOf, type Source } from "#lib/full/sources.ts";

export const entries = () => [...items.keys()].map((address) => ({ address }));

function count(sources: readonly Source[]) {
  const totals: Record<string, number> = {};
  for (const source of sources) {
    const group = groupOf(source);
    totals[group] = (totals[group] ?? 0) + 1;
  }
  return totals;
}

/** The page holds the best sources of each version. `sources.json` holds all of them. */
export function load({ params: { address } }: { params: { address: string } }) {
  const item = itemAt(address);
  const linked = new Set<string>();
  const collect = (value: unknown): void => {
    if (Array.isArray(value)) return value.forEach(collect);
    if (typeof value !== "object" || value === null) return;
    if ("address" in value && typeof value.address === "string") linked.add(value.address);
    // A place has an address too, among the places.
    for (const [key, part] of Object.entries(value)) if (key !== "place") collect(part);
  };
  const versions = item.versions.map((version) => ({
    ...version,
    sources: best(version.sources),
    total: version.sources.length,
    groups: count(version.sources),
  }));
  collect([versions, item.uses]);
  const icons: Record<string, string> = {};
  for (const other of linked) {
    const icon = itemAt(other).icon;
    if (icon) icons[other] = iconUrl(icon);
  }
  return {
    item: { ...item, versions },
    icons,
    names,
    credit: "The icons are from the game, and the map is captured in the Demo.",
  };
}
