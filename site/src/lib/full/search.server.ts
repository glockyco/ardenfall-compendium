import { castUrl, lookOf } from "./cast.server.ts";
import {
  creatures,
  factions,
  items,
  people,
  placeDocuments,
  spells,
  typeOf,
} from "./documents.server.ts";
import { factionUrl } from "./factionlinks.server.ts";
import type { Look } from "./photos.ts";
import { iconUrl } from "./pictures.ts";
import { quests } from "./questlinks.server.ts";
import type { Entry, SearchIndex } from "./search.ts";
import { lists } from "./searchlists.ts";
import { confirmed, easiest, easiestVersion, idOf, type Source } from "./sources.ts";

export function searchIndex(): SearchIndex {
  const kinds: string[] = [];
  const icons: Look[] = [];
  const at = <T extends Look>(list: T[], value: T) => {
    const index = list.indexOf(value);
    return index < 0 ? list.push(value) - 1 : index;
  };
  const entries: Entry[] = [];
  for (const item of items.values()) {
    const { address, name, addition, type, versions, alsoCalled } = item;
    const look = lookOf(address);
    const placeOf = (sources: readonly Source[]) =>
      confirmed(sources).length > 0 ? easiest(confirmed(sources)) : "Unconfirmed";
    const first = easiestVersion(item);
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
      look ? at(icons, look) : -1,
      placeOf(first?.sources ?? []),
      others,
    ]);
  }
  for (const place of placeDocuments.values()) {
    const { address, name, addition, type, region, ways, unconfirmed } = place;
    const [way] = type === "Interior" ? ways.filter(({ to }) => to.address !== address) : [];
    const around = addition
      ? addition.charAt(0).toUpperCase() + addition.slice(1)
      : way
        ? `Entrance: ${way.to.name}`
        : (region?.name ?? "");
    entries.push([
      `/places/${address}`,
      name,
      at(kinds, typeOf(place) ?? "Place"),
      -1,
      unconfirmed ? "Unconfirmed" : around,
      [],
    ]);
  }
  for (const { kind, address, name, places, unconfirmed } of [
    ...people.values(),
    ...creatures.values(),
  ]) {
    const [home, ...others] = places;
    // Someone without a page stands on that of their place.
    const url = castUrl({ kind, address, name }) ?? (home ? `/places/${home.place.address}` : null);
    const where = others.length > 2 ? `${places.length} places` : (home?.place.name ?? "");
    entries.push([
      url,
      name,
      at(kinds, kind === "person" ? "Person" : "Creature"),
      -1,
      unconfirmed ? "Unconfirmed" : where,
      [],
    ]);
  }
  for (const { address, name, starts, unconfirmed } of quests.values())
    entries.push([
      `/quests/${address}`,
      name,
      at(kinds, "Quest"),
      -1,
      unconfirmed ? "Unconfirmed" : (starts[0]?.place.name ?? ""),
      [],
    ]);
  for (const { address, name, addition, skill, icon, unconfirmed } of spells.values())
    entries.push([
      `/spells/${address}`,
      addition ? `${name} (${addition})` : name,
      at(kinds, "Spell"),
      icon ? at(icons, iconUrl(icon)) : -1,
      unconfirmed ? "Unconfirmed" : (skill ?? ""),
      [],
    ]);
  for (const { address, name, icon, home } of factions.values())
    entries.push([
      factionUrl(address),
      name,
      at(kinds, "Faction"),
      icon ? at(icons, iconUrl(icon)) : -1,
      home && home.name !== name ? home.name : "",
      [],
    ]);
  if (factions.size > 0)
    for (const { name, href } of lists) entries.push([href, name, at(kinds, "List"), -1, "", []]);
  return { kinds, icons, entries };
}
