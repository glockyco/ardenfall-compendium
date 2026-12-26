import { castUrl, lookOf } from "./cast.server.ts";
import { creation } from "./character/creation.server.ts";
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
import { character, isDemo } from "#lib/build.ts";
import { pages, rulesPath } from "#lib/site.ts";
import { lower } from "./words.ts";
import { photosOf } from "./photos.server.ts";
import { figureOf, viewOf, type Look } from "./photos.ts";
import { iconUrl } from "./pictures.ts";
import { kindsWith, listUrl } from "./kinds.ts";
import { quests, questLook } from "./questlinks.server.ts";
import { questUrl } from "./quests.server.ts";
import type { Entry, SearchIndex } from "./search.ts";
import {
  guideParts,
  itemWords,
  lists,
  pageWords,
  questList,
  restWords,
  rules,
  serviceWords,
  travelList,
} from "./searchlists.ts";
import { servicesOf } from "./services.server.ts";
import { confirmed, easiest, easiestOf, idOf, inside, type Source } from "./sources.ts";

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
      confirmed(sources).length > 0 ? inside(easiest(confirmed(sources))) : "Unconfirmed";
    const way = inside(easiestOf(item) ?? "Unconfirmed");
    const others = versions
      .filter((version) => versions.length > 1 && version.name !== name)
      .map((version): [string, string, string] => [
        version.name,
        idOf(version),
        placeOf(version.sources),
      ]);
    const known = new Set([name, ...others.map(([other]) => other)]);
    for (const other of alsoCalled) if (!known.has(other)) others.push([other, "", way]);
    entries.push([
      `/items/${address}`,
      addition ? `${name} (${addition})` : name,
      at(kinds, type),
      look ? at(icons, look) : -1,
      way,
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
    const view = viewOf(photosOf("place", address).scene);
    entries.push([
      `/places/${address}`,
      name,
      at(kinds, typeOf(place) ?? "Place"),
      view ? at(icons, view) : -1,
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
    const figure = figureOf(kind, photosOf(kind, address).cutout);
    entries.push([
      url,
      name,
      at(kinds, kind === "person" ? "Person" : "Creature"),
      figure ? at(icons, figure) : -1,
      unconfirmed ? "Unconfirmed" : where,
      [],
    ]);
  }
  for (const { name, starts, unconfirmed } of quests.values()) {
    const look = questLook(name);
    entries.push([
      questUrl(name) ?? null,
      name,
      at(kinds, "Quest"),
      look ? at(icons, look) : -1,
      unconfirmed ? "Unconfirmed" : (starts[0]?.place.name ?? ""),
      [],
    ]);
  }
  for (const { address, name, addition, skill, icon, unconfirmed } of spells.values())
    entries.push([
      `/spells/${address}`,
      addition ? `${name} (${addition})` : name,
      at(kinds, "Spell"),
      icon ? at(icons, iconUrl(icon)) : -1,
      unconfirmed ? "Unconfirmed" : (skill ?? ""),
      [],
    ]);
  for (const { address, name, icon } of creation.traits)
    entries.push([
      `/traits#${address}`,
      name,
      at(kinds, "Trait"),
      icon ? at(icons, iconUrl(icon)) : -1,
      "",
      [],
    ]);
  for (const { address, name } of creation.races)
    entries.push([`/races#${address}`, name, at(kinds, "Race"), -1, "", []]);
  for (const { address, name, icon, isAttribute } of character.stats)
    entries.push([
      `/character/${address}`,
      name,
      at(kinds, isAttribute ? "Attribute" : "Skill"),
      icon ? at(icons, iconUrl(icon)) : -1,
      "",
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
  // Both tell of the Demo.
  const hasRules = isDemo && pages.some((path: string) => path === rulesPath);
  for (const kind of kindsWith(kinds)) {
    const words = itemWords[kind.id] ?? "";
    entries.push([listUrl(kind), kind.title, at(kinds, "List of items"), -1, "", [], words]);
  }
  for (const { name, href, kind, words } of [
    ...(isDemo ? guideParts : []),
    ...(hasRules ? rules : []),
  ])
    // prettier-ignore
    entries.push([href, name, at(kinds, kind), -1, "", [], words]);
  // The Demo has nobody who takes a player elsewhere or trains one.
  const isServed = [...people.values()].some(({ rides, teaches }) => rides.length + teaches.length > 0); // prettier-ignore
  for (const { name, href, kind, words } of lists)
    if (isServed || href !== travelList) entries.push([href, name, at(kinds, kind), -1, "", [], words]); // prettier-ignore
  entries.push([questList.href, questList.name, at(kinds, questList.kind), -1, "", [], questList.words]); // prettier-ignore
  for (const person of people.values()) {
    const { name, address, services } = person;
    const url = castUrl({ kind: "person", name, address });
    const entry = entries.find((each) => url !== undefined && each[0] === url);
    if (!entry || services.length === 0) continue;
    entry[4] = [entry[4], ...servicesOf(person).map(({ brief }) => lower(brief))].join(", ");
    entry[6] = services.map(({ kind }) => serviceWords[kind]).join(" ");
  }
  // Someone who heals and the potion for it come before the food.
  for (const { address, type, versions, unconfirmed } of items.values()) {
    const isHealing = versions.some(({ facts }) => facts.effects.some(({ text }) => /^Restores \d+ Health\b/.test(text))); // prettier-ignore
    const entry = entries.find((each) => each[0] === `/items/${address}`);
    if (entry && isHealing && !unconfirmed && /^(?:Food|Potion)$/.test(type)) entry[6] = "heals";
    if (entry && versions.some(({ facts }) => /\bwhile Resting\b/.test(facts.description ?? ""))) entry[6] = restWords; // prettier-ignore
  }
  for (const [url, words] of Object.entries(pageWords)) {
    // A quest without a page of its own shares the address of whoever starts it.
    const entry = entries.find((each) => each[0] === url);
    if (entry) entry[6] = [entry[6], words].filter(Boolean).join(" ");
  }
  return { kinds, icons, entries };
}
