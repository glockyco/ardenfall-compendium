import { itemAt, items, names } from "#lib/full/documents.server.ts";
import { iconUrl } from "#lib/full/pictures.ts";
import { best, confirmed, groupOf, type Source } from "#lib/full/sources.ts";

export const entries = () => [...items.keys()].map((address) => ({ address }));

function count(sources: readonly Source[]) {
  const totals: Record<string, number> = {};
  for (const source of sources) {
    const group = groupOf(source);
    totals[group] = (totals[group] ?? 0) + 1;
  }
  return totals;
}

/** What leads to a place, a person, a creature or a spell. Each of them has its addresses among its own. */
const elsewhere = new Set(["place", "page", "spells"]);

/**
 * The page holds the best sources of each version and counts the unconfirmed ones. `sources.json` holds all
 * of them.
 */
export function load({ params: { address } }: { params: { address: string } }) {
  const item = itemAt(address);
  const linked = new Set<string>();
  const collect = (value: unknown): void => {
    if (Array.isArray(value)) return value.forEach(collect);
    if (typeof value !== "object" || value === null) return;
    if ("address" in value && typeof value.address === "string") linked.add(value.address);
    for (const [key, part] of Object.entries(value)) if (!elsewhere.has(key)) collect(part);
  };
  const versions = item.versions.map((version) => ({
    ...version,
    sources: best(confirmed(version.sources)),
    total: confirmed(version.sources).length,
    unconfirmedTotal: version.sources.length - confirmed(version.sources).length,
    groups: count(confirmed(version.sources)),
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
    credit: "Icons and map: from the game.",
  };
}
