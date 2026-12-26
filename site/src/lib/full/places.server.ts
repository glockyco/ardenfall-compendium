import type {
  CastLink,
  Condition,
  PlaceDocument,
  PlaceFind,
  PlaceLink,
  PlaceRow,
  Resident,
  Spot,
  Way,
} from "../../../../pipeline/src/publish/document.ts";
import { spotKey } from "../../../../pipeline/src/map/interiors.ts";
import {
  awayLine,
  castUrl,
  faceOf,
  isCutout,
  lookOf,
  pictureOf as pictureOfItem,
  reasonOf,
} from "./cast.server.ts";
import { lineFor } from "./castlists.server.ts";
import { interiorMaps, items, people, placeDocuments, places, typeOf } from "./documents.server.ts";
import { factionNamed } from "./factionlinks.server.ts";
import { foundAt } from "./found.ts";
import { linked, type Piece } from "./links.ts";
import { photosOf } from "./photos.server.ts";
import { isFilling, viewOf } from "./photos.ts";
import { questLook, questPartsAt } from "./questlinks.server.ts";
import { questUrl } from "./quests.server.ts";
import { servicesIn } from "./services.server.ts";
import { conditionText, namedIn, peopleNamed } from "./named.server.ts";
import { wayOf } from "./ways.server.ts";
import type { Group, List, Part, PlaceCard, Row, RowSpot } from "./rows.ts";
import { confirmed, keyFor, money, thereOf, told, wares } from "./sources.ts";
import { atPlace, lower, spotName } from "./words.ts";

export const placeUrl = (address: string) => `/places/${address}`;

export function placeAt(address: string): PlaceDocument {
  const document = placeDocuments.get(address);
  if (!document) throw new Error(`there is no place "${address}"`);
  return document;
}
export const titleOf = ({ name, addition }: PlaceDocument) =>
  addition ? `${name} ${addition}` : name;
/** The name of a place as a link says it, with what sets it apart from its namesakes. */
const nameOf = ({ name, address }: PlaceLink) => {
  const place = placeAt(address);
  return name === place.name ? titleOf(place) : name;
};

/** The names that only one place has, so that a text can link them. */
const known = [...Map.groupBy(placeDocuments.values(), ({ name }) => name).values()].flatMap(
  (same) => (same.length === 1 ? [{ name: same[0]!.name, href: placeUrl(same[0]!.address) }] : []),
);
/** A sentence about a place, with links to the others that it names. */
export const withPlaces = (text: string, own: string): Piece[] =>
  linked(
    text,
    known.filter(({ href }) => href !== placeUrl(own)),
  );

/** A place as a card. Its line says what tells it apart: the doubt about it, its namesakes or what kind of place it is. */
export function tileOf(place: PlaceDocument) {
  const { address, name, addition, type, unconfirmed } = place;
  const { scene } = photosOf("place", address);
  return {
    href: placeUrl(address),
    name,
    kind: type === "Interior" ? "interiors" : "places",
    ...(scene ? { picture: scene } : {}),
    // Most are just outdoors.
    line: unconfirmed
      ? "Unconfirmed"
      : (addition ?? (type === "Place" ? "" : (typeOf(place) ?? ""))),
  };
}
/** Settlements come first, because most of what a player looks for is there. */
const rank = ({ type, unconfirmed }: PlaceDocument) =>
  unconfirmed ? 3 : type === "Settlement" ? 0 : type === "Interior" ? 2 : 1;
export const sorted = (places: readonly PlaceDocument[]) =>
  places.toSorted((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name, "en"));

const textOf = (text: string): Piece[] => [{ text }];
const allOf = (spots: readonly Spot[]): RowSpot[] => [...spots];

interface Lying {
  readonly where: string | null;
  readonly spots: readonly Spot[];
  readonly conditions: readonly Condition[];
}

/** Rows that say the same. Those that are certain stand apart from the others. */
function* merged<T extends Lying>(rows: readonly T[], keyOf: (row: T) => string) {
  for (const same of Map.groupBy(rows, keyOf).values())
    for (const some of Map.groupBy(same, ({ conditions }) => reasonOf(conditions) ?? "").values())
      yield some as [T, ...T[]];
}

/** What holds for all of the rows. */
const shared = ([first, ...others]: readonly Lying[]) =>
  first!.conditions.filter(
    ({ kind, text }) =>
      kind !== "unconfirmed" &&
      others.every(({ conditions }) => conditions.some((other) => other.text === text)),
  );

/** Where they are, unless one of them is in the place itself. */
function whereOf(rows: readonly Lying[]): string | undefined {
  const names = [...new Set(rows.map(({ where }) => where))];
  const [first, second] = names;
  if (names.includes(null) || !first) return undefined;
  if (!second) return first;
  return names.length === 2
    ? `${first} and ${spotName(second)}`
    : `${first} and ${names.length - 1} more places`;
}

type Counted = Lying & { readonly count: number; readonly most?: number };
const isAlways = ({ conditions }: Counted) =>
  !conditions.some(({ kind }) => kind === "later" || kind === "appears" || kind === "quest");
/** How many there are. Who comes and goes with a quest or an hour would count twice, so they only count alone. */
function manyOf(rows: readonly Counted[]): string | undefined {
  const always = rows.filter(isAlways);
  const sum = (all: number[]) => all.reduce((total, one) => total + one, 0);
  const counts = (always.length > 0 ? always : rows).map(({ count, most = count }) => [count, most] as const); // prettier-ignore
  const pick = always.length > 0 ? sum : (all: number[]) => Math.max(...all);
  const [least, most] = [pick(counts.map(([low]) => low)), pick(counts.map(([, high]) => high))];
  if (most <= 1) return undefined;
  return least === most ? `${least}` : `${least} to ${most}`;
}

type Draft = Omit<Row, "id">;
/** What a player has to know about a row, each in the part of it that shows it. */
function tellOf(
  kind: string,
  conditions: readonly Condition[],
): Pick<Row, "lines" | "lock" | "crime"> {
  const lock = conditions.find((condition) => condition.kind === "locked");
  const crime = conditions.find((condition) => condition.kind === "theft");
  const isShop = kind === "shops";
  const lines = conditions
    // The others say nothing here that a player would look for.
    .filter(({ kind: about }) => /^(?:needs|quest|later|appears|display|skill)$/.test(about))
    .map((condition) => {
      if (isShop && condition.kind === "quest")
        return conditionText(condition, condition.text.replace("During", "Only during"));
      return conditionText(
        condition,
        condition.kind === "display" ? condition.text : told(condition),
      );
    });
  return {
    lines,
    ...(lock
      ? {
          lock: linked(
            lock.text.replace(/^Locked\. (?=Opens)/, ""),
            lock.items.flatMap(({ name, address }) =>
              address ? [{ name, href: `/items/${address}` }] : [],
            ),
          ),
        }
      : {}),
    ...(crime ? { crime: crime.short } : {}),
  };
}
function row(kind: string, name: string, rows: readonly Lying[], more: Partial<Draft> = {}): Draft {
  const where = whereOf(rows);
  const stands = kind === "shops" || kind === "people";
  const doubt = reasonOf(rows[0]!.conditions);
  const all = shared(rows);
  const tell = tellOf(kind, all);
  const way = wayOf(all);
  return {
    kind,
    name,
    ...tell,
    spots: allOf(rows.flatMap(({ spots }) => spots)),
    ...(way ? { way } : {}),
    ...(doubt ? { unconfirmed: doubt } : {}),
    ...more,
    lines: [
      ...(more.lines ?? []),
      ...(where ? [textOf(stands ? `Stands ${atPlace(where)}.` : where)] : []),
      ...tell.lines,
      ...awayLine(rows),
    ],
  };
}
const or = (names: string[]) =>
  names.length < 2 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} or ${names.at(-1)}`;

/** What each quest gives at its end, for certain or by choice. */
const rewards = new Map<string, Map<string, string>>();
for (const { address, versions } of items.values())
  for (const { name, sources } of versions)
    for (const { kind, from } of confirmed(sources))
      if (kind === "reward" && from !== null)
        rewards.set(from, (rewards.get(from) ?? new Map()).set(name, `/items/${address}`));
function rewardsOf(quest: string): Piece[][] {
  const things = [...(rewards.get(quest) ?? [])];
  if (things.length === 0) return [];
  return [
    linked(
      `Reward: ${or(things.map(([name]) => name))}.`,
      things.map(([name, href]) => ({ name, href })),
    ),
  ];
}

/** The quests that only lead here. They get no mark on the map, which means that a quest starts there. */
function errandRows({ address, quests }: PlaceDocument): Draft[] {
  const starting = new Set(quests.map(({ quest }) => quest));
  return questPartsAt(placeUrl(address), starting).map(({ name, href, look, text }) => ({
    kind: "quests",
    name,
    href,
    ...(look ? { look } : {}),
    lines: [textOf(text)],
    spots: [],
  }));
}

function questRows({ address, quests }: PlaceDocument): Draft[] {
  const sure = new Set(
    quests.filter(({ conditions }) => !reasonOf(conditions)).map((q) => q.quest),
  );
  // A second way into a quest that nobody has seen tells a player nothing.
  const told = quests.filter(({ quest, conditions }) => !reasonOf(conditions) || !sure.has(quest));
  return [...merged(told, ({ quest }) => quest)].map((same) => {
    const { quest } = same[0];
    const starters = [...new Set(same.flatMap(({ from }) => from ?? []))];
    const [giver] = same.flatMap(({ page }) => page ?? []);
    const giverUrl = castUrl(giver ?? null);
    const look = questLook(quest, placeUrl(address));
    return row("quests", quest, same, {
      brief: linked(
        starters[0] ? `Starts with ${starters[0]}` : "",
        giver && giverUrl && giver.name === starters[0]
          ? [{ name: giver.name, href: giverUrl }]
          : [],
      ),
      ...pictureOf(giver ?? null),
      ...(look ? { look } : {}),
      ...(questUrl(quest) ? { href: questUrl(quest)! } : {}),
      lines: [
        ...(starters.length > 0
          ? [
              linked(
                `Starts with ${or(starters)}.`,
                same.flatMap(({ from, page }) => {
                  const href = castUrl(page);
                  return from && href ? [{ name: from, href }] : [];
                }),
              ),
            ]
          : []),
        ...rewardsOf(quest),
      ],
    });
  });
}

/** The figure of someone, or their face from the game. */
function pictureOf(page: CastLink | null): Pick<Row, "picture" | "isCutout"> {
  const picture = page && faceOf(page.kind, page.address);
  return picture ? { picture, isCutout: isCutout(page.kind, page.address) } : {};
}
const linkTo = (page: Parameters<typeof castUrl>[0]) => {
  const href = castUrl(page);
  return href ? { href } : {};
};

const shopRows = ({ shops }: PlaceDocument) =>
  [...merged(shops, ({ merchant, sells }) => `${merchant}|${sells.join()}`)].map((same) =>
    row("shops", same[0].merchant, same, {
      ...linkTo(same[0].page),
      ...pictureOf(same[0].page),
      brief: textOf(wares(same[0].sells)),
      lines: same[0].sells.length > 0 ? [textOf(same[0].sells.join(", "))] : [],
    }),
  );

/** Where the entrances lie: `South of Westford`, or `Entrances in Westford and west of it` for several. */
function entrancesIn(spots: readonly string[], own: string): string {
  const [first, ...others] = spots;
  if (others.length === 0) return first ?? "";
  // The place itself comes first, so that the others can refer to it.
  const sorted = spots.toSorted((a, b) => Number(b === own) - Number(a === own));
  const words = sorted.map((spot, at) =>
    spot === own
      ? `in ${own}`
      : at > 0 && sorted[0] === own
        ? spotName(spot).replace(` of ${own}`, " of it")
        : spotName(spot),
  );
  return `Entrances ${words.slice(0, -1).join(", ")} and ${words.at(-1)}`;
}

/** The picture of a place for the row that leads to it. */
const viewIn = (address: string): Pick<Row, "look"> => {
  const look = viewOf(photosOf("place", address).scene);
  return look ? { look } : {};
};

/** The ways between this place and another one. */
function wayRows({ address, name, ways, type }: PlaceDocument): Draft[] {
  const isInside = type === "Interior";
  const outward = ways.filter(({ to }) => to.address !== address);
  // Whoever can go in through one hole doesn't need to hear about another that only leads out.
  const open = new Set(outward.filter(({ out }) => out).map(({ to }) => to.address));
  const known = outward.filter(({ out, to }) => out || !open.has(to.address));
  /** The conditions of the way in, wherever the reader stands. */
  const cost = ({ in: into, out }: Way) => (isInside ? into : out)?.conditions ?? [];
  const lying = known.map((way) => ({
    ...way,
    where: way.where,
    spots: [isInside ? way.there : way.here],
    conditions: cost(way),
  }));
  return [...merged(lying, ({ to, oneWay }) => `${to.address}|${to.name}|${oneWay}`)].map(
    (same) => {
      const spots = [...new Set(same.map(({ where }) => where ?? name))];
      const [{ to, oneWay }] = same;
      return {
        ...row("interiors", nameOf(to), same, {
          href: placeUrl(to.address),
          // The entrances of an interior are spots on the map, and several can lead to one place.
          ...(isInside ? {} : viewIn(to.address)),
          brief: textOf(keyFor(shared(same)) ?? ""),
        }),
        lines: [
          ...(isInside || (spots.length === 1 && spots[0] === name)
            ? []
            : [textOf(entrancesIn(spots, name))]),
          ...(oneWay ? [textOf(oneWay)] : []),
        ],
      };
    },
  );
}

/** Who takes a player away from here, and then who brings one here. */
function rideRows({ address, rides }: PlaceDocument): Draft[] {
  return [
    ...Map.groupBy(
      rides,
      ({ from, who, spot }) => `${Number(from.address !== address)}|${who}|${spot.x}|${spot.z}`,
    ),
  ]
    .toSorted(([a], [b]) => a.localeCompare(b, "en"))
    .map(([, same]) => {
      const { who, spot, from } = same[0]!;
      const isAway = from.address !== address;
      const doubt = same.every(({ unconfirmed }) => unconfirmed) && same[0]!.unconfirmed;
      return {
        kind: "travel",
        name: who,
        ...linkTo(same[0]!.page),
        ...pictureOf(same[0]!.page),
        brief: same.flatMap(({ to }, index) => [
          { text: index === 0 ? "To " : index === same.length - 1 ? " and " : ", " },
          { text: nameOf(to), href: placeUrl(to.address) },
        ]),
        spots: allOf([spot]),
        ...(doubt ? { unconfirmed: doubt } : {}),
        lines: same.map(({ to, price }) => {
          const other = isAway ? from : to;
          return [
            { text: isAway ? "From " : "To " },
            { text: nameOf(other), href: placeUrl(other.address) },
            { text: ` for ${price} ${money}` },
          ];
        }),
      };
    });
}

function findRow(find: PlaceFind): Draft {
  const { item, version, type, reasons, kind, chance, count, amount } = find;
  const look = lookOf(item.address);
  // The heading says which things are found only here.
  const why = reasons.flatMap(({ kind: about, text }) => (about === "raises" ? text : []));
  const render = pictureOfItem(item.address);
  // Most things simply lie there, which needs no words.
  const isPlain = kind === "lying" && chance.kind === "certain" && count * amount.to === 1;
  // A condition below says when a player gets it.
  const isUnsaid = isPlain || (kind === "gift" && find.from === null);
  const how = [...(isUnsaid ? [] : [`${foundAt(find)}.`]), ...why].join(" ");
  return row("finds", item.name, [find], {
    ...(item.address ? { href: `/items/${item.address}` } : {}),
    ...(look ? { look } : {}),
    ...(render ? { picture: render, isCutout: true } : {}),
    brief: textOf(type),
    lines: [
      textOf(version ? `${type}, ${lower(version)}` : type),
      ...(how ? [linked(how, find.from ? peopleNamed([find.from]) : [])] : []),
    ],
  });
}
/** What a player finds nowhere else stands apart. */
const isGear = ({ reasons }: PlaceFind) => reasons.some(({ kind }) => kind === "gear");
function findParts({ finds }: PlaceDocument): [gear: Draft[], only: Draft[], others: Draft[]] {
  const isOnly = ({ reasons }: PlaceFind) => reasons.some(({ kind }) => kind === "only");
  // What costs most stands first, as the best of its kind.
  const gear = finds.filter(isGear).toSorted((a, b) => b.value - a.value);
  const rest = finds.filter((find) => !isGear(find));
  return [
    gear.map(findRow),
    rest.filter(isOnly).map(findRow),
    rest.filter((find) => !isOnly(find)).map(findRow),
  ];
}

const plantRows = ({ plants }: PlaceDocument) =>
  [...merged(plants, ({ item }) => item.name)].map((same) => {
    const { item } = same[0];
    const look = lookOf(item.address);
    const render = pictureOfItem(item.address);
    // As the page of the plant counts it, because one can give several.
    const many = manyOf(same.map((each) => ({ ...each, count: each.count * each.amount.from, most: each.count * each.amount.to }))); // prettier-ignore
    return row("plants", item.name, same, {
      ...(item.address ? { href: `/items/${item.address}` } : {}),
      ...(look ? { look } : {}),
      ...(render ? { picture: render, isCutout: true } : {}),
      ...(many ? { many } : {}),
    });
  });

function someone(kind: string, rows: readonly Resident[], tell: (same: Resident[]) => Piece[][]) {
  return [...merged(rows, ({ name }) => name)].map((same) => {
    const many = manyOf(same);
    return row(kind, same[0].name, same, {
      ...linkTo(same[0].page),
      ...pictureOf(same[0].page),
      ...(many ? { many } : {}),
      lines: tell(same),
    });
  });
}
const levels = (same: Resident[]): Piece[][] => {
  const from = Math.min(...same.map(({ level }) => level.from));
  const to = Math.max(...same.map(({ level }) => level.to));
  const there = thereOf(same);
  return [
    textOf(`Level ${from === to ? from : `${from} to ${to}`}`),
    ...(there ? [textOf(there)] : []),
  ];
};

const isLocked = ({ conditions }: Pick<Lying, "conditions">) =>
  conditions.some(({ kind }) => kind === "locked");
const lockOf = ({ conditions }: Lying) =>
  conditions.find(({ kind }) => kind === "locked")?.text ?? "";
/** What is true of some of them only, with how many that are. */
function partly(rows: readonly PlaceRow[]): Piece[][] {
  const sum = (some: readonly PlaceRow[]) => some.reduce((total, { count }) => total + count, 0);
  const all = shared(rows);
  const always = rows.filter(isAlways);
  const own = always.length > 0 ? always : rows;
  const owned = own.filter(({ conditions }) => conditions.some(({ kind }) => kind === "theft" || kind === "display")); // prettier-ignore
  const others = Map.groupBy(
    rows.filter((each) => !own.includes(each)),
    ({ conditions }) => conditions.filter(({ kind }) => /^(?:later|appears|quest)$/.test(kind)).map(told).join(" "), // prettier-ignore
  );
  const names = rows.flatMap(({ conditions }) => conditions.flatMap(namedIn));
  return [
    ...(owned.length > 0 && !all.some(({ kind }) => kind === "theft" || kind === "display")
      ? [`Taking from ${owned.length < own.length ? `${sum(owned)} of them` : "them"} is theft.`]
      : []),
    ...[...others].map(([when, some]) => `${sum(some)} more: ${lower(when)}`),
  ].map((text) => linked(text, names));
}
const objects = (kind: string, rows: readonly PlaceRow[]) =>
  [...merged(rows, (each) => `${each.name}|${lockOf(each)}`)]
    .map((same) => {
      const many = manyOf(same);
      return row(kind, same[0].name, same, { ...(many ? { many } : {}), lines: partly(same) });
    })
    .toSorted((a, b) => Number(!a.lock) - Number(!b.lock));

/** Doors that stop a player, also those between two parts of the place. */
function doorRows({ address, doors, ways }: PlaceDocument): Draft[] {
  const inner = ways
    .filter(({ to }) => to.address === address)
    .flatMap(({ here, there, where, out, in: into }) =>
      [
        { passage: out, spot: here },
        { passage: into, spot: there },
      ].flatMap(({ passage, spot }) =>
        passage
          ? [{ name: passage.door ?? "Door", where, count: 1, spots: [spot], conditions: passage.conditions }] // prettier-ignore
          : [],
      ),
    );
  return objects("doors", [...doors, ...inner].filter(isLocked));
}

function placeRows({ places: within }: PlaceDocument): Draft[] {
  return within.map((link) => {
    const place = placeAt(link.address);
    const { type, centre, unconfirmed, ways } = place;
    const isInside = type === "Interior";
    return {
      kind: isInside ? "interiors" : "places",
      name: nameOf(link),
      href: placeUrl(link.address),
      ...viewIn(link.address),
      lines: type === "Settlement" || isInside ? [textOf(typeOf(place) ?? "")] : [],
      ...(unconfirmed ? { unconfirmed } : {}),
      spots: allOf(centre ? [centre] : ways.map(({ there }) => there)),
    };
  });
}

/** Everything on the page of a place, the most useful first. */
export function partsOf(place: PlaceDocument): Part[] {
  const isInside = place.type === "Interior";
  const part = (id: string, title: string, kind: string, rows: Draft[]): Part => ({
    id,
    title,
    kind,
    rows: rows.map((each, at) => ({ ...each, id: `${id}-${at}` })),
  });
  const { people: residents, creatures: animals, containers: boxes } = place;
  const within = part("places", "Places", "places", placeRows(place));
  const quests = part("quests", "Quests", "quests", [...questRows(place), ...errandRows(place)]);
  const shops = part("shops", "Shops", "shops", shopRows(place));
  const ways = part("ways", isInside ? "Entrances and exits" : "Caves and dungeons", "interiors", wayRows(place)); // prettier-ignore
  const travel = part("travel", "Travel", "travel", rideRows(place));
  const [gear, only, others] = findParts(place);
  const finds = [
    part("gear", "Gear to take", "finds", gear),
    part("only", "Found only here", "finds", only),
    part("finds", gear.length + only.length > 0 ? "Other items" : "Items", "finds", others),
  ];
  const people = part(
    "people",
    "People",
    "people",
    someone("people", residents, () => []),
  );
  const creatures = part("creatures", "Creatures", "creatures", someone("creatures", animals, levels)); // prettier-ignore
  const plants = part("plants", "Plants", "plants", plantRows(place));
  const containers = part("containers", "Containers", "containers", objects("containers", boxes)); // prettier-ignore
  const doors = part("doors", "Locked doors", "doors", doorRows(place));
  // In a region a player looks for its places, and in a cave for what is there to take and to fight.
  const order =
    place.type === "Region"
      ? [
          within,
          quests,
          shops,
          ways,
          travel,
          ...finds,
          people,
          creatures,
          plants,
          containers,
          doors,
        ]
      : isInside
        ? [quests, shops, ...finds, creatures, people, plants, containers, doors, ways]
        : [
            quests,
            shops,
            ways,
            travel,
            ...finds,
            people,
            creatures,
            plants,
            containers,
            doors,
            within,
          ];
  return order.filter(({ rows }) => rows.length > 0);
}

/** What a player leaves behind or meets only on an errand. It has its place in the list of everything. */
const trivial = new Set(["Note", "Key", "Quest item", "Miscellaneous", "Money"]);
/** So many things and creatures stand on the page of a place. The others are one step away. */
const SOME = 12;
/** The page of a place names at least so many others around it. */
const AROUND = 6;

const ROSE = ["North", "Northeast", "East", "Southeast", "South", "Southwest", "West", "Northwest"]; // prettier-ignore
/** The places that belong to one and the closest others, with the direction in which they lie. */
function around({ address, type, centre: middle, places: within, ways }: PlaceDocument): Row[] {
  // An interior lies where its entrance is.
  const centre = middle ?? ways.find(({ there }) => there.map === "world")?.there;
  if (!centre) return [];
  const own = new Set(within.map((link) => link.address));
  // The entrances of an interior stand in a list of their own.
  const entered = new Set(type === "Interior" ? ways.map(({ to }) => to.address) : []);
  const sorted = [...placeDocuments.values()]
    .flatMap((place) => {
      const at = place.centre;
      if (!at || place.address === address || place.type === "Region" || place.unconfirmed || entered.has(place.address)) return []; // prettier-ignore
      const [east, north] = [at.x - centre.x, at.z - centre.z];
      const turn = Math.round((Math.atan2(east, north) / (2 * Math.PI)) * 8);
      return [{ place, at, away: Math.hypot(east, north), direction: ROSE[(turn + 8) % 8]! }];
    })
    .toSorted((a, b) => Number(own.has(b.place.address)) - Number(own.has(a.place.address)) || a.away - b.away); // prettier-ignore
  return sorted.slice(0, Math.max(AROUND, own.size)).map(({ place, at, direction }) => ({
    id: `near-${place.address}`,
    ...tileOf(place),
    name: titleOf(place),
    lines: [textOf(direction)],
    spots: allOf([at]),
  }));
}

/** The height in pixels that the text beside the map may have, so that both fit into the window of a laptop. */
const BESIDE = 700;
/** The height of a card beside the map. */
const CARD = 106;
/** About how high the sentence and a list are in the column beside the map. */
const heightOf = (sentence: string) => 34 * Math.ceil(sentence.length / 36);
const heightOfList = ({ rows }: List) =>
  rows.reduce((sum, { lines, look }) => sum + (look ? 62 : lines.length > 0 ? 51 : 30), 52);

/**
 * What the page of a place shows: lists of links beside the map, those that don't fit there below it, and then the
 * people, things and creatures with their pictures. Everyone and everything stands there once.
 */
export function contentOf(place: PlaceDocument): {
  lists: List[];
  below: List[];
  tiles: PlaceCard[];
  /** The people, creatures and things beside the map, as far as they fit there. */
  beside: Group[];
  groups: Group[];
  near: PlaceCard[];
  /** What has a mark on the map and no row, because the first sentence names it. */
  unlisted: Row[];
} {
  const parts = new Map(partsOf(place).map((part) => [part.id, part]));
  /** What is certain. A place where nothing is shows what may be there. */
  const isUnsure = [...parts.values()]
    .filter(({ id }) => !/^(?:ways|doors|containers|plants)$/.test(id))
    .every(({ rows }) => rows.every(({ unconfirmed }) => unconfirmed));
  const rowsOf = (id: string): Row[] =>
    (parts.get(id)?.rows ?? []).filter(({ unconfirmed }) => isUnsure || !unconfirmed);
  const ground = groundOf(place);
  const spotsOn = spotsFor(ground);

  /** One line says what a player has to know first. The page behind the link says the rest. */
  const listed = (each: Row): Row => {
    const { id, kind, name, href, look, lines, brief, unconfirmed } = each;
    const [line] = brief ? (brief.some(({ text }) => text) ? [brief] : []) : lines;
    return {
      id,
      kind,
      name,
      ...(href ? { href } : {}),
      ...(isFilling(look) ? { look: look! } : {}),
      lines: line ? [line] : [],
      ...(unconfirmed ? { unconfirmed } : {}),
      spots: spotsOn(each),
    };
  };
  const list = (id: string, title: string, rows: readonly Row[]): List[] =>
    rows.length > 0 ? [{ id, title, rows: rows.map(listed) }] : [];
  // The Demo doesn't say what kind of place it is, but it has the people of the settlement as a faction.
  const isSettlement = place.type === "Settlement" || factionNamed(place.name) !== undefined;
  const starting = new Set(place.quests.map(({ quest }) => quest));
  const entrances = entrancesOf(place);
  // The first sentence already tells how to get in through the only way.
  const isOnlyWay = entrances.length === 1 && entrances[0]!.lines.length === 0 && Boolean(place.opening ?? place.access); // prettier-ignore
  const all = [
    // So many quests lead through a settlement that those with a step in it wait at the end of the page.
    ...list("quests", "Quests", rowsOf("quests").filter(({ name }) => !isSettlement || starting.has(name))), // prettier-ignore
    ...(place.type === "Interior"
      ? list("entrances", "Entrances", isOnlyWay ? [] : entrances)
      : list("ways", "Caves and dungeons", rowsOf("ways"))),
    // Whoever has a page stands among the people.
    ...list(
      "travel",
      "Travel",
      rowsOf("travel").filter((row) => !row.href && isLeaving(place, row)),
    ),
  ];
  /** The map of the world shows them too, and that of an interior shows none. */
  const near = /^(?:Region|Interior)$/.test(place.type ?? "") ? [] : around(place); // prettier-ignore

  let room = BESIDE - heightOf(place.opening ?? place.access ?? "");
  const fits = all.findIndex((each) => (room -= heightOfList(each)) < 0);
  const lists = fits < 0 ? all : all.slice(0, fits);

  const plain = ({ lines: [line = []] }: Row) => line.map(({ text }) => text).join("");
  const card = (each: Row, line: string, when = ""): PlaceCard[] => {
    const { id, kind, name, href, picture, isCutout: isFigure, look, unconfirmed } = each;
    return href
      ? [
          {
            id,
            kind,
            name,
            href,
            line,
            ...(when ? { when } : {}),
            ...(picture ? { picture } : {}),
            ...(isFigure ? { isCutout: isFigure } : {}),
            ...(typeof look === "string" ? { icon: look } : {}),
            ...(unconfirmed ? { unconfirmed } : {}),
            spots: spotsOn(each),
          },
        ]
      : [];
  };
  const only = new Set(
    place.finds
      .filter(
        ({ type, reasons }) => !trivial.has(type) && reasons.some(({ kind }) => kind === "only"),
      )
      .map(({ item }) => item.name),
  );
  const best = rowsOf("only").filter(({ name }) => only.has(name));
  // Even a key or what may not be reachable is a reason to enter a dungeon that has nothing better.
  const isLast = place.type === "Interior" && best.length === 0;
  const finds = isLast ? (parts.get("only")?.rows ?? []) : best;
  const creatures = rowsOf("creatures").filter(({ name }) => !/^Tamed? /.test(name));
  const group = (id: string, title: string, cards: PlaceCard[]): Group[] =>
    cards.length > 0 ? [{ id, title, cards }] : [];
  /** The places of a region look as on the list of all places. They stand beside its map. */
  const tiles =
    (place.type === "Region" ? sorted(place.places.map(({ address }) => placeAt(address))) : []) // prettier-ignore
      .map((each): PlaceCard => ({
        ...tileOf(each),
        id: `place-${each.address}`,
        ...(each.unconfirmed ? { unconfirmed: each.unconfirmed } : {}),
        spots: spotsOn({ spots: allOf(each.centre ? [each.centre] : each.ways.map(({ there }) => there)) }), // prettier-ignore
      }));
  // A player on the ground must not look for what is on an island above it.
  const isAloft = ({ way = [] }: Row) => way.length > 0;
  const isLow = (each: Row) => !isAloft(each);
  const everyone = peopleOf(place, rowsOf);
  const residents = everyone.filter(({ row }) => isLow(row));
  const cardsOf = (some: typeof residents) => some.flatMap(({ row, line, when }) => card(row, line, when)); // prettier-ignore
  const [serving = [], others = []] = [true, false].map((serves) => residents.filter((one) => one.serves === serves)); // prettier-ignore
  const isSplit = isSettlement && serving.length > 0;
  const arms = group("gear", "Gear to take", rowsOf("gear").filter(isLow).slice(0, SOME).flatMap((each) => card(each, plain(each)))); // prettier-ignore
  const things = group("only", "Found only here", finds.filter(isLow).slice(0, SOME).flatMap((each) => card(each, `${plain(each)}${each.unconfirmed ? ", unconfirmed" : ""}`))); // prettier-ignore
  const animals = group("creatures", "Creatures", creatures.filter(isLow).slice(0, SOME).flatMap((each) => card(each, plain(each)))); // prettier-ignore
  const aloft = [
    ...everyone.filter(({ row }) => isAloft(row)).map(({ row, line }) => ({ row, line })),
    ...creatures.filter(isAloft).map((row) => ({ row, line: plain(row) })),
    ...rowsOf("gear")
      .filter(isAloft)
      .map((row) => ({ row, line: plain(row) })),
    ...finds.filter(isAloft).map((row) => ({ row, line: `${plain(row)}, found only here` })),
  ];
  /** The islands that a player reaches in the same way stand together, first those that need the least. */
  const flights = [
    ...Map.groupBy(aloft, ({ row }) => row.way!.map(({ text }) => text).join("")).values(),
  ]
    .map((same) => ({
      way: same[0]!.row.way!,
      cards: same.flatMap(({ row, line }) => card(row, line)),
    }))
    .toSorted((a, b) => a.way.length - b.way.length);
  const islands: Group[] =
    flights.length === 0
      ? []
      : [
          {
            id: "islands",
            title: "On the floating islands",
            cards: flights.flatMap(({ cards }) => cards),
            flights,
          },
        ];
  const groups = [
    ...group("merchants", "Merchants and services", isSplit ? cardsOf(serving) : []),
    ...group("people", isSplit ? "Other people" : "People", cardsOf(isSplit ? others : residents)),
    // Nobody visits a settlement for its creatures. Elsewhere a player has to know them first.
    ...(isSettlement ? [...arms, ...things, ...animals] : [...arms, ...animals, ...things]),
    ...islands,
  ];
  /** The first groups stand beside the map as far as there is room, so that a small place needs no second look. */
  const tooTall = groups.findIndex(({ cards }) => (room -= 52 + CARD * cards.length) < 0);
  const hasRoom = !isSettlement && place.type !== "Region" && fits < 0;
  const besides = !hasRoom ? 0 : tooTall < 0 ? groups.length : tooTall;
  return {
    lists,
    below: all.slice(lists.length),
    tiles,
    beside: groups.slice(0, besides),
    groups: groups.slice(besides),
    near: near.flatMap((each) => card(each, plain(each))),
    unlisted: isOnlyWay ? entrances.map((each) => ({ ...each, spots: spotsOn(each) })) : [],
  };
}

/** The spots on the map beside a page: the interior's own map, or the world's. */
const spotsFor =
  (ground: ReturnType<typeof groundOf>) =>
  ({ spots }: Pick<Row, "spots">): RowSpot[] =>
    ground
      ? spots
          .filter(({ map }) => map === "interior")
          .map((spot) => {
            const floors = ground.drawing.spots[spotKey(spot)];
            return { ...spot, ...(floors ? { floors } : {}) };
          })
      : spots.filter(({ map }) => map === "world");

/** Whether someone takes a player away from here, and not only here. */
const isLeaving = ({ address, rides }: PlaceDocument, { name }: Row) =>
  rides.some(({ who, from }) => who === name && from.address === address);

/** Who lives somewhere else and works here. */
function workersOf({ address }: PlaceDocument): { row: Row; line: string }[] {
  const clock = (hour: number) => (hour % 24 === 0 ? "midnight" : `${hour}:00`);
  return [...people.values()].flatMap((person) => {
    const link: CastLink = { kind: "person", name: person.name, address: person.address };
    const href = castUrl(link);
    const work = person.day?.parts.find(({ doing, place }) => place?.address === address && /^(?:Works|Keeps the shop)$/.test(doing)); // prettier-ignore
    if (!href || !work) return [];
    const row: Row = {
      id: person.address,
      kind: "people",
      name: person.name,
      href,
      ...pictureOf(link),
      lines: [],
      spots: work.spot ? [work.spot] : [],
    };
    return [{ row, line: `${work.doing} here from ${clock(work.from)} to ${clock(work.to)}` }];
  });
}

/** Everyone with a page, once, and what they do here: traders, then those who take a player away, then the others. */
function peopleOf(place: PlaceDocument, rowsOf: (id: string) => Row[]) {
  const wordsOf = (words: readonly Piece[] | undefined) =>
    (words ?? []).map(({ text }) => text).join("");
  const found = new Map<string, { row: Row; does: string[] }>();
  const serving = new Set<string | undefined>();
  const add = (row: Row, does: string) => {
    if (!row.href) return;
    const known = found.get(row.href);
    if (!known) found.set(row.href, { row, does: does ? [does] : [] });
    else if (does && !known.does.includes(does)) known.does.push(does);
  };
  for (const row of [
    ...rowsOf("shops"),
    ...rowsOf("travel").filter((row) => isLeaving(place, row)),
  ])
    serving.add(row.href);
  for (const row of rowsOf("shops")) add(row, `Sells ${lower(wordsOf(row.brief))}`);
  for (const row of rowsOf("travel"))
    if (isLeaving(place, row)) add(row, `Travel ${lower(wordsOf(row.brief))}`);
  const services = servicesIn(place.address);
  for (const row of rowsOf("people")) {
    const own = services.get(row.href ?? "") ?? [];
    if (own.length > 0) serving.add(row.href);
    if (own.length === 0) add(row, "");
    for (const each of own) add(row, each);
  }
  for (const { row, line } of workersOf(place)) if (!found.has(row.href!)) add(row, line);
  return [...found.values()].map(({ row, does }) => {
    const when = absence(place, row.href!);
    return {
      /** Whether a player can buy something or get something done. */
      serves: serving.has(row.href),
      row: { ...row, id: `person-${row.href!.split("/").at(-1)}` },
      line:
        does.length > 0
          ? does.join(". ")
          : // Whoever trades here has a shop here.
            (lineFor(row.href!, place) ?? "").replace(/^Sells .+$/, `$& ${shopPlace(row.href!)}`),
      when,
    };
  });
}

/** Where someone trades who only stands here. */
function shopPlace(href: string): string {
  const own = [...placeDocuments.values()].filter(({ shops }) => shops.some(({ page }) => castUrl(page) === href)); // prettier-ignore
  return own.length === 1 ? `in ${own[0]!.name}` : "elsewhere";
}

/** A condition on a card. The page of the person has the whole moment. */
function briefly(text: string): string {
  if (/ chance each day\b/.test(text)) return "Only on some days";
  if (/^(?:Only )?during .*quest "/i.test(text)) return "Only during a quest";
  if (/^(?:Not there until|Once|Moves here after) /.test(text))
    return text.includes(' quest "') ? "Needs a quest" : "Not at the start";
  return text.replace(/^Not there /, "Not ").replace(/\.$/, "");
}

/** In a few words, when a player doesn't meet someone here or can't trade with them. The shop counts first. */
function absence({ shops, people }: PlaceDocument, href: string): string {
  const own = <T extends Lying & { page: CastLink | null }>(rows: readonly T[]) =>
    rows.filter(({ page, conditions }) => castUrl(page) === href && !reasonOf(conditions));
  for (const [kind, rows] of [
    ["shops", own(shops)],
    ["people", own(people)],
  ] as const) {
    const lines = rows.length > 0 ? (tellOf(kind, shared(rows)).lines ?? []) : [];
    const words = new Set(lines.map((line) => briefly(line.map(({ text }) => text).join(""))));
    if (words.size > 0)
      return [...words].map((each, at) => (at === 0 ? each : lower(each))).join(", ");
  }
  return "";
}

/** The ways out of an interior on its own map, or the ways into one on the map of the world. */
export function entrancesOf(place: PlaceDocument): Row[] {
  if (place.type !== "Interior") return [];
  const ground = groundOf(place);
  return wayRows(place).map((each, at) => {
    const own = place.ways
      .filter(({ to }) => placeUrl(to.address) === each.href)
      .map(({ here }) => {
        const floors = ground?.drawing.spots[spotKey(here)];
        return { ...here, ...(floors ? { floors } : {}) };
      });
    return { ...each, id: `way-${at}`, spots: ground ? own : each.spots };
  });
}

/** The drawing of an interior that its page shows: the ground that a player gets to, where that is known. */
function groundOf({ address }: PlaceDocument) {
  const map = interiorMaps.get(address);
  const drawing = map?.sure ?? map?.all;
  return drawing ? { drawing, look: map?.sure ? "sure" : "all" } : null;
}
/** The ground of an interior for the map beside its page. */
export function insideOf(place: PlaceDocument) {
  const ground = groundOf(place);
  if (!ground) return undefined;
  const { west, east, south, north, floors } = ground.drawing;
  return {
    area: { west, east, south, north },
    pictures: Array.from(
      { length: floors },
      (_, floor) => `/map/interiors/${place.address}/${ground.look}-${floor}.webp`,
    ),
  };
}

/** What the page of a place has not shown yet, for the folds at its end. */
export function restOf(place: PlaceDocument): Part[] {
  const { lists, below, near, unlisted, tiles, beside, groups } = contentOf(place);
  const shown = [
    ...[...lists, ...below].flatMap(({ rows }) => rows),
    ...near,
    ...unlisted,
    ...tiles,
    ...[...beside, ...groups].flatMap(({ cards }) => cards),
  ];
  // Whoever has a page tells the rest there. Without one, only the same kind of row is the same thing.
  const said = new Set(shown.map(({ kind, name, href }) => href ?? `${kind} ${name}`));
  const isSaid = ({ kind, name, href }: Row) => said.has(href ?? `${kind} ${name}`);
  const spotsOn = spotsFor(groundOf(place));
  return (
    partsOf(place)
      // All places of a region stand on its page as cards.
      .filter(({ id }) => place.type !== "Region" || id !== "places")
      .map((part) => ({ ...part, rows: part.rows.filter((row) => !isSaid(row)) }))
      .filter(({ rows }) => rows.length > 0)
      .map(({ id, title, kind, rows }) => ({
        id: `all-${id}`,
        title,
        kind,
        // The rows show marks instead of pictures.
        rows: rows.map(({ picture: _, isCutout: __, brief: ___, ...row }) => ({
          ...row,
          id: `all-${row.id}`,
          spots: spotsOn(row),
        })),
      }))
  );
}

/** The address of the map of an interior. Null for one without a map of its own. */
export const insideMap = ({ address }: PlaceDocument): string | null =>
  interiorMaps.has(address) ? `/map?inside=${address}` : null;

/** The address that shows a place on the world map. Null for one without a spot. */
export function onWorldMap({ address, type, centre, ways }: PlaceDocument): string | null {
  const close = ({ x, z }: Spot, zoom: number) => `/map?at=${Math.round(x)},${Math.round(z)},${zoom}`; // prettier-ignore
  if (type === "Interior") {
    const entrance = ways.find(({ there }) => there.map === "world");
    return entrance ? `${close(entrance.there, 0.5)}&mark=interiors/${address}` : null;
  }
  // A region has no mark, only a name on the ground.
  if (type === "Region") return centre ? close(centre, -0.5) : "/map";
  return centre && places.outdoors.some((each) => each.address === address)
    ? `${close(centre, 0.5)}&mark=places/${address}`
    : null;
}
