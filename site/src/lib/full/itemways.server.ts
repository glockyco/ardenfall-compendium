import type { Range, Source, Version } from "../../../../pipeline/src/publish/document.ts";
import { dropHere, dropLine } from "./drops.server.ts";
import { insidesOf } from "./insides.server.ts";
import { onlyFirst } from "./named.server.ts";
import { commonOf, isSomeone, joined, noteOf, rowOf, toldOf } from "./itemsources.server.ts";
import type { SourceGroup, SourceRow, VersionSources, WayRow } from "./itemsources.ts";
import type { Piece } from "./links.ts";
import { together } from "./oneplace.ts";
import { giver, isCrime, isKilling, isSteady, isTheft, isUnconfirmed, odds, placeKey, waysOf } from "./sources.ts"; // prettier-ignore
import { and, isPlaceName, one, several, splitPlace, spotName } from "./words.ts";

/** So many ways stand open without a choice between them. */
const MOST = 6;
/** So many of one kind stand open when there are more ways. */
const EACH = 3;
/** A fold that would hide only a few rows is left out. */
const FEW = 2;

/** One way to get an item: all containers of a place, or all places of a merchant, a person or a kind of creature. */
type Way = readonly [Source, ...Source[]];

const isContainer = ({ kind }: Source) => kind === "container" || kind === "body";
const shareOf = ({ chance }: Source) => (chance.kind === "certain" ? 1 : chance.any);
/** The spots of a source under the name of its place, because its row stands for several. */
const spotsOf = ({ spots, label, name }: SourceRow) => spots.map((spot) => ({ ...spot, name: label ?? name })); // prettier-ignore
/** `up to 40%`, or the chance itself when all have the same. */
function upTo(sources: readonly Source[]): string {
  const all = new Set(sources.map((source) => odds(shareOf(source))));
  const [most] = sources.map(shareOf).toSorted((a, b) => b - a);
  return all.size > 1 ? `up to ${odds(Math.min(most!, 0.99))}` : odds(most!);
}
const range = (from: number, to: number) => (from === to ? `${from}` : `${from} to ${to}`);

/** What tells the containers of one place apart: a lock or a crime holds only for some of them. */
const holderKey = (source: Source) =>
  isContainer(source) && source.place !== null
    ? [placeKey(source), isSteady(source), ...source.conditions.map(({ text }) => text)].join("|")
    : source;
/** The sources in their order, which begins with the least effort, with one way for all places of someone. */
function bundled(sources: readonly Source[]): Way[] {
  const keyOf = (source: Source) =>
    isSomeone(source) ? [source.kind, source.from, isSteady(source)].join("|") : holderKey(source);
  return [...Map.groupBy(sources, keyOf).values()].map((own) => own as [Source, ...Source[]]);
}

/**
 * The ways that a player is told first, in the order of effort. Those that always work come before a chance, and a
 * crime counts only where little else works. Without any, the three nearest chances stand there. How to buy it is
 * always among them.
 */
function chosenOf(all: readonly Way[]): readonly Way[] {
  // Nobody is sent to kill someone peaceful while anything else gives it.
  const gentle = all.filter(([first]) => !isKilling(first));
  const ways = gentle.length > 0 ? gentle : all;
  const steady = ways.filter(([first]) => isSteady(first));
  const honest = steady.filter(([first]) => !isCrime(first));
  if (all.length <= MOST && honest.length < EACH) return all;
  const kindOf = ([{ kind }]: Way) => (/^(?:lying|plant|container|body|start)$/.test(kind) ? "find" : kind); // prettier-ignore
  // A chest that hardly ever holds it is no better than the others.
  const isLikely = ([first]: Way) => !isContainer(first) || shareOf(first) >= 0.01;
  const chosen = new Set(
    steady.length === 0
      ? ways.filter((way, at) => at === 0 || isLikely(way)).slice(0, EACH)
      : [...Map.groupBy(honest, kindOf).values()].flatMap((own) => own.slice(0, EACH)),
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
  dropLine(way[0].page?.address, item, amountOf(way), way.length > 1 || way[0].count > 1);
/** How it is there, for a row that has no heading to say it. */
function howOf(way: Way, item: string): string | null {
  const [{ kind, count, amount, chance }] = way;
  const isMany = chance.kind === "certain" && count * amount.to > 1;
  const all = range(count * amount.from, count * amount.to);
  if (kind === "lying") return isMany ? `${all} lie there` : "Lies there";
  if (kind === "plant") return isMany ? `${all} grow there` : "Grows there";
  if (kind === "gift" && way.length > 1) return "Gift";
  return kind === "creature" && chance.kind === "certain" ? dropOf(way, item) : null;
}
/** What `howOf` would say in every row of a list, as one sentence above them. */
function howOfAll(ways: readonly Way[], item: string): string | null {
  const [first] = ways;
  if (!first || ways.length < EACH || ways.some(([{ kind }]) => kind !== first[0].kind)) return null; // prettier-ignore
  const { kind } = first[0];
  if (kind === "lying") return "It lies around in these places.";
  if (kind === "plant") return "It grows in these places.";
  const drops = new Set(ways.map((way) => dropOf([way[0], ...way], item)));
  const isDrop = kind === "creature" && ways.every(([source]) => isSteady(source)) && drops.size === 1; // prettier-ignore
  const [drop = ""] = drops;
  return isDrop && drop.startsWith("Each one ") ? `${drop.replace("Each one", "Each of them")}.` : null; // prettier-ignore
}

/** `Westford, Eastford and 21 more places`, with a link to each named one. Inside a sentence, it starts with `in`. */
function placesOf(sources: readonly Source[], isStart = true): Piece[] {
  const places = [...new Map(sources.flatMap(({ place }) => (place ? [[place.name, place] as const] : []))).values()]; // prettier-ignore
  const nearest = places.length <= EACH ? places : places.slice(0, 2);
  // "North of Westford and Westford" would read like a slip.
  const named = nearest.toSorted((a, b) => Number(isPlaceName(b.name)) - Number(isPlaceName(a.name))); // prettier-ignore
  const rest = places.length - named.length;
  return named.flatMap(({ name, address }, at) => {
    const isLast = at === named.length - 1 && rest === 0;
    const between = at === 0 ? "" : isLast ? " and " : ", ";
    const text = isStart && at === 0 ? name : spotName(name);
    const before = at === 0 && !isStart ? splitPlace(name)[0] : between;
    return [...(before ? [{ text: before }] : []), { text, href: `/places/${address}` }];
  }).concat(rest > 0 ? [{ text: ` and ${rest} more places` }] : []); // prettier-ignore
}

/** All containers of a place as a row, which names each kind with its chance. */
function holdersRow(way: Way, id: string, said: ReadonlySet<string>, isFolded: boolean): SourceRow {
  const [first] = way;
  const notes = way.map((source) => noteOf(source) ?? "");
  const row = rowOf(first, id, { said: new Set([...said, ...notes]), isFolded });
  const each = way.map((source) => `${giver(source)}${isSteady(source) ? "" : ` ${odds(shareOf(source))}`}`); // prettier-ignore
  const { many: _, value: __, unit: ___, lines, ...rest } = row;
  const [[, ...beside] = [], ...details] = lines;
  const sum = (end: "from" | "to") =>
    way.reduce((total, { count, amount }) => total + count * amount[end], 0);
  const none = way.reduce((left, source) => left * (1 - shareOf(source)), 1);
  return {
    ...rest,
    ...(isSteady(first)
      ? { many: range(sum("from"), sum("to")) }
      : { value: odds(1 - none), unit: "chance of at least one" }),
    lines: [[{ text: each.join(", ") }, ...beside], ...details],
    spots: way.flatMap((source) => rowOf(source, id, { said, isFolded }).spots),
  };
}

/** One way as a row. `said` holds the texts that stand above the list. */
function rowFor(way: Way, id: string, said: ReadonlySet<string>, item: string): WayRow {
  const [first, ...others] = way;
  const plain = { isSummed: false, isBulk: false };
  if (isContainer(first) && others.length > 0) return { ...holdersRow(way, id, said, false), ...plain }; // prettier-ignore
  const how = said.has(first.kind) ? null : howOf(way, item);
  if (others.length === 0) {
    const { lines, many, ...row } = rowOf(first, id, { said: how ? new Set([...said, noteOf(first) ?? ""]) : said, isFolded: false }); // prettier-ignore
    if (!how) return { ...row, ...(many ? { many } : {}), lines, ...plain };
    const count = first.kind === "creature" && first.count > 1 ? { many: `${first.count}` } : {};
    // Who drops it stands before the place. A place itself has one line for all that is to say.
    const [next = [], ...details] = lines;
    const here = first.kind === "creature" ? dropHere(first, item) : null;
    const [where, ...after] = next;
    const line =
      here && where
        ? [
            { text: here.before },
            { ...where, text: spotName(where.text) },
            { text: here.after },
            ...(after.length > 0 ? after : [{ text: "." }]),
          ]
        : next.length > 0
          ? joined([[{ text: `${how}.` }], next])
          : [{ text: how }];
    return { ...row, ...count, lines: [line, ...details], ...plain };
  }
  const notes = new Set(way.map(noteOf));
  const [note = null] = notes.size === 1 ? notes : [];
  const shared = commonOf(way).filter(({ text }) => !said.has(text));
  // What a kill costs stands after the sentence that asks for one.
  const asksToKill = shared.some(({ kind }) => kind === "kill");
  const common = shared.filter(({ kind }) => kind !== "bounty" || asksToKill);
  const own = new Set([...said, ...common.map(({ text }) => text), ...(note ? [note] : [])]);
  if (first.kind === "creature" && isSteady(first)) for (const each of notes) own.add(each ?? "");
  const isWhole = way.length <= EACH;
  // Of many places, the list of the others says when each of them has it again.
  if (!isWhole)
    for (const { conditions } of way)
      for (const { kind, text } of conditions) if (kind === "respawn") own.add(text);
  const rows = way.map((source) => rowOf(source, id, { said: own, isFolded: false }));
  const values = new Set(rows.map(({ value, unit }) => `${value} ${unit}`));
  /** What a player has to know of each place, after the line that names it. */
  const details = rows.map(({ lines }, at) => lines.slice(way[at]!.place ? 1 : 0));
  const isPlain = values.size === 1 && details.every(({ length }) => length === 0);
  const lines = joined([
    ...(how ? [[{ text: `${how}.` }]] : []),
    ...(note && !how && !said.has(note) ? [[{ text: note }]] : []),
    ...common.map((each) => toldOf(each, false)),
  ]);
  const prices = way.flatMap(({ price }) => price ?? []);
  const value =
    prices.length > 0
      ? { value: range(Math.min(...prices), Math.max(...prices)), unit: rows[0]!.unit! }
      : isSteady(first)
        ? {}
        : { value: upTo(way), unit: "chance" };
  /** A place with what a player has to know there. */
  const lineOf = ({ value: each, unit }: SourceRow, at: number) =>
    joined([
      [...placesOf([way[at]!]), { text: values.size > 1 && each ? `, ${each} ${unit}.` : "." }],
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
  const { label: _, many: __, unconfirmed, ...row } = rows[0]!;
  return {
    ...row,
    ...value,
    ...(unconfirmed ? { unconfirmed } : {}),
    lines: [lines, ...places].filter(({ length }) => length > 0),
    spots: rows.flatMap(spotsOf),
    isSummed: !isWhole,
    isBulk: false,
  };
}

/** One row for all containers, because each of them holds it only sometimes. */
function bulkOf(sources: readonly Source[], id: string, said: ReadonlySet<string>): WayRow {
  const rows = sources.map((source) => rowOf(source, id, { said, isFolded: false }));
  const honest = sources.filter((source) => !isTheft(source));
  const open = honest.length > 0 ? honest : sources;
  const best = open.reduce((a, b) => (shareOf(b) > shareOf(a) ? b : a));
  const counts = new Map<string, number>();
  for (const { from, count } of sources) counts.set(from!, (counts.get(from!) ?? 0) + count);
  const kinds = [...counts]
    .toSorted((a, b) => b[1] - a[1])
    .map(([name]) => several(name.startsWith("Body of ") ? "Bodie" : name).toLowerCase());
  const names = and(kinds.length > EACH ? [...kinds.slice(0, 2), "more"] : kinds);
  const places = new Set(sources.map(placeKey)).size;
  const { place, from, count, kind } = best;
  const doubt = best.conditions.find(({ kind }) => kind === "unconfirmed");
  // A few have a name of their own, such as `Gekki's Cache`.
  const own = from!.includes("'s ") ? from! : from!.toLowerCase();
  const inside = count > 1 ? `${count} ${several(own)}` : one(own);
  const what = kind === "body" ? `on ${count > 1 ? `${count} bodies` : "a body"}` : `in ${inside}`;
  const isEven = new Set(open.map((source) => odds(shareOf(source)))).size === 1;
  const where =
    places === 1
      ? what.charAt(0).toUpperCase() + what.slice(1)
      : `In ${places} places${isEven ? ", such as" : ". Most often"} ${what}`;
  return {
    id,
    name: names.charAt(0).toUpperCase() + names.slice(1),
    value: upTo(open),
    unit: "chance",
    lines: [
      [
        { text: `${where} ${place ? splitPlace(place.name)[0] : ""}` },
        ...(place
          ? [{ text: spotName(place.name), href: `/places/${place.address}` }] // prettier-ignore
          : []),
      ],
      ...(doubt && !said.has(doubt.text) ? [toldOf(doubt, false)] : []),
    ],
    ...(honest.length === 0 ? { isTheft: true } : {}),
    kind: "containers",
    ...(doubt ? { unconfirmed: doubt.text } : {}),
    spots: rows.flatMap(spotsOf),
    isSummed: true,
    isBulk: true,
  };
}

/** A place leads to its page, and everything else is someone or a quest. */
const isAbout = ({ href }: SourceRow) => !href?.startsWith("/places/");

/** What stands once above a list, and what its rows leave out for it. */
function commonTo(sources: readonly Source[], isFolded: boolean) {
  const common = commonOf(sources);
  const notes = new Set(sources.map(noteOf));
  const [note = null] = sources.length > 1 && notes.size === 1 ? notes : [];
  return {
    notes: [...(note === null ? [] : [[{ text: note }]]), ...common.map((each) => toldOf(each, isFolded))], // prettier-ignore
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
    rows: rows.map((row) => ({ ...row, lines: row.lines.map(first) })),
  };
}

/**
 * Every source of a version but its recipes. First the few ways that a player is told, then all others, and at the
 * end what nobody has confirmed. Lists and the search name the first source, which the first row holds.
 */
export function sourcesOf(
  { name, sources: all }: Pick<Version, "name" | "sources">,
  at: number,
): VersionSources {
  const sources = all.filter(({ recipe }) => !recipe);
  const sure = sources.filter((source) => !isUnconfirmed(source));
  const doubted = sources.filter(isUnconfirmed);
  const told = sure.length > 0 ? sure : doubted;
  if (told.length === 0) return { notes: [], rows: [], rest: [], unsure: { notes: [], rows: [] }, insides: [] }; // prettier-ignore
  let count = 0;
  const nextId = () => `source-${at + 1}-${++count}`;

  const isChance = (source: Source) => isContainer(source) && !isSteady(source);
  const hasBulk = told.filter(isChance).length > EACH;
  const isNone = !told.some(isSteady);
  // Where nothing always works, a chest can be the best chance.
  const chosen = chosenOf(bundled(hasBulk && !isNone ? told.filter((source) => !isChance(source)) : told)); // prettier-ignore
  const near = new Set(chosen.flat());
  const bulk = hasBulk ? told.filter((source) => isChance(source) && !near.has(source)) : [];
  const isWhole = (way: Way) => way.length <= EACH || isContainer(way[0]);
  const whole = new Set(chosen.filter(isWhole).flat());
  const others = told.filter((source) => !whole.has(source));
  const isShort = others.length <= FEW;
  const shown = isShort ? [...chosen, ...others.map((source): Way => [source])] : chosen;

  const { notes, said } = commonTo([...shown.flat(), ...(isShort ? [] : bulk)], false);
  const how = bulk.length > 0 ? null : howOfAll(shown, name);
  if (how) {
    notes.unshift([{ text: how }]);
    said.add(shown[0]![0].kind);
  }
  const listOf = (some: readonly Source[], isFolded: boolean) => {
    const above = commonTo(some, isFolded);
    return once({
      notes: above.notes,
      rows: together(
        [...Map.groupBy(some, holderKey).values()].map((own) =>
          own.length > 1
            ? holdersRow(own as [Source, ...Source[]], nextId(), above.said, isFolded)
            : rowOf(own[0]!, nextId(), { said: above.said, isFolded }),
        ),
        isAbout,
        true,
      ),
    });
  };
  const rows = [
    ...together(
      shown.map((way) => rowFor(way, nextId(), said, name)),
      isAbout,
    ),
    ...(bulk.length > 0 && !isShort ? [bulkOf(bulk, nextId(), said)] : []),
  ];
  const rest = isShort
    ? []
    : waysOf(others).map(({ id, title, rows }): SourceGroup => ({ id, title, ...listOf(rows, false) })); // prettier-ignore
  const unsure =
    sure.length > 0 && doubted.length > 0
      ? listOf(
          waysOf(doubted).flatMap(({ rows }) => rows),
          true,
        )
      : { notes: [], rows: [] };
  return {
    ...once({ notes, rows }),
    rest,
    unsure,
    insides: insidesOf([...rows, ...rest.flatMap((group) => group.rows), ...unsure.rows]),
  };
}
