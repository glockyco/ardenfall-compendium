import { goodsOf } from "../../../../pipeline/src/publish/goods.ts";
import { character } from "#lib/build.ts";
import { START_SPOT } from "../../../../pipeline/src/publish/at-place.ts";
import { itemUrl } from "./itemlinks.server.ts";
import type {
  CastLink,
  Condition,
  PlaceDocument,
  PlaceFind,
  PlaceRow,
  Resident,
  Spot,
  Way,
} from "../../../../pipeline/src/publish/document.ts";
import {
  awayLine,
  isTaken,
  castUrl,
  faceOf,
  isCutout,
  lookOf,
  pictureOf as pictureOfItem,
  whoOf,
} from "./cast.server.ts";
import { isHelpful, isTrader, lineFor, namesFor } from "./castlists.server.ts";
import { enemiesLine, withLevels } from "./danger.ts";
import {
  interiorMaps,
  isSettlement,
  people,
  placeDocuments,
  places,
  placeTitle,
  titleOf,
  typeOf,
  questUrl,
  obtainable,
} from "./documents.server.ts";
import { foundAt } from "./found.ts";
import { apart } from "./homes.server.ts";
import { linked, type Piece } from "./links.ts";
import { photosOf } from "./photos.server.ts";
import { islandId, placePath } from "./placelinks.ts";
import { isFilling, viewOf } from "./photos.ts";
import { questLook, questPartsAt } from "./questlinks.server.ts";
import { servicesIn } from "./services.server.ts";
import { conditionText, namedIn, onlyPlaces, peopleNamed, secretsOf } from "./named.server.ts";
import { linksOf, wayOf } from "./ways.server.ts";
import type { Group, List, Part, PlaceCard, Row, RowSpot } from "./rows.ts";
import {
  sinceIn,
  isSame,
  isSteady,
  isTimed,
  keyFor,
  money,
  secretIn,
  thereOf,
  told,
  wares,
} from "./sources.ts";
import {
  atPlace,
  and,
  capitalized,
  clock,
  lower,
  placeInText,
  placesInText,
  span,
  splitPlace,
  spotName,
  theOf,
} from "./words.ts";

export const placeUrl = (address: string) => `/places/${address}`;

export function placeAt(address: string): PlaceDocument {
  const document = placeDocuments.get(address);
  if (!document) throw new Error(`there is no place "${address}"`);
  return document;
}
/** The keys to an interior. */
export const keysTo = ({ ways }: PlaceDocument) =>
  linksOf(ways.flatMap((way) => way.in?.conditions ?? []).flatMap(({ items }) => items));

/** `others` is what the text names besides, such as the key to a door. */
export const withPlaces = (
  text: string,
  own: string,
  others: readonly { name: string; href: string }[],
): Piece[] =>
  // prettier-ignore
  linked(text, [...onlyPlaces.filter(({ href }) => href !== placeUrl(own)), ...others]);

/**
 * A place as a card. Its line says what tells it apart, its namesakes or what kind of place it is, and how strong its
 * enemies are.
 */
export function tileOf(place: PlaceDocument) {
  const { address, name, addition, type } = place;
  const { scene } = photosOf("place", address);
  // Most are just outdoors.
  const what = addition ?? (type === "Place" ? null : typeOf(place));
  return {
    href: placeUrl(address),
    name,
    kind: type === "Interior" ? "interiors" : "places",
    ...(scene ? { picture: scene } : {}),
    line: what ? withLevels(what, place) : (enemiesLine(place) ?? ""),
  };
}
/** Settlements come first, because most of what a player looks for is there. */
const rank = (place: PlaceDocument) =>
  isSettlement(place) ? 0 : place.type === "Interior" ? 2 : 1;
export const sorted = (places: readonly PlaceDocument[]) =>
  places.toSorted((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name, "en"));

const textOf = (text: string): Piece[] => [{ text }];
const allOf = (spots: readonly Spot[]): RowSpot[] => [...spots];

interface Lying {
  readonly where: string | null;
  readonly spots: readonly Spot[];
  readonly conditions: readonly Condition[];
  /** Who stands there. */
  readonly page?: CastLink | null;
}

/** Rows that say the same. */
const merged = <T extends Lying>(rows: readonly T[], keyOf: (row: T) => string) =>
  Map.groupBy(rows, keyOf).values() as IterableIterator<[T, ...T[]]>;

/** What holds for all of the rows. */
const shared = ([first, ...others]: readonly Lying[]) =>
  first!.conditions.filter((condition) =>
    others.every(({ conditions }) => conditions.some((other) => isSame(other, condition))),
  );

/** Where they are, such as `North and west of Westford`, unless one of them is in the place itself. In a sentence, it fits behind a verb. */
function whereOf(rows: readonly Lying[], isInSentence = false): string | undefined {
  const names = [...new Set(rows.map(({ where }) => where))];
  const [first] = names;
  if (names.includes(null) || !first) return undefined;
  if (names.length === 1) return isInSentence ? atPlace(first) : first;
  const shown = names.length === 2 ? names : [first];
  const sides = placesInText(shown.flatMap((name) => (name === null ? [] : { name })));
  const said = and(sides.map(({ before, name }) => `${before}${name}`));
  const where = names.length === 2 ? said : `${said} and in ${names.length - 1} more places`;
  return isInSentence ? where : capitalized(where);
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
  return span(least, most);
}

/** The others say nothing that a player would look for at a place. */
const isTold = ({ kind }: Condition) => /^(?:needs|quest|later|appears|display|skill)$/.test(kind);
type Draft = Omit<Row, "id">;
/** What a player has to know about a row, each in the part of it that shows it. */
function tellOf(
  kind: string,
  conditions: readonly Condition[],
): Pick<Row, "lines" | "lock" | "crime"> {
  // A chest with a lock of its own can stand behind a locked door.
  const locks = conditions.filter((condition) => condition.kind === "locked");
  const crime = conditions.find((condition) => condition.kind === "theft");
  const lines = conditions.filter(isTold).map((condition) => {
    return conditionText(
      condition,
      condition.kind === "display" ? condition.text : told(condition),
    );
  });
  return {
    lines,
    ...(locks.length > 0
      ? {
          lock: linked(
            locks.map(({ text }) => text).join(" "),
            locks
              .flatMap(({ items }) => items)
              .flatMap(({ name, address }) =>
                address ? [{ name, href: itemUrl({ name, address }) }] : [],
              ),
          ),
        }
      : {}),
    ...(crime ? { crime: crime.short } : {}),
  };
}
function row(kind: string, name: string, rows: readonly Lying[], more: Partial<Draft>): Draft {
  const stands = kind === "shops" || kind === "people";
  const where = whereOf(rows, stands);
  const all = shared(rows);
  const tell = tellOf(kind, all);
  const way = wayOf(all);
  return {
    kind,
    name,
    ...tell,
    spots: rows.flatMap(({ spots, page }) => spots.map((spot) => ({ ...spot, ...whoOf(page) }))),
    ...(way ? { way } : {}),
    ...more,
    lines: [
      ...(more.lines ?? []),
      ...(where ? [textOf(stands ? `Stands ${where}.` : where)] : []),
      ...tell.lines,
      ...awayLine(rows),
    ],
  };
}
const or = (names: string[]) =>
  names.length < 2 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} or ${names.at(-1)}`;

/** What each quest gives at its end, for certain or by choice. */
const rewards = new Map<string, Map<string, string>>();
for (const { address, versions } of obtainable.items)
  for (const { name, sources } of versions)
    for (const { kind, from } of sources)
      if (kind === "reward" && from !== null)
        rewards.set(from, (rewards.get(from) ?? new Map()).set(name, itemUrl({ name, address })));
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
  return questPartsAt(placeUrl(address), starting).map(({ name, href, look, lines }) => ({
    kind: "quests",
    name,
    href,
    ...(look ? { look } : {}),
    lines,
    spots: [],
  }));
}

function questRows({ address, quests }: PlaceDocument): Draft[] {
  return [...merged(quests, ({ quest }) => quest)].map((same) => {
    const { quest } = same[0];
    const starters = [...new Set(same.flatMap(({ from }) => from ?? []))];
    const [giver] = same.flatMap(({ page }) => page ?? []);
    const giverUrl = castUrl(giver ?? null);
    const look = questLook(quest, placeUrl(address));
    return row("quests", quest, same, {
      brief: linked(
        starters[0] ? `Given by ${starters[0]}` : "",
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
                `Given by ${or(starters)}.`,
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
      lines: same[0].sells.length > 0 ? [textOf(`Sells ${goodsOf(same[0].sells)}.`)] : [],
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
        ...row("interiors", placeTitle(to), same, {
          href: placePath(to),
          // The entrances of an interior are spots on the map, and several can lead to one place.
          ...(isInside ? {} : viewIn(to.address)),
          brief: linked(
            keyFor(shared(same)) ?? "",
            linksOf(shared(same).flatMap(({ items }) => items)),
          ),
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
      rides.filter(isTaken),
      ({ from, who, spot }) => `${Number(from.address !== address)}|${who}|${spot.x}|${spot.z}`,
    ),
  ]
    .toSorted(([a], [b]) => a.localeCompare(b, "en"))
    .map(([, same]) => {
      const { who, spot, from } = same[0]!;
      const isAway = from.address !== address;
      return {
        kind: "travel",
        name: who,
        ...linkTo(same[0]!.page),
        ...pictureOf(same[0]!.page),
        brief: same.flatMap(({ to }, index) => [
          {
            text: `${index === 0 ? "To " : index === same.length - 1 ? " and " : ", "}${theOf(to.name)}`,
          },
          { text: placeTitle(to), href: placeUrl(to.address) },
        ]),
        spots: [{ ...spot, ...whoOf(same[0]!.page) }],
        lines: [
          ...same.map(({ to, price, arrival }) => {
            const other = isAway ? from : to;
            const end = arrival
              ? [{ text: `. You arrive ${splitPlace(arrival.name)[0]}` }, { text: spotName(arrival.name), href: placeUrl(arrival.address) }, { text: "." }] // prettier-ignore
              : [];
            return [
              { text: `${isAway ? "From " : "To "}${theOf(other.name)}` },
              { text: placeTitle(other), href: placeUrl(other.address) },
              { text: ` for ${price} ${money}` },
              ...end,
            ];
          }),
          // Whoever takes a player to one place asks the same for every other one.
          ...same[0]!.conditions.map((condition) => conditionText(condition)),
        ],
      };
    });
}

/** What tells a version apart, such as `needs Light Armor 15`. The name of a skill keeps its capitals. */
const apartBy = (version: string) =>
  character.stats.some(({ name }) => version.startsWith(name))
    ? `needs ${version}`
    : lower(version);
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
    ...(item.address ? { href: itemUrl(item)! } : {}),
    ...(look ? { look } : {}),
    ...(render ? { picture: render, isCutout: true } : {}),
    brief: textOf(type),
    lines: [
      textOf(version ? `${type}, ${apartBy(version)}` : type),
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
      ...(item.address ? { href: itemUrl(item)! } : {}),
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
  return [textOf(`Level ${span(from, to)}`), ...(there ? [textOf(there)] : [])];
};

const isLocked = ({ conditions }: Pick<Lying, "conditions">) =>
  conditions.some(({ kind }) => kind === "locked");
const lockOf = ({ conditions }: Lying) =>
  conditions.flatMap(({ kind, text }) => (kind === "locked" ? [text] : [])).join(" ");
/** Whether something isn't always there. */
const isBound = ({ kind }: Condition) => /^(?:later|appears|quest)$/.test(kind);
/** When something is there that isn't always, after how many of it there are. */
function whenThere({ conditions }: PlaceRow, isOne: boolean): string {
  const bound = conditions.filter(isBound);
  const [only, ...others] = bound;
  const hours = only?.kind === "appears" ? only.hours : null;
  const since = only && sinceIn(only, "until");
  if (others.length === 0 && hours) return ` ${isOne ? "is" : "are"} only there from ${hours}.`;
  if (others.length === 0 && since) return ` appear${isOne ? "s" : ""} ${since}.`;
  return `: ${lower(bound.map(told).join(" "))}`;
}
/** What is true of some of them only, with how many that are. */
function partly(rows: readonly PlaceRow[]): Piece[][] {
  const sum = (some: readonly PlaceRow[]) => some.reduce((total, { count }) => total + count, 0);
  const all = shared(rows);
  const always = rows.filter(isAlways);
  const own = always.length > 0 ? always : rows;
  const owned = own.filter(({ conditions }) => conditions.some(({ kind }) => kind === "theft" || kind === "display")); // prettier-ignore
  const others = Map.groupBy(
    rows.filter((each) => !own.includes(each)),
    ({ conditions }) => conditions.filter(isBound).map((each) => `${told(each)} ${secretIn(each) ?? ""}`).join(" "), // prettier-ignore
  );
  const names = rows.flatMap(({ conditions }) => conditions.flatMap(namedIn));
  return [
    ...(owned.length > 0 && !all.some(({ kind }) => kind === "theft" || kind === "display")
      ? [[owned.length === own.length ? "Taking from them is stealing." : sum(owned) === 1 ? "One of them belongs to someone, so taking from it is stealing." : `${sum(owned)} of them belong to someone, so taking from those is stealing.`]] // prettier-ignore
      : []),
    ...[...others.values()].map((some) => [
      `${sum(some)} more${whenThere(some[0]!, sum(some) === 1)}`,
      ...some[0]!.conditions.filter(isBound).flatMap((one) => secretsOf(one)),
    ]),
  ].map((parts) =>
    parts.flatMap((part) => (typeof part === "string" ? linked(part, names) : part)),
  );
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
  return objects("doors", [...doors, ...inner].filter(isLocked).flatMap(apart));
}

function placeRows({ places: within }: PlaceDocument): Draft[] {
  return within.map((link) => {
    const place = placeAt(link.address);
    const { type, centre, ways } = place;
    const isInside = type === "Interior";
    return {
      kind: isInside ? "interiors" : "places",
      name: placeTitle(link),
      href: placeUrl(link.address),
      ...viewIn(link.address),
      lines: type === "Settlement" || isInside ? [textOf(typeOf(place) ?? "")] : [],
      spots: allOf(centre ? [centre] : ways.map(({ there }) => there)),
    };
  });
}

/** Everything on the page of a place, the most useful first. */
function partsOf(place: PlaceDocument): Part[] {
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
    part("gear", "Loot", "finds", gear),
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
  const [vines, sparks] = (["vines", "sparks"] as const).map((kind) => part(kind, capitalized(kind), kind, place[kind].map(({ name, text, spots }) => row(kind, name, [{ where: null, spots, conditions: [] }], { lines: [textOf(text)] })))) as [Part, Part]; // prettier-ignore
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
          vines,
          sparks,
          doors,
        ]
      : isInside
        ? [
            quests,
            shops,
            ...finds,
            creatures,
            people,
            plants,
            containers,
            vines,
            sparks,
            doors,
            ways,
          ]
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
            vines,
            sparks,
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
      if (!at || place.address === address || place.type === "Region" || entered.has(place.address)) return []; // prettier-ignore
      const [east, north] = [at.x - centre.x, at.z - centre.z];
      const turn = Math.round((Math.atan2(east, north) / (2 * Math.PI)) * 8);
      return [{ place, at, away: Math.hypot(east, north), direction: ROSE[(turn + 8) % 8]! }];
    })
    .toSorted((a, b) => Number(own.has(b.place.address)) - Number(own.has(a.place.address)) || a.away - b.away); // prettier-ignore
  const { name } = placeAt(address);
  return sorted.slice(0, Math.max(AROUND, own.size)).map(({ place, at, direction }) => ({
    id: `near-${place.address}`,
    ...tileOf(place),
    lines: [textOf(place.addition === null ? direction : place.addition.endsWith(` of ${placeInText(name)}`) ? capitalized(place.addition) : `${direction}, ${place.addition}`)], // prettier-ignore
    spots: allOf([at]).map((spot) => ({ ...spot, name: titleOf(place) })),
  }));
}

/** What is on a floating island, which the documents tell with the place below it. */
export function rowsOnIsland(place: PlaceDocument, name: string): Row[] {
  const here = <T extends { readonly where: string | null }>(rows: readonly T[]) =>
    rows.filter(({ where }) => where === name).map((each) => ({ ...each, where: null }));
  const parts = partsOf({
    ...place,
    quests: here(place.quests),
    shops: here(place.shops),
    finds: here(place.finds),
    people: here(place.people),
    creatures: here(place.creatures),
    plants: here(place.plants),
    containers: here(place.containers),
    places: [],
    ways: [],
    rides: [],
    doors: [],
    vines: [],
    sparks: [],
  });
  const shown = new Set<string>();
  return parts.flatMap(({ rows }) =>
    rows.flatMap((each) => {
      // A quest that only leads to the place below has no spot here, and a merchant stands among the people too.
      const key = each.href ?? each.id;
      if (each.spots.length === 0 || shown.has(key)) return [];
      shown.add(key);
      const { picture: _, isCutout: __, brief: ___, way: ____, ...kept } = each;
      return [{ ...kept, id: `${islandId(name)}-${each.id}` }];
    }),
  );
}

/** The height in pixels that the text beside the map may have, so that both fit into the window of a laptop. */
const BESIDE = 700;
/** The height of a card beside the map. */
const CARD = 260;
/** About how high a list is in the column beside the map. */
const heightOfList = ({ rows }: List) =>
  rows.reduce((sum, { lines, look }) => sum + (look ? 62 : lines.length > 0 ? 51 : 30), 52);

/** The rows of a part, by its id. */
const shownIn =
  (parts: readonly Part[]) =>
  (id: string): Row[] =>
    parts.find((part) => part.id === id)?.rows ?? [];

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
  const rowsOf = shownIn([...parts.values()]);
  const spotsOn = spotsFor(place);

  /** One line says what a player has to know first. The page behind the link says the rest. */
  const listed = (each: Row): Row => {
    const { id, kind, name, href, look, lines, brief } = each;
    const [line] = brief ? (brief.some(({ text }) => text) ? [brief] : []) : lines;
    return {
      id,
      kind,
      name,
      ...(href ? { href } : {}),
      ...(isFilling(look) ? { look: look! } : {}),
      lines: line ? [line] : [],
      spots: spotsOn(each),
    };
  };
  const list = (id: string, title: string, rows: readonly Row[]): List[] =>
    rows.length > 0 ? [{ id, title, rows: rows.map(listed) }] : [];
  const isTown = isSettlement(place);
  const starting = new Set(place.quests.map(({ quest }) => quest));
  const entrances = entrancesOf(place);
  // The first sentence already tells how to get in through the only way.
  const isOnlyWay = entrances.length === 1 && entrances[0]!.lines.length === 0 && Boolean(place.opening ?? place.access); // prettier-ignore
  const all = [
    // So many quests lead through a settlement that those with a step in it wait at the end of the page.
    ...list("quests", "Quests", rowsOf("quests").filter(({ name }) => !isTown || starting.has(name))), // prettier-ignore
    ...(place.type === "Interior"
      ? list("entrances", "Entrances", isOnlyWay ? [] : entrances)
      : list("ways", "Caves and dungeons", rowsOf("ways"))),
    ...list("vines", "Vines", rowsOf("vines")),
    ...list("sparks", "Sparks", rowsOf("sparks")),
    // Whoever has a page stands among the people.
    ...list(
      "travel",
      "Travel",
      rowsOf("travel").filter((row) => !row.href && isLeaving(place, row)),
    ),
  ];
  /** The map of the world shows them too, and that of an interior shows none. */
  const near = /^(?:Region|Interior)$/.test(place.type ?? "") ? [] : around(place); // prettier-ignore

  let room = BESIDE;
  const fits = all.findIndex((each) => (room -= heightOfList(each)) < 0);
  const lists = fits < 0 ? all : all.slice(0, fits);

  const plain = ({ lines: [line = []] }: Row) => line.map(({ text }) => text).join("");
  const card = (each: Row, line: string, when = ""): PlaceCard[] => {
    const { id, kind, name, href, picture, isCutout: isFigure, look } = each;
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
            spots: spotsOn(each),
          },
        ]
      : [];
  };
  const only = new Set(
    place.finds
      .filter(
        // What only luck brings waits in the list of everything.
        (find) => !trivial.has(find.type) && isSteady(find) && find.reasons.some(({ kind }) => kind === "only"), // prettier-ignore
      )
      .map(({ item }) => item.name),
  );
  const best = rowsOf("only").filter(({ name }) => only.has(name));
  // Even a key is a reason to enter a dungeon that has nothing better.
  const isLast = place.type === "Interior" && best.length === 0;
  const certain = new Set(place.finds.filter(isSteady).map(({ item }) => item.name));
  const finds = isLast
    ? (parts.get("only")?.rows ?? []).filter(({ name }) => certain.has(name))
    : best;
  const creatures = rowsOf("creatures").filter(({ name }) => !/^Tamed? /.test(name));
  const group = (id: string, title: string, cards: PlaceCard[]): Group[] =>
    cards.length > 0 ? [{ id, title, cards }] : [];
  /** The places of a region look as on the list of all places. They stand beside its map. */
  const tiles =
    (place.type === "Region" ? sorted(place.places.map(({ address }) => placeAt(address))) : []) // prettier-ignore
      .map((each): PlaceCard => ({
        ...tileOf(each),
        id: `place-${each.address}`,
        spots: spotsOn({ spots: allOf(each.centre ? [each.centre] : each.ways.map(({ there }) => there)) }), // prettier-ignore
      }));
  // A player on the ground must not look for what is on an island above it.
  const isAloft = ({ way = [] }: Row) => way.length > 0;
  const isLow = (each: Row) => !isAloft(each);
  const everyone = peopleOf(place, rowsOf);
  const residents = everyone.filter(({ row }) => isLow(row));
  const cardsOf = (some: typeof residents) => some.flatMap(({ row, line, when }) => card(row, line, when).map((each) => ({ ...each, names: namesFor(each.href).filter(({ name }) => line.includes(name)) }))); // prettier-ignore
  const [serving = [], others = []] = [true, false].map((serves) => residents.filter((one) => one.serves === serves)); // prettier-ignore
  const isSplit = isTown && serving.length > 0;
  const arms = group("gear", "Loot", rowsOf("gear").filter(isLow).slice(0, SOME).flatMap((each) => card(each, plain(each)))); // prettier-ignore
  const things = group("only", "Found only here", finds.filter(isLow).slice(0, SOME).flatMap((each) => card(each, plain(each)))); // prettier-ignore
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
    ...(isTown ? [...arms, ...things, ...animals] : [...arms, ...animals, ...things]),
    ...islands,
  ];
  /** The first groups stand beside the map as far as there is room, so that a small place needs no second look. */
  const tooTall = groups.findIndex(
    ({ cards }) => (room -= 52 + CARD * Math.ceil(cards.length / 3)) < 0,
  );
  const hasRoom = !isTown && place.type !== "Region" && fits < 0;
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

/** The spots on the map beside a page: in the interior itself, or outdoors. */
const spotsFor =
  ({ address }: PlaceDocument) =>
  ({ spots }: Pick<Row, "spots">): RowSpot[] =>
    interiorMaps.has(address)
      ? spots.filter(({ map }) => map === "interior").map((spot) => ({ ...spot, inside: address }))
      : spots.filter(({ map }) => map === "world");

/** Whether someone takes a player away from here, and not only here. */
const isLeaving = ({ address, rides }: PlaceDocument, { name }: Row) =>
  rides.some(({ who, from }) => who === name && from.address === address);

/** Who lives somewhere else and works here. */
function workersOf({ address }: PlaceDocument): { row: Row; line: string }[] {
  return [...people.values()].flatMap((person) => {
    const link: CastLink = { kind: "person", name: person.name, address: person.address };
    const href = castUrl(link);
    const [work, ...later] = person.day?.parts.filter(({ act, isAtHome, place }) => place?.address === address && (act === "work" || act === "shop") && !isAtHome) ?? []; // prettier-ignore
    if (!href || !work) return [];
    const row: Row = {
      id: person.address,
      kind: "people",
      name: person.name,
      href,
      ...pictureOf(link),
      lines: [],
      spots: work.spot ? [{ ...work.spot, ...whoOf(link) }] : [],
    };
    const isAlways = work.from === 0 && work.to === 24;
    // A break splits the same work into several parts.
    const shifts = [work, ...later.filter(({ doing }) => doing === work.doing)];
    const hours = and(shifts.map(({ from, to }) => `from ${clock(from)} to ${clock(to)}`));
    return [{ row, line: `${work.doing} here ${isAlways ? "day and night" : hours}` }];
  });
}

const plainOf = (words: readonly Piece[] = []) => words.map(({ text }) => text).join("");
const saleOf = ({ brief }: Row) => `Sells ${lower(plainOf(brief))}`;

/** Everyone who does something for a player, once, and what they do here: traders, then those who take a player away, then the others. */
function peopleOf(place: PlaceDocument, rowsOf: (id: string) => Row[]) {
  const found = new Map<string, { row: Row; does: string[] }>();
  const serving = new Set<string | undefined>();
  // The beach on which the game starts belongs to the town behind the cave, but nobody there is one of its people.
  const isHere = ({ page }: PlaceDocument["people"][number], href: string) => page !== null && castUrl(page) === href; // prettier-ignore
  const isAtStart = (href: string) => {
    const own = place.people.filter((one) => isHere(one, href));
    return own.length > 0 && own.every(({ where }) => where === START_SPOT);
  };
  const add = (row: Row, does: string) => {
    if (!row.href || isAtStart(row.href)) return;
    const known = found.get(row.href);
    if (!known) found.set(row.href, { row, does: does ? [does] : [] });
    else if (does && !known.does.includes(does)) known.does.push(does);
  };
  for (const row of [
    ...rowsOf("shops"),
    ...rowsOf("travel").filter((row) => isLeaving(place, row)),
  ])
    serving.add(row.href);
  for (const row of rowsOf("shops")) add(row, saleOf(row));
  for (const row of rowsOf("travel"))
    if (isLeaving(place, row)) add(row, `Takes you ${lower(plainOf(row.brief))}`);
  const services = servicesIn(place.address);
  for (const row of rowsOf("people")) {
    const own = services.get(row.href ?? "") ?? [];
    if (own.length > 0) serving.add(row.href);
    if (own.length === 0 && row.href && isHelpful(row.href)) add(row, "");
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
          ? and(does.map((each, at) => (at === 0 ? each : lower(each))))
          : // Whoever trades here has a shop here.
            `${lineFor(row.href!, place) ?? ""}${isTrader(row.href!) ? ` ${shopPlace(row.href!)}` : ""}`,
      when,
    };
  });
}

/** Everyone at a place who sells something or does something for a player, as its page says it, and also who has no page. */
export function servingAt(place: PlaceDocument): { row: Row; line: string; when: string }[] {
  const rowsOf = shownIn(partsOf(place));
  const nameless = rowsOf("shops").filter(({ href }) => !href);
  const whenOf = (row: Row) =>
    sharedWords(place.shops.filter(({ merchant, sells }) => merchant === row.name && textOf(wares(sells))[0]!.text === plainOf(row.brief))); // prettier-ignore
  return [
    ...peopleOf(place, rowsOf).filter(({ serves }) => serves),
    ...nameless.map((row) => ({ row, line: saleOf(row), when: whenOf(row) })),
  ];
}

/** Where someone trades who only stands here. */
function shopPlace(href: string): string {
  const own = [...placeDocuments.values()].filter(({ shops }) => shops.some(({ page }) => castUrl(page) === href)); // prettier-ignore
  return own.length === 1 ? `in ${own[0]!.name}` : "elsewhere";
}

/** A condition on a card. The page of the person has the whole moment. */
function briefly(condition: Condition): string {
  if (isTimed(condition)) {
    const { moment, during, quests, text } = condition;
    if (during !== null) return `Only during "${during}"`;
    if (moment?.relation === "sale") return text.replace(/\.$/, "");
    if (moment?.clause === null) return "Not at the start of the game";
    // Many of these moments are in the middle of a quest, and a merchant who comes then can be gone at its end.
    const isOver = moment !== null && /^the quest ".+" is over$/.test(moment.clause!);
    return quests.length > 0
      ? `Only ${isOver ? "after" : "once you have started"} ${and(
          quests.map((name) => `"${name}"`),
          "or",
        )}`
      : "Not at the start of the game";
  }
  if (condition.kind === "appears" && condition.share !== null) return "Only on some days";
  return told(condition).replace(/\.$/, "");
}

/** In a few words, when a player doesn't meet someone here or can't trade with them. The shop counts first. */
function absence({ shops, people }: PlaceDocument, href: string): string {
  const own = <T extends Lying & { page: CastLink | null }>(rows: readonly T[]) =>
    rows.filter(({ page }) => castUrl(page) === href);
  return sharedWords(own(shops)) || sharedWords(own(people));
}
/** What holds for all of the rows, in a few words. */
function sharedWords(rows: readonly Lying[]): string {
  const words = new Set((rows.length > 0 ? shared(rows) : []).filter(isTold).map(briefly));
  const [first = "", ...others] = words;
  return and([first, ...others.map(lower)]);
}

/** The ways out of an interior on its own map, or the ways into one on the map of the world. */
export function entrancesOf(place: PlaceDocument): Row[] {
  if (place.type !== "Interior") return [];
  const hasMap = interiorMaps.has(place.address);
  return wayRows(place).map((each, at) => {
    const own = place.ways
      .filter(({ to }) => placePath(to) === each.href && placeTitle(to) === each.name)
      .map(({ here }) => ({ ...here, inside: place.address }));
    return { ...each, id: `way-${at}`, spots: hasMap ? own : each.spots };
  });
}

/** Everything that the page of a place shows above its folds. */
function shownAbove(place: PlaceDocument): Pick<Row, "kind" | "name" | "href">[] {
  const { lists, below, near, unlisted, tiles, beside, groups } = contentOf(place);
  return [
    ...[...lists, ...below].flatMap(({ rows }) => rows),
    ...near,
    ...unlisted,
    ...tiles,
    ...[...beside, ...groups].flatMap(({ cards }) => cards),
  ];
}
/** What the page of a place has not shown yet, for the folds at its end. */
export function restOf(
  place: PlaceDocument,
  shown: readonly Pick<Row, "kind" | "name" | "href">[] = shownAbove(place),
): Part[] {
  // prettier-ignore
  // Whoever has a page tells the rest there. Without one, only the same kind of row is the same thing.
  const said = new Set(shown.map(({ kind, name, href }) => href ?? `${kind} ${name}`));
  const isSaid = ({ kind, name, href }: Row) => said.has(href ?? `${kind} ${name}`);
  const spotsOn = spotsFor(place);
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
