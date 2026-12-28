import { isFloating } from "../../../../pipeline/src/publish/at-place.ts";
import { itemUrl } from "./itemlinks.server.ts";
import type {
  LockCondition,
  PersonDocument,
  PlaceDocument,
  Spot,
} from "../../../../pipeline/src/publish/document.ts";
import { grouped } from "../../../../pipeline/src/publish/numbers.ts";
import { isDemo } from "#lib/build.ts";
import { guidePath } from "#lib/site.ts";
import { cavernPath, islandsPath } from "#lib/guide/islands.ts";
import { aboutIslands, cavern, endings, islands, order, type PlaceText } from "../guide/places.ts"; // prettier-ignore
import { castUrl, faceOf, isCutout, isSure, lookOf } from "./cast.server.ts";
import type { CardItem } from "./cards.ts";
import { doingOf, hoursAt, seenDoing } from "./days.server.ts";
import {
  creatures,
  interiorMaps,
  items,
  people,
  placeDocuments,
  questUrl,
} from "./documents.server.ts";
import type { Fact } from "./facts.ts";
import { linked, type Piece } from "./links.ts";
import { conditionText, peopleNamed, questNamed } from "./named.server.ts";
import { namedPhoto, photosOf } from "./photos.server.ts";
import { figureOf, type Photo } from "./photos.ts";
import { isInside, textAbout } from "./houses.server.ts";
import { onDrawing } from "./insides.server.ts";
import type { PlaceRow, PlaceCard, PocketRow, RowSpot } from "./rows.ts";
import { countedName, inOrder, isDull, isOwned, listed, type Stash, stashesIn, worthOfAll } from "./stashes.server.ts"; // prettier-ignore
import { servicesOf, withQuests } from "./services.server.ts";
import { questLook } from "./questlinks.server.ts";
import { fineFor, pocketOf } from "./thefts.server.ts";
import { money, range, wares } from "./sources.ts";
import { isPlaceName, isPlain, lower, several } from "./words.ts";

/** The names that a written text can hold. */
const namesHere = [
  ...(isDemo ? endings.map(([, name, id]) => ({ name, href: `${guidePath}#${id}` })) : []),
  ...(isDemo ? [{ name: "floating islands", href: islandsPath }] : []),
  ...[...creatures.values()].map(({ name, address }) => ({ name, href: `/creatures/${address}` })),
  ...[...placeDocuments.values()].map(({ name, address }) => ({
    name,
    href: `/places/${address}`,
  })),
  ...[...people.values()].flatMap(({ name, address }) => {
    const href = castUrl({ kind: "person", name, address });
    return href ? [{ name, href }] : [];
  }),
];
const questNames = () => ["Between a rock and a hard place", "A Lantern for the Sea"].flatMap(questNamed); // prettier-ignore
/** A written sentence with links to what it names, but not to its own page. */
export const written = (text: string, own?: string): Piece[] =>
  linked(text, [
    ...namesHere.filter(({ href }) => href !== own),
    ...questNames(),
    ...[...items.values()].filter(({ name }) => text.includes(name)).map(({ name, address }) => ({ name, href: `/items/${address}` })), // prettier-ignore
  ]);
const isAloft = (where: string | null) => isFloating(where ?? "");

// How strong a player has to be.

interface Beast {
  address: string;
  name: string;
  count: number;
  from: number;
  to: number;
  health: number;
  hit: number;
  spots: Spot[];
  /** How to get to those that nobody reaches by walking, and how many of them there are. */
  ways: { text: string; count: number }[];
}
/** The creatures of a place with the numbers that they have there, the strongest first. */
export function beastsIn(
  place: PlaceDocument,
  isHere = (where: string | null) => !isAloft(where),
): Beast[] {
  const rows = place.creatures.filter((row) => isHere(row.where) && row.page && isSure(row) && !/^Tamed? /.test(row.name)); // prettier-ignore
  return [...Map.groupBy(rows, ({ page }) => page!.address)]
    .map(([address, same]) => {
      const [from, to] = [Math.min(...same.map(({ level }) => level.from)), Math.max(...same.map(({ level }) => level.to))]; // prettier-ignore
      const labels = new Set(same.flatMap((row) => row.forms));
      const forms = creatures.get(address)!.forms.filter(({ label }) => labels.has(label));
      const hits = forms.flatMap(({ attacks }) => attacks.map(({ damage }) => damage ?? 0));
      return {
        address,
        name: same[0]!.name,
        count: same.reduce((sum, { most }) => sum + most, 0),
        from,
        to,
        health: Math.max(...forms.map(({ health }) => health)),
        hit: Math.round(Math.max(0, ...hits)),
        spots: same.flatMap(({ spots }) => spots),
        ways: same.flatMap(({ conditions, most }) => conditions.flatMap(({ kind, text }) => (kind === "way" ? [{ text, count: most }] : []))), // prettier-ignore
      };
    })
    .toSorted((a, b) => b.health - a.health);
}
/** The lowest and the highest level of several kinds. */
const levelsAmong = (beasts: readonly { from: number; to: number }[]) => ({
  from: Math.min(...beasts.map(({ from }) => from)),
  to: Math.max(...beasts.map(({ to }) => to)),
});
/** `Level 1 to 3`, the one thing by which a player compares places. Nothing where no creature is. */
function levelIn(
  place: PlaceDocument,
  isHere: (where: string | null) => boolean,
): { line?: string } {
  const beasts = beastsIn(place, isHere);
  if (beasts.length === 0) return {};
  return {
    line: `Level ${range(levelsAmong(beasts))}`,
  };
}
const toBeast = ({ name, address }: Beast): Piece[] => [
  { text: name, href: `/creatures/${address}` },
];
/** What a player compares with their own character before they go in. */
export function strengthFacts(beasts: readonly Beast[]): Fact[] {
  if (beasts.length === 0) return [{ label: "Creatures", value: "None", isNone: true }];
  const count = beasts.reduce((sum, beast) => sum + beast.count, 0);
  const hardest = beasts.toSorted((a, b) => b.hit - a.hit)[0]!;
  const levels = range(levelsAmong(beasts));
  return [
    { label: "Creatures", value: `${count}, level ${levels}` },
    { label: "Hardest hit", value: toBeast(hardest), note: `${hardest.hit} damage` },
  ];
}

const spotsOn = (address: string, spots: readonly Spot[]): RowSpot[] =>
  interiorMaps.has(address)
    ? spots
        .filter(({ map }) => map === "interior")
        .map((spot) => ({ ...onDrawing(address, spot), inside: address }))
    : spots.filter(({ map }) => map === "world");

/** `For one of them: fly up with 2 Potions of Standard Levitation.`, or the sentence alone when it holds for all. */
const wayTo = ({ ways, count: all }: Beast): string =>
  ways.map(({ text, count }) => (count === all ? text : `For ${count === 1 ? "one" : count} of them: ${lower(text)}`)).join(" "); // prettier-ignore

const beastCard = (address: string, beast: Beast, id: string, isMixed: boolean): PlaceCard => {
  const picture = faceOf("creature", beast.address);
  const way = wayTo(beast);
  return {
    id,
    kind: "creatures",
    name: beast.count > 1 ? `${beast.name} (${beast.count})` : beast.name,
    href: `/creatures/${beast.address}`,
    line: `${isMixed ? `Level ${range(beast)}, ` : ""}${grouped(beast.health)} health`,
    ...(way ? { when: way } : {}),
    ...(picture ? { picture, isCutout: isCutout("creature", beast.address) } : {}),
    spots: spotsOn(address, beast.spots),
  };
};

// What a player takes home.

const lockOf = ({ conditions }: Pick<Stash, "conditions">) =>
  conditions.find((condition) => condition.kind === "locked");
const hoursOf = ({ conditions }: Stash) =>
  conditions.flatMap((one) => (one.kind === "appears" ? (one.hours ?? []) : []))[0];
/** `Locked, Easy` for a lock that a lockpick opens. */
const lockTag = ({ level }: LockCondition) => (level === null ? "Locked" : `Locked, ${level}`);
/** The lock and the hours, which decide whether a player gets it now. */
function tagsOf(stash: Stash): NonNullable<PlaceRow["tags"]> {
  const [lock, hours] = [lockOf(stash), hoursOf(stash)];
  return [
    ...(hours ? [{ text: `Only from ${hours}` }] : []),
    ...(lock ? [{ text: lockTag(lock) }] : []), // prettier-ignore
  ];
}
const an = (name: string) => `${/^[aeiou]/i.test(name) ? "an" : "a"} ${name}`;
/** Where something lies, when no text says it better. */
function whereIn({ kind, from }: Stash): string {
  if (from === null) return "On the ground";
  if (kind === "creature") return `Dropped by the ${from}`;
  return `${kind === "container" ? "In" : "On"} ${isPlain(from) ? an(lower(from)) : an(from)}`;
}
/** A stash as a row: the best of it, what else is there and where. */
function stashRow(address: string, stash: Stash, id: string, where?: string): PlaceRow {
  const [best, ...rest] = stash.things;
  const others = rest.filter((thing) => !isDull(thing));
  const place = where ?? whereIn(stash);
  const named = stash.page ? [{ name: stash.from!, href: castUrl(stash.page) ?? "" }].filter(({ href }) => href) : []; // prettier-ignore
  return {
    id,
    kind: { container: "containers", body: "containers", creature: "creatures", person: "people" }[stash.kind as string] ?? "finds", // prettier-ignore
    name: countedName(best!),
    href: best!.href,
    ...(best!.look ? { look: best!.look } : {}),
    lines: [
      ...(best!.does ? [[{ text: best!.does }]] : []),
      ...(others.length > 0 ? [[{ text: "Also " }, ...listed(others)]] : []),
      linked(`${place}.`, [...named, ...namesHere, ...questNames()]),
    ],
    tags: tagsOf(stash),
    spots: spotsOn(address, [stash.spot]),
  };
}
/** So far from a spot of the text something can lie and still belong to it, in metres. */
const CLOSE = 6.5;
/** What lies at each spot of a text. Something between two spots belongs to the nearer one. */
function byKey(stashes: readonly Stash[], keys: readonly string[]): Map<string, Stash[]> {
  const spots = keys.map((key) => ({ key, at: key.split(",").map(Number) as [number, number] }));
  const away = ({ spot }: Stash, [x, z]: [number, number]) => Math.hypot(spot.x - x, spot.z - z);
  const found = new Map<string, Stash[]>();
  for (const stash of stashes) {
    const [near] = spots.toSorted((a, b) => away(stash, a.at) - away(stash, b.at));
    if (near && away(stash, near.at) < CLOSE) found.set(near.key, [...(found.get(near.key) ?? []), stash]); // prettier-ignore
  }
  return found;
}
function joined([first, ...others]: readonly Stash[]): Stash {
  const things = [first!, ...others].flatMap((stash) => stash.things).map((thing) => ({ ...thing })); // prettier-ignore
  const same = [...Map.groupBy(things, ({ name }) => name).values()].map((all) => ({
    ...all[0]!,
    from: all.reduce((sum, { from }) => sum + from, 0),
    to: all.reduce((sum, { to }) => sum + to, 0),
  }));
  return {
    ...first!,
    things: inOrder(same),
    conditions: [first!, ...others].flatMap(({ conditions }) => conditions),
  };
}
/** So many finds stand on the page of a place whose text names none. */
const MOST_LOOT = 12;
/** What lies in a place for the taking: in the order of its text, or the most valuable first. */
export function lootOf(place: PlaceDocument): PlaceRow[] {
  const { address } = place;
  const all = stashesIn(address).filter(
    (stash) => stash.kind !== "person" && !isOwned(stash) && isPlaceName(stash.where),
  );
  const spots = Object.entries(textAbout(address)?.spots ?? {});
  if (spots.length > 0) {
    const everyone = stashesIn(address).filter(({ kind }) => kind === "person");
    const found = byKey(
      [...all, ...everyone],
      spots.map(([key]) => key),
    );
    return spots.map(([key, where], at) => {
      const near = found.get(key) ?? [];
      // What a creature drops counts only where nothing lies beside it.
      const lying = near.filter(({ kind }) => kind !== "creature");
      const own = lying.length > 0 ? lying : near;
      if (own.length === 0) throw new Error(`nothing lies at ${key} in ${place.name}`);
      return stashRow(address, joined(own), `loot-${at}`, where);
    });
  }
  return all
    .filter(({ kind }) => kind !== "creature")
    .filter((stash) => worthOfAll(stash) >= 20)
    .toSorted((a, b) => worthOfAll(b) - worthOfAll(a))
    .slice(0, MOST_LOOT)
    .map((stash, at) => stashRow(address, joined([stash]), `loot-${at}`));
}

/** The one thing worth going for in a room behind a door. */
export function roomRow(
  { address, name }: PlaceDocument,
  { id, spot, line }: NonNullable<PlaceText["room"]>,
): PlaceRow {
  const own = byKey(stashesIn(address), [spot]).get(spot);
  if (!own) throw new Error(`nothing lies at ${spot} in ${name}`);
  return stashRow(address, joined(own), `${id}-row`, line);
}

// A village.

const personOf = (address: string) => {
  const person = people.get(address);
  if (!person) throw new Error(`there is nobody "${address}"`);
  const link = { kind: "person" as const, name: person.name, address };
  const look = figureOf("person", photosOf("person", address).cutout);
  return { person, href: castUrl(link), ...(look ? { look } : {}) };
};
const clock = (hour: number) => `${hour % 24}:00`;
/** The parts of the day in a village: when most people change what they do. */
const DAY = [6, 12, 18, 0] as const;
export interface DayPart {
  id: string;
  title: string;
  rows: PlaceRow[];
}
/** Where someone is by day, for a mark that a player can walk to. */
function bySpot(address: string): RowSpot[] {
  const person = people.get(address);
  const part = person?.day?.parts.find(({ from, to }) => from <= 9 && to > 9);
  const spots = part?.spot ? [part.spot] : (person?.places.filter(isSure).flatMap((home) => home.spots) ?? []); // prettier-ignore
  return spots.map((spot) => ({ ...spot, who: address }));
}
/** Such as `Kneels in front of his house`: by day, or all day long. */
const whereabouts = (address: string) => seenDoing(address, 6) ?? seenDoing(address, 0);

/** The quests that start here, with who to talk to and where they are. */
export function startsIn(place: PlaceDocument): PlaceRow[] {
  const said = textAbout(place.address)?.quests ?? {};
  const rank = Object.keys(said);
  return place.quests
    .filter(isSure)
    .toSorted((a, b) => rank.indexOf(a.quest) - rank.indexOf(b.quest))
    .map(({ quest, from, page }): PlaceRow => {
      const href = questUrl(quest);
      const look = questLook(quest, `/places/${place.address}`);
      const hours = page && hoursAt(page.address);
      const text = said[quest]?.replace("{hours}", hours ?? "") ?? (from ? `Talk to ${from}${hours ? ` from ${hours}` : ""}.` : ""); // prettier-ignore
      return {
        id: `quest-${quest}`,
        kind: "quests",
        name: quest,
        ...(href ? { href } : {}),
        ...(look ? { look } : {}),
        lines: text ? [linked(text, from ? peopleNamed([from]) : [])] : [],
        spots: page ? bySpot(page.address) : [],
      };
    });
}
/** What someone sells or does for a player, without where they are. `who` is the address of their page. */
interface Offer extends PlaceRow {
  who: string | null;
}
function offersIn(place: PlaceDocument): Offer[] {
  const shops = place.shops.filter(isSure).map(({ merchant, page, sells, conditions }): Offer => {
    const own = page && personOf(page.address);
    const hours = page && hoursAt(page.address);
    const pays = own?.person.buys;
    const special = page && textAbout(place.address)?.goods?.[page.address];
    if (special && !own!.person.sells.some(({ item }) => item.address === special)) throw new Error(`${merchant} doesn't sell ${special}`); // prettier-ignore
    const goods = [...(special ? [several(items.get(special)!.name)] : []), lower(wares(sells))].join(", "); // prettier-ignore
    return {
      who: page?.address ?? null,
      id: `shop-${merchant}`,
      kind: "shops",
      name: merchant,
      ...(own?.href ? { href: own.href } : {}),
      ...(own?.look ? { look: own.look } : {}),
      ...(hours ? { value: hours } : {}),
      lines: [
        [{ text: `Sells ${goods}.` }],
        ...conditions.filter(({ kind }) => kind === "later" || kind === "quest").map((each) => conditionText(each)), // prettier-ignore
        ...(pays?.takesStolen ? [[{ text: "Buys stolen things too." }]] : []),
      ],
      spots: page && hours ? bySpot(page.address) : place.shops.find((shop) => shop.merchant === merchant)!.spots.map((spot) => ({ ...spot })), // prettier-ignore
    };
  });
  const services = place.people.filter(isSure).flatMap(({ page }): Offer[] => {
    if (!page) return [];
    const { person, href, look } = personOf(page.address);
    return servicesOf(person).map(({ title, price, terms }, at) => {
      return {
        who: page.address,
        id: `service-${page.address}-${at}`,
        kind: "people",
        name: page.name,
        ...(href ? { href } : {}),
        ...(look ? { look } : {}),
        ...(price ? { value: price, unit: money } : {}),
        lines: [[{ text: `${title}.` }], ...terms],
        spots: bySpot(page.address),
      };
    });
  });
  const storage = place.containers.filter(({ name }) => /^Public /.test(name)).map(({ name, spots }): Offer => ({ who: null, id: "storage", kind: "containers", name, lines: [[{ text: "You can store your own items here." }]], spots: [...spots] })); // prettier-ignore
  // Few players have a bounty to pay.
  const priced = services.toSorted((a, b) => Number(b.value !== undefined) - Number(a.value !== undefined)); // prettier-ignore
  return [...shops, ...priced, ...storage];
}
const placed = ({ who, ...row }: Offer): PlaceRow => {
  const there = who && whereabouts(who);
  return { ...row, lines: [...row.lines, ...(there ? [[{ text: `${there}.` }]] : [])] };
};
/** Who sells or does something for a player here, with the price and the hours. */
export const helpIn = (place: PlaceDocument): PlaceRow[] => offersIn(place).map(placed);

/** Everyone at each part of the day, with what they do for a player. Whoever does something stands first. */
export function dayIn(place: PlaceDocument): DayPart[] {
  const isLocal = ({ day }: PersonDocument) =>
    day !== null && day.parts.length > 1 && day.parts.every((part) => part.place?.address === place.address); // prettier-ignore
  const locals = [...people.values()].filter(isLocal);
  const offers = offersIn(place);
  const others = offers.filter(({ who }) => !locals.some(({ address }) => address === who));
  const rank = ({ address }: PersonDocument) => {
    const at = offers.findIndex(({ who }) => who === address);
    return at < 0 ? offers.length : at;
  };
  const rowAt = ({ address, name, day }: PersonDocument, hour: number): PlaceRow => {
    const part = day!.parts.find(({ from, to }) => hour >= from && hour < to)!;
    const { href, look } = personOf(address);
    const own = offers.filter(({ who }) => who === address);
    const priced = own.filter(({ value }) => value !== undefined);
    if (priced.length > 1) throw new Error(`the row of ${name} has room for one price only`);
    const [{ value, unit } = {}] = priced;
    return {
      id: `who-${address}`,
      kind: own[0]?.kind ?? "people",
      name,
      ...(href ? { href } : {}),
      ...(look ? { look } : {}),
      ...(value ? { value } : {}),
      ...(unit ? { unit } : {}),
      lines: [...own.flatMap(({ lines }) => lines), [{ text: `${doingOf(address, part)}.` }]],
      spots: part.spot ? [{ ...part.spot, who: address }] : [],
    };
  };
  return DAY.map((from, at) => ({
    id: `hour-${from}`,
    title: `${clock(from)} to ${clock(DAY[(at + 1) % DAY.length]!)}`,
    rows: [
      ...locals.toSorted((a, b) => rank(a) - rank(b)).map((person) => rowAt(person, from)),
      ...others.map(placed),
    ],
  }));
}

/** What lies in front of a cave, on the ground of another place. */
export function outsideOf({
  from,
  where,
  spots,
  people: who,
}: NonNullable<PlaceText["before"]>): PlaceRow[] {
  // prettier-ignore
  const place = placeDocuments.get(from)!;
  const found = byKey(stashesIn(from).filter((stash) => stash.where === where && stash.kind !== "person"), Object.keys(spots)); // prettier-ignore
  return [
    ...who.map(([address, line]): PlaceRow => {
      const { person, href, look } = personOf(address);
      const own = place.people.filter(
        (row) => row.page?.address === address && row.where === where,
      );
      return { id: `before-${address}`, kind: "people", name: person.name, ...(href ? { href } : {}), ...(look ? { look } : {}), lines: [written(line)], spots: own.flatMap((row) => row.spots).map((spot) => ({ ...spot })) }; // prettier-ignore
    }),
    ...Object.entries(spots).map(([key, line], at) => {
      const own = found.get(key);
      if (!own) throw new Error(`nothing lies at ${key} before the cave`);
      return stashRow(from, joined(own), `before-${at}`, line);
    }),
  ];
}

/** The things that a quest needs from here. */
export function errandsIn(place: PlaceDocument): PlaceRow[] {
  const { things = {} } = textAbout(place.address) ?? {};
  return Object.entries(things).map(([item, line]): PlaceRow => {
    const find = place.finds.find((each) => each.item.address === item);
    if (!find) throw new Error(`${place.name} has no "${item}"`);
    const look = lookOf(item);
    return {
      id: `thing-${item}`,
      kind: "finds",
      name: find.item.name,
      href: itemUrl(find.item)!,
      ...(look ? { look } : {}),
      lines: [linked(line, [...namesHere, ...questNames()])],
      spots: spotsOn(place.address, find.spots),
    };
  });
}

/** What someone owns, by the house or the stall in which it lies. */
export function housesIn(place: PlaceDocument): PlaceRow[] {
  const all = stashesIn(place.address).filter(({ kind }) => kind !== "person");
  return (textAbout(place.address)?.houses ?? []).map(({ id, name, box, owner, works, lines }) => {
    const own = all.filter(({ spot }) => isInside(spot, box));
    const inside = joined(own);
    const worthy = inside.things.filter((thing) => !isDull(thing) && thing.type !== "Money");
    const doors = place.doors.flatMap(({ spots, conditions }) => spots.map((spot) => ({ spot, lock: lockOf({ conditions }) }))); // prettier-ignore
    const door = owner ? doors.find(({ spot, lock }) => lock && isInside(spot, box)) : undefined;
    if (owner && !door) throw new Error(`${name} has no locked door`);
    const lock = door?.lock;
    const key = lock && lock.items[0];
    const level = lock?.level;
    return {
      id: `house-${id}`,
      kind: owner ? "doors" : "shops",
      name,
      ...(worthy[0]?.look ? { look: worthy[0].look } : {}),
      lines: [
        listed(worthy, 9),
        ...(owner ? [linked(`You can open the door with ${key ? `${key.name} or ` : ""}a lockpick (${level}).`, key ? [{ name: key.name, href: `/items/${key.address}` }] : [])] : lines.map((text) => [{ text: text.replace("{hours}", hoursAt(works!) ?? "") }])), // prettier-ignore
      ],
      spots: [{ ...(door ?? own[0]!).spot }],
    };
  });
}
/** What people of a place carry that is worth a crime, by whether a player can pickpocket it. */
export function carriedIn(place: PlaceDocument): {
  pockets: PocketRow[];
  fine: { least: number; most: number } | null;
  worn: PlaceRow[];
} {
  const rows = stashesIn(place.address)
    .filter(({ kind, where, page }) => kind === "person" && where === place.name && page)
    .flatMap(({ things, page, from }) =>
      things.map((thing) => ({
        thing,
        page: page!,
        from: from!,
        isWorn: thing.conditions.some(({ kind }) => kind === "kill"),
      })),
    );
  const row = ({ thing, page, from, isWorn }: (typeof rows)[number]): PlaceRow => {
    const house = textAbout(place.address)?.houses?.find(({ owner }) => owner === page.address);

    return {
      id: `carried-${page.address}-${thing.href}`,
      kind: "people",
      name: countedName(thing),
      href: thing.href,
      ...(thing.look ? { look: thing.look } : {}),
      lines: [
        linked(
          `${from} ${isWorn && !/Weapon$/.test(thing.type) ? "wears it" : "carries it"}.${thing.type === "Key" && house ? ` It opens ${house.name}.` : ""}`,
          peopleNamed([from]),
        ),
      ],
      spots: bySpot(page.address),
    };
  };
  const good = rows.filter(({ thing }) => thing.type === "Key" || (!isDull(thing) && thing.value >= 30) || /Supreme/.test(thing.name)); // prettier-ignore
  const rank = ({ thing }: (typeof rows)[number]) => (thing.type === "Key" ? 1000 : thing.value + (thing.isOnly ? 100 : 0)); // prettier-ignore
  const sorted = good.toSorted((a, b) => rank(b) - rank(a));
  const pockets = sorted.flatMap((one): PocketRow[] => {
    const person = people.get(one.page.address);
    const carried = person?.carries.find(({ item }) => item.name === one.thing.name);
    const pocket = carried && pocketOf(person!, carried);
    return pocket ? [{ ...row(one), pocket }] : [];
  });
  return {
    pockets,
    fine: fineFor(pockets.map(({ pocket }) => pocket)),
    worn: sorted
      .filter(({ isWorn }) => isWorn)
      .slice(0, 6)
      .map(row),
  };
}

// The floating islands.

export const ISLANDS = islandsPath.replace("/places/", "");
/** The place that has the islands around it. */
const below = [...placeDocuments.values()].find((place) =>
  [...place.creatures, ...place.finds].some(({ where }) => isAloft(where)),
);
export const hasIslands = isDemo && below !== undefined;
export const CAVERN = cavernPath.replace("/places/", "");
export interface IslandView {
  id: string;
  name: string;
  /** What the documents call it, such as `Floating island north of Westford`. */
  spot: string;
  picture: Photo;
  alt: string;
  up: string;
  rows: PlaceRow[];
  beasts: PlaceRow[];
  centre: Spot;
}
export function islandsView(): IslandView[] {
  const place = below!;
  return islands.map(({ id, match, name, picture, alt, up }) => {
    const isHere = (where: string | null) => isAloft(where) && where!.endsWith(match);
    const own = stashesIn(place.address).filter(({ where }) => isHere(where));
    const beasts = beastsIn(place, isHere);
    const loot = own
      .filter(
        (stash) => worthOfAll(stash) >= 20 || stash.things.some(({ type }) => type === "Money"),
      )
      .toSorted((a, b) => worthOfAll(b) - worthOfAll(a))
      .map((stash, at) => stashRow(place.address, joined([stash]), `${id}-loot-${at}`));
    const plants = place.finds
      .filter(({ kind, where, type }) => kind === "plant" && isHere(where) && type === "Quest item")
      .map(({ item, spots }, at): PlaceRow => ({ id: `${id}-plant-${at}`, kind: "plants", name: item.name, href: itemUrl(item)!, lines: [withQuests('For "Between a rock and a hard place".', ["Between a rock and a hard place"])], ...(lookOf(item.address) ? { look: lookOf(item.address)! } : {}), spots: [...spots] })); // prettier-ignore
    if (own.length === 0) throw new Error(`nothing is known about the island "${id}"`);
    const spots = [...own.map(({ spot }) => spot), ...beasts.flatMap((beast) => beast.spots)];
    const mean = (of: "x" | "z") => spots.reduce((sum, spot) => sum + spot[of], 0) / spots.length; // prettier-ignore
    const [x, z] = [mean("x"), mean("z")];
    const [middle] = spots.toSorted((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z)); // prettier-ignore
    return {
      id,
      name,
      picture: namedPhoto(picture),
      alt,
      up,
      rows: [...plants, ...loot],
      beasts: beasts.map((beast) => {
        const face = figureOf("creature", photosOf("creature", beast.address).cutout);
        return {
          id: `${id}-${beast.address}`,
          kind: "creatures",
          name: beast.name,
          href: `/creatures/${beast.address}`,
          ...(beast.count > 1 ? { many: `${beast.count}` } : {}),
          ...(face ? { look: face } : {}),
          lines: [
            [
              {
                text: `Level ${range(beast)}, ${beast.hit > 0 ? `hits for up to ${beast.hit}` : "harmless"}`,
              },
            ],
          ],
          value: grouped(beast.health),
          unit: "health",
          spots: beast.spots.map((spot) => ({ ...spot })),
        };
      }),
      spot: own[0]!.where!,
      centre: { ...middle! },
    };
  });
}

// The list of places, and those around one.

export const spotAt = ([x, y, z]: readonly [number, number, number]): Spot => ({ map: "world", x, y, z }); // prettier-ignore

/** A place as a card, with the level of its creatures. */
export function placeCard(address: string): CardItem & { id: string; spots: RowSpot[] } {
  if (address === ISLANDS)
    return { id: `to-${address}`, name: aboutIslands.name, href: islandsPath, kind: "places", ...levelIn(below!, isAloft), picture: photosOf("place", ISLANDS).scene!, spots: islandsView().map(({ centre }) => centre) }; // prettier-ignore
  if (address === CAVERN)
    return { id: `to-${address}`, name: cavern.name, href: cavernPath, kind: "interiors", picture: photosOf("place", CAVERN).scene!, spots: [spotAt(cavern.steps[0].at)] }; // prettier-ignore
  const place = placeDocuments.get(address)!;
  const { scene } = photosOf("place", address);
  const doors = place.ways.filter(({ there }) => there.map === "world").map(({ there }) => there);
  return {
    id: `to-${address}`,
    name: place.name,
    href: `/places/${address}`,
    kind: place.type === "Interior" ? "interiors" : "places",
    ...levelIn(place, (where) => where === null),
    ...(scene ? { picture: scene } : {}),
    spots: (place.centre ? [place.centre] : doors).map((spot) => ({ ...spot })),
  };
}
/** Every place in the order in which a player gets there. Undefined where nobody wrote about them. */
export const placesInOrder = () => (isDemo ? order.map(placeCard) : undefined);

export const beastCards = (address: string, beasts: readonly Beast[]): PlaceCard[] =>
  beasts.map((beast, at) =>
    beastCard(
      address,
      beast,
      `beast-${at}`,
      new Set(beasts.flatMap(({ from, to }) => [from, to])).size > 1,
    ),
  );
