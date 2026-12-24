import { items, places } from "./documents.server.ts";
import { iconUrl } from "./pictures.ts";
import type { Entry, SearchIndex } from "./search.ts";
import { confirmed, easiest, idOf, type Source } from "./sources.ts";

export function searchIndex(): SearchIndex {
  const [kinds, icons]: [string[], string[]] = [[], []];
  const at = (list: string[], value: string) => {
    const index = list.indexOf(value);
    return index < 0 ? list.push(value) - 1 : index;
  };
  const entries: Entry[] = [];
  for (const { address, name, addition, type, icon, versions, alsoCalled } of items.values()) {
    const placeOf = (sources: readonly Source[]) =>
      confirmed(sources).length > 0 ? easiest(confirmed(sources)) : "Unconfirmed";
    const first = versions.find(({ sources }) => confirmed(sources).length > 0);
    const others = versions
      .filter((version) => versions.length > 1 && version.name !== name)
      .map((version): [string, string, string] => [
        version.name,
        idOf(version),
        placeOf(version.sources),
      ]);
    const known = new Set([name, ...others.map(([other]) => other)]);
    for (const other of alsoCalled)
      if (!known.has(other)) others.push([other, "", placeOf(first?.sources ?? [])]);
    entries.push([
      `/items/${address}`,
      addition ? `${name} (${addition})` : name,
      at(kinds, type),
      icon ? at(icons, iconUrl(icon)) : -1,
      placeOf(first?.sources ?? []),
      others,
    ]);
  }
  /** A place has no page of its own yet and opens on the map. */
  const place = (on: string, name: string, kind: string, around: string) =>
    entries.push([`/map?${on}`, name, at(kinds, kind), -1, around, []]);
  for (const { name, address, isRegion, region, centre, unconfirmed } of places.outdoors)
    place(
      // A region has no mark, only a name on the ground.
      isRegion
        ? `at=${Math.round(centre.x)},${Math.round(centre.z)},0.3`
        : `mark=places/${address}`,
      name,
      isRegion ? "Region" : "Place",
      unconfirmed ? "Unconfirmed" : (region ?? ""),
    );
  for (const { name, address, entrances } of places.interiors)
    place(
      `mark=interiors/${address}`,
      name,
      "Interior",
      entrances[0] ? `Way in: ${entrances[0].place}` : "",
    );
  return { kinds, icons, entries };
}
