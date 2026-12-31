import { whoseBody } from "../../../../pipeline/src/publish/nameless.ts";
import {
  chanceIn,
  holdersAt,
  partsOf,
  partsText,
  wholeOf,
} from "../../../../pipeline/src/publish/chances.ts";
import type {
  Condition,
  Range,
  Source,
  Version,
} from "../../../../pipeline/src/publish/document.ts";
import { amountIn, carriersAt, dropHere, dropLine, isDroppedByAll } from "./drops.server.ts";
import { insideOf, textAbout } from "./houses.server.ts";
import { insidesOf } from "./insides.server.ts";
import { flightFor } from "./ways.server.ts";
import { onlyFirst } from "./named.server.ts";
import { alsoOf, commonOf, noteOf, rowOf, toldOf } from "./itemsources.server.ts";
import { valueBehind } from "./values.server.ts";
import type { Find, Home, SourceGroup, SourceRow, VersionSources, WayRow } from "./itemsources.ts";
import { joined, type Piece } from "./links.ts";
import { type Joint, together } from "./oneplace.ts";
import { items, people } from "./documents.server.ts";
import { pocketOf } from "./thefts.server.ts";
import { eachOdds, eachValueOf, giver, holdersOf, isCostly, isKilling, isSomeone, isSteady, isTaking, isTheft, isTimed, odds, placeKey, range, secretIn, shareOf, TOGETHER, togetherOf, told as sayTold, type WayGroup, waysOf } from "./sources.ts"; // prettier-ignore
import {
  beforePlace,
  and,
  capitalized,
  lower,
  placesInText,
  several,
  splitPlace,
  spotName,
} from "./words.ts";
import { placePath } from "./placelinks.ts";

/** So many ways stand open without a choice between them. */
const MOST = 6;
/** So many of one kind stand open when there are more ways. */
const EACH = 3;
/** A fold that would hide only a few rows is left out. */
const FEW = 2;

/** One way to get an item: all containers of a place, or all places of a merchant, a person or a kind of creature. */
type Way = readonly [Source, ...Source[]];

const isContainer = ({ kind }: Source) => kind === "container" || kind === "body";
/** Whether someone leaves it when they are dead. */
const isDrop = ({ kind, place }: Source) =>
  place !== null && (kind === "creature" || kind === "person");
/** A source with the chance of one of its containers or creatures. */
const oneOf = (source: Source): Source =>
  source.chance.kind === "certain" ? source : { ...source, chance: { ...source.chance, any: source.chance.each.to } }; // prettier-ignore
/** The spots of a source under the name of its place, because its row stands for several. */
const spotsOf = ({ spots, label, name }: SourceRow) => spots.map((spot) => ({ ...spot, name: label ?? name })); // prettier-ignore
/** `up to 40%`, or the chance itself when all have the same. */
function upTo(sources: readonly Source[]): string {
  const all = new Set(sources.map((source) => odds(shareOf(source))));
  const [most] = sources.map(shareOf).toSorted((a, b) => b - a);
  return all.size > 1 ? `up to ${odds(Math.min(most!, 0.99))}` : odds(most!);
}

/** What tells the containers of one place apart: a lock or a crime holds only for some of them. */
const holderKey = (source: Source) =>
  isDrop(source)
    ? `${source.kind}|${source.from}`
    : isContainer(source) && source.place !== null
      ? [placeKey(source), isSteady(source), ...source.conditions.map(({ text }) => text)].join("|")
      : source;
/** The sources in their order, which begins with the least effort, with one way for all places of someone. */
function bundled(sources: readonly Source[]): Way[] {
  const keyOf = (source: Source) =>
    isSomeone(source) && !isDrop(source)
      ? [source.kind, source.from, isSteady(source)].join("|")
      : holderKey(source);
  return [...Map.groupBy(sources, keyOf).values()].map(bestFirst);
}
/** The places of a creature begin with the best one. Everything else keeps its order, which begins with the least effort. */
const bestFirst = (own: readonly Source[]) =>
  (isDrop(own[0]!) ? own.toSorted((a, b) => shareOf(oneOf(b)) - shareOf(oneOf(a))) : own) as [Source, ...Source[]]; // prettier-ignore

/** Whether a player searches or picks up something. Everything else has someone behind it. */
const isFind = ([{ kind }]: Way) => /^(?:lying|plant|container|body|start)$/.test(kind);
const isHonest = ([first]: Way) => isSteady(first) && !isCostly(first);
const most = (way: Way) => way.reduce((sum, { count, amount }) => sum + count * amount.to, 0);
/** The finds of the nearest places, because all finds in a place share a row. Of money, those with the most of it. */
function nearest(finds: readonly Way[], isMoney: boolean): Way[] {
  const places = [...Map.groupBy(finds, ([first]) => placeKey(first) ?? giver(first)).values()];
  const [first = [], ...others] = places;
  const sum = (ways: readonly Way[]) => ways.reduce((total, way) => total + most(way), 0);
  const order = isMoney ? others.toSorted((a, b) => sum(b) - sum(a)) : others;
  return [first, ...order].slice(0, EACH).flat();
}
/**
 * The ways that a player is told first, in the order of effort. Those that always work come before a chance, and a
 * crime counts only where little else works. Without any, the three nearest chances stand there. How to buy it is
 * always among them.
 */
function chosenOf(all: readonly Way[], isMoney: boolean): readonly Way[] {
  // Nobody is sent to kill someone peaceful while anything else gives it.
  const gentle = all.filter(([first]) => !isKilling(first));
  const ways = gentle.length > 0 ? gentle : all;
  const steady = ways.filter(([first]) => isSteady(first));
  const honest = steady.filter(isHonest);
  if (all.length <= MOST && honest.length < EACH) return all;
  // A chest that hardly ever holds it is no better than the others.
  const isLikely = ([first]: Way) => !isContainer(first) || shareOf(first) >= 0.01;
  const chosen = new Set(
    steady.length === 0
      ? ways.filter((way, at) => at === 0 || isLikely(way)).slice(0, EACH)
      : [
          ...nearest(honest.filter(isFind), isMoney),
          ...[...Map.groupBy(honest.filter((way) => !isFind(way)), ([{ kind }]) => kind).values()].flatMap((own) => own.slice(0, EACH)), // prettier-ignore
        ],
  );
  for (const way of steady) if (chosen.size < EACH) chosen.add(way);
  const isShop = ([{ kind }]: Way) => kind === "shop";
  const shop = ways.find(isShop);
  if (shop && ![...chosen].some(isShop)) chosen.add(shop);
  return ways.filter((way) => chosen.has(way));
}

/** How many one of them drops, over all places. */
function amountOf(way: Way): Range {
  const amounts = way.map(({ amount }) => amount);
  return { from: Math.min(...amounts.map(({ from }) => from)), to: Math.max(...amounts.map(({ to }) => to)) }; // prettier-ignore
}
const dropOf = (way: Way, item: string) =>
  dropLine(way[0], item, amountOf(way), way.length > 1 || way[0].count > 1);
/** What the guide says of the one spot of a quest item, which the page of its place says too. */
function toldThere({ kind, place }: Source, item: string): string | null {
  if (!place || !/^(?:gift|lying|plant)$/.test(kind)) return null;
  const own = Object.entries(textAbout(place.address)?.things ?? {}).find(([address]) => items.get(address)?.name === item); // prettier-ignore
  return own?.[1] ?? null;
}
/** How it is there, for a row that has no heading to say it. */
function howOf(way: Way, item: string): string | null {
  const [{ kind, count, amount, chance }] = way;
  const isMany = chance.kind === "certain" && count * amount.to > 1;
  const all = range({ from: count * amount.from, to: count * amount.to });
  const house = insideOf(way[0]);
  const written = way.length === 1 ? toldThere(way[0], item) : null;
  if (written) return written;
  // The row names the place, and a single thing there needs no words.
  if (kind === "lying")
    return isMany || house ? `You find ${isMany ? all : "it"} ${house ?? "there"}` : null;
  if (kind === "plant") return isMany ? `${all} grow there` : "One grows there";
  if (kind === "gift" && way.length > 1) return "Gift";
  return kind === "creature" && chance.kind === "certain" ? dropOf(way, item) : null;
}
/** What `howOf` would say in every row of a list, as one sentence above them. */
function howOfAll(ways: readonly Way[], item: string): string | null {
  const [first] = ways;
  if (!first || ways.length < EACH || ways.some(([{ kind }]) => kind !== first[0].kind)) return null; // prettier-ignore
  const { kind } = first[0];
  if (kind === "lying") return "You find it in these places.";
  if (kind === "plant") return "It grows in these places.";
  if (kind !== "creature" || !ways.every(([source]) => isSteady(source) && isDroppedByAll(source, item))) return null; // prettier-ignore
  const amounts = new Set(ways.map((way) => amountIn(amountOf(way))));
  return amounts.size === 1 ? `Each of them drops ${[...amounts][0]}.` : null;
}

/** `In Westford, north and west of Eastford and in 21 more places`, with a link to each named one. One alone is only its name. */
function placesOf(sources: readonly Source[], isStart = true): Piece[] {
  const places = [...new Map(sources.flatMap(({ place }) => (place ? [[place.name, place] as const] : []))).values()]; // prettier-ignore
  const [only, ...others] = places;
  if (only && others.length === 0 && isStart) return [{ text: only.name, href: placePath(only) }];
  const named = placesInText(places.length <= EACH ? places : places.slice(0, 2));
  const rest = places.length - named.reduce((sum, { count }) => sum + count, 0);
  return named.flatMap(({ before, name, place }, at): Piece[] => {
    const isLast = at === named.length - 1 && rest === 0;
    const between = beforePlace(named.map((one) => one.name), at, isLast);
    const [lead, text] = isStart && at === 0 ? (before ? [capitalized(before), name] : ["", capitalized(name)]) : [`${between}${before}`, name]; // prettier-ignore
    return [...(lead ? [{ text: lead }] : []), { text, href: placePath(place) }];
  }).concat(rest > 0 ? [{ text: ` and in ${rest} more places` }] : []); // prettier-ignore
}

/** Containers of one name as one, since `Chest (2) and Chest` says less than `Chest (3)`. */
const alike = (sources: readonly Source[]): Source[] =>
  [...Map.groupBy(sources, ({ from }) => from).values()].map((same) => ({ ...same[0]!, count: same.reduce((sum, { count }) => sum + count, 0) })); // prettier-ignore

/** All containers of a place as a row. Those with the same chance stand together. */
function holdersRow(way: Way, id: string, said: ReadonlySet<string>): SourceRow {
  const [first] = way;
  const notes = way.map((source) => noteOf(source) ?? "");
  const row = rowOf(first, id, new Set([...said, ...notes]));
  const { many: _, value: __, unit: ___, what: ____, together: _____, ...rest } = row;
  const spots = way.flatMap((source) => rowOf(source, id, said).spots);
  const house = insideOf({ ...first, spots: way.flatMap((source) => source.spots) });
  const namesOf = (sources: readonly Source[]) =>
    [and(alike(sources).map(giver)), ...(house ? [house] : [])].join(" ");
  if (isSteady(first)) {
    const sum = (end: "from" | "to") =>
      way.reduce((total, { count, amount }) => total + count * amount[end], 0);
    return { ...rest, many: range({ from: sum("from"), to: sum("to") }), what: namesOf(way), spots }; // prettier-ignore
  }
  const finds = [...Map.groupBy(way, (source) => JSON.stringify(eachValueOf(source))).values()].map(
    (same): Find => {
      const { value, unit } = eachValueOf(same[0]!);
      return { what: namesOf(same), value: value!, unit: unit!, takes: [] };
    },
  );
  const [only] = finds;
  return {
    ...rest,
    ...(finds.length > 1
      ? { finds }
      : { what: only!.what, value: only!.value!, unit: only!.unit! }),
    together: togetherOf(shareOf({ ...first, chance: chanceIn(way) })),
    spots,
  };
}

/** Such as `2 of 3` or `17% to 33%`, for one of those in a place. */
const chanceOf = (source: Source, item: string): string =>
  carriersAt(source, item) ??
  (source.chance.kind === "certain" ? "Always" : eachOdds(source.chance.each));
/** How a player takes it off someone, when that differs only in how many of them are there. */
function takingOf(way: Way): Condition | undefined {
  const all = way.map(({ conditions }) => conditions.find(isTaking));
  const kindOf = (one: (typeof all)[number]) => one && [one.kind, one.isWorn, one.isInPockets, one.isInPocketsUnworn, one.who].join(); // prettier-ignore
  if (all.includes(undefined) || new Set(all.map(kindOf)).size > 1) return undefined;
  return all[
    Math.max(
      0,
      way.findIndex(({ count }) => count > 1),
    )
  ];
}
/** When all that leave it by chance come back, and none of the others does. */
function returnOf(way: Way): Condition | undefined {
  const isBack = ({ kind }: Condition) => kind === "respawn";
  const [lucky = [], sure = []] = [false, true].map((isSure) =>
    way.filter(({ chance }) => (chance.kind === "certain") === isSure),
  );
  const back = lucky[0]?.conditions.find(isBack);
  const isShared = lucky.every(({ conditions }) => conditions.some(({ text }) => text === back?.text)); // prettier-ignore
  return isShared && sure.length > 0 && !sure.some(({ conditions }) => conditions.some(isBack)) ? back : undefined; // prettier-ignore
}
/** All places where someone leaves it, as one row with a line for each of them. What they share stands above the lines. */
function dropsRow(places: Way, id: string, said: ReadonlySet<string>, item: string): SourceRow {
  const rankOf = (source: Source) => (carriersAt(source, item) === null ? shareOf(oneOf(source)) : 0.99); // prettier-ignore
  const way = places.toSorted((a, b) => rankOf(b) - rankOf(a)) as [Source, ...Source[]];
  const [first] = way;
  const taking = takingOf(way);
  const shared = commonOf(way).filter(({ text }) => !said.has(text) && text !== taking?.text);
  const own = new Set([...said, ...shared.map(({ text }) => text), ...way.map((source) => noteOf(source) ?? "")]); // prettier-ignore
  const back = returnOf(way);
  if (back) own.add(back.text);
  if (taking) for (const { conditions } of way) own.add(conditions.find(isTaking)!.text);
  const rows = way.map((source) => rowOf(source, id, own));
  const values = way.map((source) => chanceOf(source, item));
  const amounts = way.map(({ amount }) => amountIn(amount));
  const [isAlike, isEven] = [values, amounts].map((all) => new Set(all).size === 1) as [boolean, boolean]; // prettier-ignore
  const isSure = isAlike && values[0] === "Always";
  // Everyone knows how to take something off a creature.
  const isTaken = first.kind === "person" && taking !== undefined && !said.has(taking.text);
  const isTold = said.has(first.kind) || isTaken;
  const drops = isEven && (amounts[0] !== "it" || (isSure && !isTold)) ? [`Each of them drops ${amounts[0]}.`] : []; // prettier-ignore
  const each = way.map(({ place, count }, at) => ({
    name: place!.name,
    href: placePath(place!),
    count,
    ...(isAlike ? {} : { value: values[at]! }),
    notes: joined([
      ...(isEven || amounts[at] === "it" ? [] : [[{ text: `Drops ${amounts[at]}.` }]]),
      ...rows[at]!.lines,
    ]),
  }));
  const homes = [
    ...Map.groupBy(each, ({ count: _, ...home }) => JSON.stringify(home)).values(),
  ].map((same): Home => {
    const { count: _, ...home } = same[0]!;
    const count = same.reduce((sum, one) => sum + one.count, 0);
    return { ...home, ...(count > 1 ? { many: `${count}` } : {}) };
  });
  const { name, href, kind, face } = rows[0]!;
  return {
    id,
    name,
    kind,
    ...(href ? { href } : {}),
    ...(face ? { face } : {}),
    ...(rows.every(({ isTheft }) => isTheft) ? { isTheft: true } : {}),
    ...(isAlike && !isSure ? { value: values[0]!, unit: KILL } : {}),
    // Places that ask for the same stand together, so that the list says it once for them.
    homes: [...Map.groupBy(homes, ({ value, notes }) => JSON.stringify([value, notes])).values()].flat(), // prettier-ignore
    lines: [
      joined([
        ...(taking && isTaken ? [toldOf(taking)] : []),
        ...drops.map((text) => [{ text }]),
        ...shared.filter((one) => one.kind !== "theft").map((one) => toldOf(one)),
        ...(isAlike
          ? []
          : [
              [{ text: "The percentages are the chance per kill." }],
              ...(back
                ? [
                    [
                      {
                        text: `Those with a chance ${lower(sayTold(back)).replace(/^comes/, "come")}`,
                      },
                    ],
                  ]
                : []),
            ]),
      ]),
    ].filter(({ length }) => length > 0),
    spots: rows.flatMap(spotsOf),
  };
}
/** What stands behind the chance of someone in several places. */
const KILL = "chance per kill";

/** One way as a row. `said` holds the texts that stand above the list. */
function rowFor(way: Way, id: string, said: ReadonlySet<string>, item: string): WayRow {
  const [first, ...others] = way;
  const plain = { isSummed: false, isBulk: false };
  if (isDrop(first) && others.length > 0) return { ...dropsRow(way, id, said, item), ...plain };
  if (isContainer(first) && others.length > 0) return { ...holdersRow(way, id, said), ...plain }; // prettier-ignore
  const how = said.has(first.kind) ? null : howOf(way, item);
  if (others.length === 0) {
    const row = rowOf(first, id, how ? new Set([...said, noteOf(first) ?? ""]) : said);
    if (!how) return { ...row, ...plain };
    const { many: _, ...rest } = row;
    // Who drops it stands before the place.
    if (first.kind === "creature") {
      const here = dropHere(first, item);
      const [where] = row.at ?? [];
      return {
        ...rest,
        ...(first.count > 1 ? { many: `${first.count}` } : {}),
        ...(where && here
          ? {
              at: [
                { text: here.before },
                { ...where, text: spotName(where.text) },
                { text: here.after },
              ],
            }
          : { what: how }),
        ...plain,
      };
    }
    return { ...rest, what: how, ...plain };
  }
  const notes = new Set(way.map(noteOf));
  const [note = null] = notes.size === 1 ? notes : [];
  const shared = commonOf(way).filter(({ text }) => !said.has(text));
  // What a kill costs stands after the sentence that asks for one.
  const asksToKill = shared.some((each) => isTaking(each));
  const common = shared.filter(({ kind }) => kind !== "bounty" || asksToKill);
  const own = new Set([...said, ...common.map(({ text }) => text), ...(note ? [note] : [])]);
  if (first.kind === "creature" && isSteady(first)) for (const each of notes) own.add(each ?? "");
  const isWhole = way.length <= EACH;
  // Of many places, the list of the others says when each of them has it again.
  if (!isWhole)
    for (const { conditions } of way)
      for (const { kind, text } of conditions) if (kind === "respawn") own.add(text);
  const rows = way.map((source) => rowOf(source, id, own));
  const values = new Set(rows.map(({ value, unit }) => `${value} ${unit}`));
  /** What a player has to know of each place, after its name. */
  const details = rows.map(({ lines }) => lines);
  const isPlain = values.size === 1 && details.every(({ length }) => length === 0);
  const linesFor = (conditions: readonly Condition[]) =>
    joined([
      ...(how ? [[{ text: `${how}.` }]] : []),
      ...(note && !how && !said.has(note) ? [[{ text: note }]] : []),
      ...conditions.map((each) => toldOf(each)),
    ]);
  const prices = way.flatMap(({ price }) => price ?? []);
  const value =
    prices.length > 0
      ? { value: range({ from: Math.min(...prices), to: Math.max(...prices) }), asks: way.flatMap((one) => valueBehind(one).asks ?? []), unit: rows[0]!.unit! } // prettier-ignore
      : isSteady(first)
        ? {}
        : values.size === 1
          ? { value: rows[0]!.value!, unit: rows[0]!.unit! }
          : { value: upTo(way.map(oneOf)), unit: way.some(({ count }) => count > 1) ? "chance each" : "chance" }; // prettier-ignore
  /** A place with what a player has to know there. */
  const lineOf = ({ value: each, asks, unit }: SourceRow, at: number) =>
    joined([
      [
        ...placesOf([way[at]!]),
        // The chance of a day says the same number.
        ...(values.size > 1 &&
        each &&
        !way[at]!.conditions.some((one) => one.kind === "appears" && one.share === each)
          ? [{ text: ", " }, { text: each, ...(asks ? { asks } : {}) }, { text: ` ${unit}.` }]
          : [{ text: "." }]),
      ],
      ...details[at]!,
    ]);
  const away = others.filter(({ place }) => place?.name !== first.place?.name);
  const places = isPlain
    ? [placesOf(way)]
    : isWhole
      ? rows.map(lineOf)
      : [
          lineOf(rows[0]!, 0),
          ...(away.length > 0 ? [[{ text: "Also " }, ...placesOf(away, false)]] : []),
        ];
  const { label: _, many: __, what: ___, at: ____, ways: _____, together: ______, also: _______, ...row } = rows[0]!; // prettier-ignore
  const linesWith = (conditions: readonly Condition[]) =>
    [linesFor(conditions), ...places].filter(({ length }) => length > 0);
  return {
    ...row,
    ...value,
    lines: linesWith(common),
    ...(asksToKill ? { also: { lines: linesWith(common.map(alsoOf)) } } : {}),
    spots: rows.flatMap(spotsOf),
    isSummed: !isWhole,
    isBulk: false,
  };
}

/** One row for all containers, because each of them holds it only sometimes. */
function bulkOf(sources: readonly Source[], id: string, said: ReadonlySet<string>): WayRow {
  const rows = sources.map((source) => rowOf(source, id, said));
  const honest = sources.filter((source) => !isTheft(source));
  const open = honest.length > 0 ? honest : sources;
  const told = (source: Source) => odds(Math.min(shareOf(source), 0.99));
  /** Each place counts as a whole, as in its own row, without what belongs to someone where it has anything else. */
  const wholesOf = (some: readonly Source[]) => [...Map.groupBy(some, placeKey).values()].map(([own]) => wholeOf(own!, sources)); // prettier-ignore
  const fair = wholesOf(open);
  const value = told(fair.reduce((most, one) => (shareOf(one) > shareOf(most) ? one : most)));
  // Of places with the same chance, the first one takes the least effort.
  const best = fair.find((source) => told(source) === value)!;
  const stolen = Map.groupBy(sources, placeKey).values().map((own) => shareOf({ ...best, chance: chanceIn(own) })); // prettier-ignore
  const isBetterStolen = odds(Math.min(Math.max(...stolen), 0.99)) !== value;
  const places = isBetterStolen ? fair : wholesOf(sources);
  const counts = new Map<string, number>();
  for (const { from, count } of sources) counts.set(from!, (counts.get(from!) ?? 0) + count);
  const kinds = [...counts]
    .toSorted((a, b) => b[1] - a[1])
    .map(([name]) => (whoseBody(name) === null ? several(name) : "bodies"));
  const names = and(kinds.length > EACH ? [...kinds.slice(0, 2), "more"] : kinds);
  const { place } = best;
  const height = best.conditions.find(({ kind }) => kind === "away");
  const searched = holdersAt(
    open.find((source) => placeKey(source) === placeKey(best))!,
    sources,
  );
  const what = holdersOf(searched);
  const parts = partsText(partsOf(searched));
  const alike = places.filter((source) => told(source) === value).length - 1;
  // One place stands for all with its chance.
  const where =
    places.length === 1
      ? capitalized(what)
      : `The best of them${isBetterStolen ? " without stealing" : ""}: ${what}`;
  const counted = (count: number) => `${count} other place${count === 1 ? " is" : "s are"}`;
  // What only some of them ask for stands before the other places, or "them" would mean those.
  const after = `.${parts === null ? "" : ` ${parts}`}${alike > 0 ? ` ${counted(alike)} just as good.` : ""}`;
  return {
    id,
    name: capitalized(names),
    value,
    unit: "chance",
    lines: [
      [
        { text: `${where}${place ? ` ${splitPlace(place.name)[0]}` : ""}` },
        ...(place ? [{ text: spotName(place.name), href: placePath(place) }] : []),
        { text: after },
      ],
      ...(height && !said.has(height.text) ? [toldOf(height)] : []),
    ],
    ...(honest.length === 0 ? { isTheft: true } : {}),
    kind: "containers",
    spots: rows.flatMap(spotsOf),
    isSummed: true,
    isBulk: true,
  };
}

/** A place leads to its page, and everything else is someone or a quest. */
const isAbout = ({ href }: SourceRow) => !href?.startsWith("/places/");

/** What stands once above a list, and what its rows leave out for it. */
function commonTo(sources: readonly Source[]) {
  const plants = sources.filter(({ kind }) => kind === "plant");
  const isMixed = plants.length < sources.length;
  // How plants grow back names them, so it can stand above other things too.
  const common = [
    ...commonOf(sources),
    ...(isMixed ? commonOf(plants).filter(({ kind }) => kind === "regrows") : []),
  ];
  const notes = new Set(sources.map(noteOf));
  const [note = null] = sources.length > 1 && notes.size === 1 ? notes : [];
  return {
    notes: [...(note === null ? [] : [[{ text: note }]]), ...common.map((each) => toldOf(each))], // prettier-ignore
    said: new Set([...common.map(({ text }) => text), ...(note === null ? [] : [note])]),
  };
}

/** Many rows ask for the same quest or the same talk, which is a link only in the first of them. */
function once<T extends SourceRow>({ notes, rows }: { notes: Piece[][]; rows: T[] }) {
  const seen = new Set(rows.flatMap(({ href }) => href ?? []));
  const isAsked = ({ href = "" }: Piece) => /^\/(?:quests|people|factions)\//.test(href);
  const first = (pieces: Piece[]) => pieces.flatMap((piece) => (isAsked(piece) ? onlyFirst([piece], seen) : [piece])); // prettier-ignore
  return {
    notes: notes.map(first),
    rows: rows.map(({ also: _, ...row }) => ({
      ...row,
      ...(row.at ? { at: first(row.at) } : {}),
      ...(row.finds ? { finds: row.finds.map((find) => ({ ...find, takes: first(find.takes) })) } : {}), // prettier-ignore
      lines: row.lines.map(first),
    })),
  };
}

/** What comes only at one point of the game has a list of its own, so that the point stands once above it. */
function byMoment({ id, title, rows }: WayGroup): WayGroup[] {
  const momentOf = ({ conditions }: Source) => {
    const moment = conditions.find(isTimed);
    return moment && `${moment.text} ${secretIn(moment) ?? ""}`;
  };
  const later = [...Map.groupBy(rows, momentOf)].flatMap(([moment, own]) =>
    moment !== undefined && own.length >= EACH && own.length < rows.length ? [own] : [],
  );
  const plain = rows.filter((row) => !later.some((own) => own.includes(row)));
  return [
    ...(plain.length > 0 ? [{ id, title, rows: plain }] : []),
    ...later.map((own, at) => ({
      id: `${id}-later-${at + 1}`,
      title: `${title} later`,
      rows: own,
    })),
  ];
}

/**
 * Every source of a version but its recipes. First the few ways that a player is told, then all others. Lists and the
 * search name the first source, which the first row holds.
 */
export function sourcesOf(
  { name, sources: all }: Pick<Version, "name" | "sources">,
  at: number,
  /** What stands beside the sources on the same map, such as the door of a key. */
  others: readonly Pick<SourceRow, "spots">[],
  /** For money, the largest sums count more than the nearest ones. */
  isMoney = false,
): VersionSources {
  const told = all.filter(({ recipe }) => !recipe);
  if (told.length === 0) return { notes: [], rows: [], rest: [], insides: insidesOf(others) };
  let count = 0;
  /** What each row stands for. */
  const own = new Map<string, readonly Source[]>();
  const nextId = (way: readonly Source[]) => {
    const id = `source-${at + 1}-${++count}`;
    own.set(id, way);
    return id;
  };
  /** What several finds in a place give together, as lists and the search have it. */
  const togetherIn = (rows: readonly SourceRow[]): Joint | null => {
    const all = rows.flatMap(({ id }) => own.get(id)!);
    const honest = all.filter((source) => !isTheft(source));
    const open = honest.length > 0 ? honest : all;
    // A single find says its chance itself.
    if (!all.every(isChance) || open.reduce((sum, { count }) => sum + count, 0) < 2) return null;
    const share = shareOf(wholeOf(open[0]!, all));
    // Three numbers of 1% beside a sum of 2% look like a mistake, and nobody opens only one of the chests.
    const isAlike = new Set(all.flatMap(({ chance }) => (chance.kind === "certain" ? [] : [odds(chance.each.from), odds(chance.each.to)]))).size === 1; // prettier-ignore
    if (isAlike && open.length === all.length && all.every(({ amount }) => amount.to === 1))
      return { value: odds(share), unit: TOGETHER };
    return { text: togetherOf(share, open.length < all.length ? " without stealing" : "") };
  };

  /** Who has it in their pockets, with what the chance of a thief depends on. */
  const pocketed = <T extends SourceRow>(row: T): T => {
    const holder = own.get(row.id)?.find(({ conditions }) => conditions.some((one) => isTaking(one) && one.isInPockets)); // prettier-ignore
    const person = people.get(holder?.page?.address ?? "");
    const thing = person?.carries.find(({ item }) => item.name === name);
    const pocket = person && thing && pocketOf(person, thing);
    return pocket ? { ...row, pocket } : row;
  };

  const isChance = (source: Source) => isContainer(source) && !isSteady(source);
  const hasBulk = told.filter(isChance).length > EACH;
  const isNone = !told.some(isSteady);
  // Where nothing always works, a chest can be the best chance.
  const ways = bundled(hasBulk && !isNone ? told.filter((source) => !isChance(source)) : told);
  const best = new Set(chosenOf(ways, isMoney));
  // A place has one row and one chance, so all its containers come with the first of them.
  const searched = new Set([...best].flatMap(([first]) => (isChance(first) ? placeKey(first) ?? [] : []))); // prettier-ignore
  const chosen = ways.filter((way) => best.has(way) || (isChance(way[0]) && searched.has(placeKey(way[0])!))); // prettier-ignore
  const near = new Set(chosen.flat());
  const bulk = hasBulk ? told.filter((source) => isChance(source) && !near.has(source)) : [];
  const isWhole = (way: Way) => way.length <= EACH || isContainer(way[0]) || isDrop(way[0]);
  const whole = new Set(chosen.filter(isWhole).flat());
  const left = told.filter((source) => !whole.has(source));
  /** Nobody needs a chance while the fold holds something that always lies there. */
  const isBulkTold = bulk.length > 0 && !ways.some((way) => isFind(way) && isHonest(way) && !best.has(way)); // prettier-ignore
  const isShort = left.length <= FEW;
  const shown = isShort ? [...chosen, ...left.map((source): Way => [source])] : chosen;

  const isBulkShown = isBulkTold && !isShort;
  const { notes, said } = commonTo([...shown.flat(), ...(isBulkShown ? bulk : [])]);
  const how = bulk.length > 0 ? null : howOfAll(shown, name);
  if (how) {
    notes.unshift([{ text: how }]);
    said.add(shown[0]![0].kind);
  }
  const listOf = (some: readonly Source[]) => {
    const above = commonTo(some);
    return once({
      notes: above.notes,
      rows: together(
        [...Map.groupBy(some, holderKey).values()].map((same) =>
          same.length > 1 && isDrop(same[0]!)
            ? dropsRow(bestFirst(same), nextId(same), above.said, name)
            : same.length > 1
              ? holdersRow(same as [Source, ...Source[]], nextId(same), above.said)
              : rowOf(same[0]!, nextId(same), above.said),
        ),
        isAbout,
        togetherIn,
        true,
      ).map(pocketed),
    });
  };
  const rows = [
    ...together(
      shown.map((way) => rowFor(way, nextId(way), said, name)),
      isAbout,
      togetherIn,
    ).map(pocketed),
    ...(isBulkShown ? [bulkOf(bulk, nextId(bulk), said)] : []),
  ];
  const rest = isShort
    ? []
    : waysOf(left).flatMap(byMoment).map(({ id, title, rows }): SourceGroup => ({ id, title, ...listOf(rows) })); // prettier-ignore
  const first = flightFor(shown.flat());
  const flight = first ?? flightFor(left);
  return {
    ...once({ notes, rows }),
    rest,
    ...(flight ? { flight: { pieces: flight, isOpen: first !== undefined } } : {}),
    insides: insidesOf([...others, ...rows, ...rest.flatMap((group) => group.rows)]),
  };
}
