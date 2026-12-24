import { itemAt, items, names } from "#lib/full/documents.server.ts";
import { iconUrl } from "#lib/full/pictures.ts";
import { best, groupOf, type Source } from "#lib/full/sources.ts";

// The reader switches between versions, opens long lists and moves the map. Without scripts, every
// version stands on the page with its best sources and a link to all of them.
export const csr = true;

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
    Object.values(value).forEach(collect);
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
