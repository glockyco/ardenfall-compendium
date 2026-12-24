import { items, places } from "./documents.server.ts";
import { iconUrl } from "./pictures.ts";
import type { Entry, SearchIndex } from "./search.ts";
import { easiest, idOf } from "./sources.ts";

/** Whether places have pages. Until then a result for a place is text without a link. */
const placePages = false;

export function searchIndex(): SearchIndex {
  const [kinds, icons]: [string[], string[]] = [[], []];
  const at = (list: string[], value: string) => {
    const index = list.indexOf(value);
    return index < 0 ? list.push(value) - 1 : index;
  };
  const entries: Entry[] = [];
  for (const { address, name, addition, type, icon, versions, alsoCalled } of items.values()) {
    const first = versions.find(({ sources }) => sources.length > 0);
    const others = versions
      .filter((version) => versions.length > 1 && version.name !== name)
      .map((version): [string, string, string] => [
        version.name,
        idOf(version),
        version.sources.length > 0 ? easiest(version.sources) : "",
      ]);
    const known = new Set([name, ...others.map(([other]) => other)]);
    for (const other of alsoCalled)
      if (!known.has(other)) others.push([other, "", first ? easiest(first.sources) : ""]);
    entries.push([
      `/items/${address}`,
      addition ? `${name} (${addition})` : name,
      at(kinds, type),
      icon ? at(icons, iconUrl(icon)) : -1,
      first ? easiest(first.sources) : "",
      others,
    ]);
  }
  const place = (name: string, address: string, kind: string, around: string) =>
    entries.push([placePages ? `/places/${address}` : null, name, at(kinds, kind), -1, around, []]);
  for (const { name, address, isRegion, region } of places.outdoors)
    place(name, address, isRegion ? "Region" : "Place", region ?? "");
  for (const { name, address, entrances } of places.interiors)
    place(name, address, "Interior", entrances[0] ? `Way in: ${entrances[0].place}` : "");
  return { kinds, icons, entries };
}
