import { itemUrl } from "./itemlinks.server.ts";
import type {
  CastLink,
  CastItem,
  Condition,
  DayPart,
  PersonDocument,
  Spot,
} from "../../../../pipeline/src/publish/document.ts";
import { textOfOpening } from "../../../../pipeline/src/publish/openings.ts";
import { amountOf, grouped } from "../../../../pipeline/src/publish/numbers.ts";
import { theOwn } from "../../../../pipeline/src/publish/roles.ts";
import { castUrl, countOf, neededFor, doubtOf, lookOf, isGuard, isSure, onlyWith, openingOf, treasuresOf } from "./cast.server.ts"; // prettier-ignore
import { homesOf, pointsOf, sayingsOf, worldMapOf } from "./creatures.server.ts";
import { insidesOf, spotsAt } from "./insides.server.ts";
import { dayOfEach, seenDoing } from "./days.server.ts";
import {
  items,
  people,
  placeDocuments,
  placeTitle,
  worldMap,
  questUrl,
} from "./documents.server.ts";
import { PER_HIT } from "./effects.ts";
import { factionNamed } from "./factionlinks.server.ts";
import { kindOf, kinds } from "./kinds.ts";
import { linked, type Piece, textOf, wholeTextOf } from "./links.ts";
import { photosOf } from "./photos.server.ts";
import { PART, questLook, questPartsAt, rolesOf } from "./questlinks.server.ts";
import {
  conditionText,
  namedIn,
  onlyPlaces,
  peopleNamed,
  placeNamed,
  questNamed,
  secretsOf,
} from "./named.server.ts";
import { lossesOf, type Service, servicesOf, shopLossesOf } from "./services.server.ts";
import { talksAt } from "./talk.server.ts";
import { valueOfWare } from "./values.server.ts";
import { viewOf, type Look } from "./photos.ts";
import { actId } from "./acts.ts";
import { isOn } from "#lib/map/reach.ts";
import { stillOf } from "#lib/map/still.ts";
import type { Hour, Row } from "./rows.ts";
import type { Fact } from "./facts.ts";
import type { Pocket } from "./character/pockets.ts";
import { fineFor, pocketOf } from "./thefts.server.ts";
import { ALWAYS, chanceOf, sinceIn, isSame, isTaking, money, odds, secretIn, shareOf, stockOf, told } from "./sources.ts"; // prettier-ignore
import { and, atPlace, capitalized, clock, lower, span, splitPlace, spotName } from "./words.ts";
import { placePath } from "./placelinks.ts";

/** `rings` or `food`, as a player says it. */
export const many = (type: string) => {
  const word = lower(type);
  return /(?:armor|food|clothing|alcohol|jewelry|tea)$/.test(word) ? word : `${word}s`;
};

export interface Ware {
  name: string;
  href: string;
  look?: Look;
  price: string | null;
  /** The values of its versions, from which the price of the reader's character follows. */
  asks?: readonly number[];
  note: string;
  /** What the note names. */
  named?: { name: string; href: string }[];
  /** What it is good for, which stands instead of the note. */
  use?: Piece[];
  /** What the chance to pickpocket it depends on, besides the thief. */
  pocket?: Pocket;
  /** Nobody and nothing else has it. */
  isOnly?: boolean;
  /** Its versions, each with its own price and stock. The row itself says the range of both. */
  versions?: Ware[];
}
/** Goods under one heading. */
interface Shelf {
  title: string;
  /** Since when they are for sale, where the rest of the shop is there before. */
  note?: string;
  wares: Ware[];
}
const isAlways = (row: CastItem) => row.chance.kind === "certain";
const range = (values: readonly number[]) => {
  const [least, most] = [Math.min(...values), Math.max(...values)];
  return least === most ? grouped(least) : `${grouped(least)} to ${grouped(most)}`;
};

/** The versions of one item as one row, which stands for the cheapest to the dearest. */
function wareOfAll(rows: readonly CastItem[], isOnly: (row: CastItem) => boolean): Ware {
  const versions = rows.map((row) => ({
    ...wareOf(row),
    ...(isOnly(row) ? { isOnly: true } : {}),
  }));
  const [first] = versions;
  if (versions.length === 1) return first!;
  const [{ item }] = rows as [CastItem];
  const { name, address } = items.get(item.address!)!;
  const shares = rows.map(shareOf);
  const [least, most] = [Math.min(...shares), Math.max(...shares)].map(odds);
  // On each day it is as likely as the next one, but not that one of all versions is there.
  const share = least === most ? least! : `${least} to ${most}`;
  const often = rows.every(isAlways) ? "" : `, each with ${chanceOf(share)} to be in stock`;
  return {
    name,
    href: itemUrl({ name, address }),
    ...(first!.look ? { look: first!.look } : {}),
    price: range(rows.flatMap(({ price }) => price ?? [])),
    asks: rows.flatMap((row) => valueOfWare(row).asks ?? []),
    note: `${versions.length} versions${often}`,
    ...(versions.every((each) => each.isOnly) ? { isOnly: true } : {}),
    versions,
  };
}
/**
 * Everything on sale, one row for each item. What a player can count on stands first, then the rest by the kinds of
 * the item lists, with what is there most often before the others.
 */
function stockOfAll({ address, sells }: PersonDocument): Shelf[] {
  const laterOf = ({ conditions }: CastItem) => conditions.find(({ kind }) => kind === "later");
  const groups = Map.groupBy(sells, (row) => {
    const later = laterOf(row);
    return later && `${later.text} ${secretIn(later) ?? ""}`;
  });
  // What holds for the whole shop stands above it.
  const usual = groups.size === 1 ? sells : (groups.get(undefined) ?? []);
  const added = groups.size === 1 ? [] : [...groups].filter(([text]) => text !== undefined);
  const isOnly = (row: CastItem) => onlyWith(address, row);
  const shelf = (title: string, own: readonly CastItem[], note?: string): Shelf => {
    // Two stocks can hold the same thing in other numbers, which nobody sees before buying.
    const once = new Map(own.map((row) => [`${row.item.name}|${row.price}|${stockOf(row)}`, row]));
    const sorted = [...once.values()].toSorted((a, b) => (a.price ?? 0) - (b.price ?? 0));
    const things = [...Map.groupBy(sorted, ({ item }) => item.address?.split("#")[0] ?? item.name).values()]; // prettier-ignore
    const best = (rows: readonly CastItem[]) => Math.max(...rows.map(shareOf));
    return {
      title,
      ...(note ? { note } : {}),
      wares: things
        .toSorted(
          (a, b) => best(b) - best(a) || a[0]!.item.name.localeCompare(b[0]!.item.name, "en"),
        ) // prettier-ignore
        .map((rows) => wareOfAll(rows, isOnly)),
    };
  };
  const steady = usual.filter(isAlways);
  // Of a shop whose goods never change, the kinds say more.
  const isMixed = steady.length > 0 && steady.length < usual.length;
  return [
    ...(isMixed ? [shelf(ALWAYS, steady)] : []),
    // The first sentence of the page begins with the largest choice, too.
    ...kinds
      .map((kind) => ({
        title: kind.title,
        own: usual.filter((row) => kindOf(row.type) === kind && !(isMixed && isAlways(row))),
      }))
      .filter(({ own }) => own.length > 0)
      .toSorted((a, b) => b.own.length - a.own.length)
      .map(({ title, own }) => shelf(title, own)),
    ...added.map(([, rows]) => {
      const { short, quests, text } = laterOf(rows[0]!)!;
      const title = quests.length === 0 ? short : `After the quest "${quests.join(", ")}"`;
      return shelf(title, rows, text);
    }),
  ];
}
function wareOf(row: CastItem): Ware {
  const look = lookOf(row.item.address);
  const { from, to } = row.amount;
  const many = to > 1 ? ` (${span(from, to)})` : "";
  return {
    name: row.item.name + (row.price === null ? many : ""),
    href: itemUrl(row.item)!,
    ...(look ? { look } : {}),
    price: row.price === null ? null : grouped(row.price),
    ...valueOfWare(row),
    note: row.price === null ? "" : (stockOf(row) ?? ""),
  };
}

interface QuestRole {
  name: string;
  href?: string;
  look?: Look;
  isStart: boolean;
  /** What this person does in it besides, one thing to a line. */
  lines: Piece[][];
  unconfirmed?: string;
}

/** The quest in which someone offers something. */
const questOf = (one: Condition) =>
  one.kind === "quest" ? (one.during ?? one.quests[0]) : undefined;
/** The quests that someone has a part in. */
function questNames({ quests, gives, takes, losses }: PersonDocument): Set<string> {
  return new Set([
    ...quests.map(({ quest }) => quest),
    ...gives.flatMap(({ conditions }) => conditions.flatMap((one) => questOf(one) ?? [])), // prettier-ignore
    ...takes.flatMap(({ quest }) => quest ?? []),
    ...losses.map(({ quest }) => quest),
  ]);
}
const isDuring = ({ conditions }: CastItem, name: string) =>
  conditions.some((one) => questOf(one) === name);

/** Every quest that leads to someone, by its name, such as one that sends a player to them. */
const questsWith = (person: PersonDocument) =>
  new Set([
    ...questNames(person),
    ...questPartsAt(`/people/${person.address}`, new Set()).map(({ name }) => name),
  ]);
/**
 * The opening with the quests that it names. Of someone who does nothing else for a player, it also tells the quests that they belong to,
 * because that is why a player looks for them.
 */
function openingFor(person: PersonDocument): { text: string; quests: ReadonlySet<string> } {
  const { first, others, quests } = person.opening;
  const names = [...questsWith(person)];
  if (countOf(person) > 1 || !/^(?:part|gift|treasure|other)$/.test(purposesOf(person)[0]!) || names.length === 0) return { text: textOfOpening(person.opening), quests: new Set(quests) }; // prettier-ignore
  const [they, s] = person.gender === "Male" ? ["He", "s"] : person.gender === "Female" ? ["She", "s"] : ["They", ""]; // prettier-ignore
  const said = `${they} appear${s} in the quest${names.length > 1 ? "s" : ""} ${and(names.map((name) => `"${name}"`))}`; // prettier-ignore
  return {
    text: textOfOpening({ first, others: [`${said}.`, ...others] }),
    quests: new Set([...quests, ...names]),
  };
}

function questsOf(person: PersonDocument): QuestRole[] {
  const { quests, gives, takes, losses, gender } = person;
  const [they, them] = gender === "Male" ? ["he", "him"] : gender === "Female" ? ["she", "her"] : ["they", "them"]; // prettier-ignore
  const They = capitalized(they);
  const s = they === "they" ? "" : "s";
  const lookFor = (name: string) => {
    const look = questLook(name, `/people/${person.address}`);
    return look ? { look } : {};
  };
  const told = rolesOf(`/people/${person.address}`);
  const roles = [...new Set([...told.keys(), ...questNames(person)])].map((name) => {
    const starts = quests.filter(({ quest }) => quest === name);
    const sure = starts.filter(isSure);
    const start = sure[0] ?? starts[0];
    const role = told.get(name);
    /** The first sentence of the page names every quest that starts with them. */
    const isSaid = role === undefined && starts.length > 0;
    const doubt = start && doubtOf(start.conditions);
    const given = gives.filter((row) => isSure(row) && isDuring(row, name));
    const taken = takes.filter(({ quest }) => quest === name);
    const loss = losses.find(({ quest }) => quest === name);
    const links = (rows: readonly { item: CastItem["item"]; count?: number }[]): Piece[] => {
      const unique = [...new Map(rows.map((row) => [row.item.name, row])).values()];
      return unique.flatMap(({ item, count = 1 }, at) => [
        ...(at === 0 ? [] : [{ text: at === unique.length - 1 ? " and " : ", " }]),
        ...(count === 1 && theOwn(item.name) !== item.name ? [{ text: "the " }] : []),
        { text: amountOf(item.name, count), href: itemUrl(item)! },
      ]);
    };
    /** Where a player gets what someone wants, when only the quest itself has it. */
    const places = taken.flatMap(({ item }) => {
      const easy = items.get(item.address ?? "")?.easiest;
      return easy?.kind === "gift" && easy.page === null && easy.place ? [easy.place] : [];
    });
    const [found] = places;
    const ends = loss
      ? [[{ text: `If ${they} ${s ? "dies" : "die"}, you can't ${and(loss.stages.map((stage) => ({ before: "start", during: "complete" })[stage]), "or")} the quest anymore.` }]] // prettier-ignore
      : [];
    // The written text says it for a player, so what the data says of the same would only repeat it.
    const lines: Piece[][] = role
      ? [role, ...ends]
      : [
          ...(start && !isSaid
            ? [[{ text: `${They} ${s ? "starts" : "start"} this quest.` }]]
            : []),
          ...(start?.conditions ?? [])
            .filter(({ kind }) => kind !== "unconfirmed")
            .map((condition) => conditionText(condition)),
          ...(taken.length > 0
            ? [[{ text: `Bring ${them} ` }, ...links(taken), { text: "." }]]
            : []),
          ...(found && taken.length === 1 ? [[{ text: "You find it " }, { text: splitPlace(found.name)[0] }, { text: spotName(found.name), href: placePath(found) }, { text: "." }]] : []), // prettier-ignore
          ...(given.length > 0 ? [[{ text: `${They} ${s ? "gives" : "give"} you ` }, ...links(given), { text: "." }]] : []), // prettier-ignore
          ...given.flatMap(({ item, conditions }) => {
            const needed = neededFor(conditions);
            return needed ? [[{ text: `${item.name}: ${lower(needed)}` }]] : [];
          }),
          ...ends,
        ];
    return {
      name,
      // Without a page of its own, a quest leads to whoever starts it, which can be this page.
      ...(questUrl(name) && !questUrl(name)!.startsWith(`/people/${person.address}#`) ? { href: questUrl(name)! } : {}), // prettier-ignore
      ...lookFor(name),
      isStart: start !== undefined,
      isSaid,
      lines,
      ...(doubt ? { unconfirmed: doubt } : {}),
    };
  });
  // Whose only part is unconfirmed has nothing to tell a player, and a start stands in the first sentence.
  const shown = roles.filter(({ isStart, isSaid, lines, unconfirmed }) => lines.length > 0 || (isStart && (!isSaid || unconfirmed !== undefined))); // prettier-ignore
  const { quests: named } = openingFor(person);
  const known = new Set([...shown, ...roles.filter(({ isSaid }) => isSaid)].map(({ name }) => name)); // prettier-ignore
  return [
    ...shown,
    ...questPartsAt(`/people/${person.address}`, known)
      .filter(({ name, text }) => text !== PART || !named.has(name))
      .map(({ text: _, pieces, ...part }) => ({ ...part, isStart: false, lines: [pieces] })),
  ];
}

const linkTo = ({ name, address }: Pick<PersonDocument, "name" | "address">): CastLink => ({
  kind: "person",
  name,
  address,
});

/** What a thief wants to know about the hours in which someone is in bed. */
function asleepOf(person: PersonDocument): Piece[][] {
  const { home, gender, canBePickpocketed } = person;
  const [they, them, s] = gender === "Male" ? ["He", "him", "s"] : gender === "Female" ? ["She", "her", "s"] : ["They", "them", ""]; // prettier-ignore
  const { others, empty } = home ?? { others: [], empty: [] };
  const out = and(empty.map(({ from, to }) => `from ${clock(from)} to ${clock(to)}`));
  return [
    [{ text: `${they} do${s && "es"}n't notice you while ${they.toLowerCase()} sleep${s}${canBePickpocketed ? `, but you can't pickpocket ${them} then` : ""}.` }], // prettier-ignore
    ...(others.length > 0 && out !== ""
      ? [linked(`${they} live${s} with ${and(others.map(({ called }) => called))}. Nobody is home ${out}.`, peopleNamed(others.map(({ name }) => name)))] // prettier-ignore
      : []),
  ];
}
/** So close to each other, people sit or stand together. */
const TOGETHER = 12;
/** Who else spends these hours there, which a thief wants to know. Nobody keeps company on a walk. */
function companyOf(
  person: PersonDocument,
  { from, to, act, spot }: Pick<DayPart, "from" | "to" | "act" | "spot">,
): Piece[][] {
  if (spot === null || act === "walk") return [];
  const hour = ((from + to) / 2) % 24;
  const others = [...people.values()].flatMap((other) => {
    const part = other === person ? undefined : other.day?.parts.find((each) => each.from <= hour && hour < each.to); // prettier-ignore
    const isHere = part?.spot && part.act !== "walk" && part.act !== "sleep" && part.spot.map === spot.map && Math.hypot(part.spot.x - spot.x, part.spot.z - spot.z) <= TOGETHER; // prettier-ignore
    const href = castUrl({ kind: "person", name: other.name, address: other.address });
    return isHere ? [{ text: other.name, ...(href ? { href } : {}) }] : [];
  });
  if (others.length === 0) return [];
  return [others.flatMap((other, at) => [{ text: at === 0 ? "With " : at === others.length - 1 ? " and " : ", " }, other])]; // prettier-ignore
}
/** Whether someone spends these hours right beside their home. */
const isOutside = ({ home }: PersonDocument, spot: Spot | null, act: DayPart["act"]) =>
  act === "rest" &&
  home !== null &&
  spot?.map === "world" &&
  !isOn(home.ground, spot) &&
  Math.hypot(spot.x - home.ground.x, spot.z - home.ground.z) < BESIDE;
const BESIDE = 8;
/** The day from the morning on, with what goes on over midnight as one part. */
export function hoursOf(person: PersonDocument): Hour[] {
  const { day } = person;
  if (!day) return [];
  const [first, last] = [day.parts[0]!, day.parts.at(-1)!];
  const isOver = day.parts.length > 1 && first.doing === last.doing && first.place?.name === last.place?.name; // prettier-ignore
  const joined = isOver ? [...day.parts.slice(1, -1), { ...last, to: first.to + 24 }] : day.parts;
  /** The place in which all of the day goes on. */
  const only = day.parts.every(({ place }) => place?.address === first.place?.address);
  // The day of a reader begins when most people get up.
  return joined
    .map((part) => ({ ...part, seen: seenDoing(person.address, part.from) }))
    .map((part) =>
      joined.length > 1 && part.from < 6
        ? { ...part, from: part.from + 24, to: part.to + 24 }
        : part,
    ) // prettier-ignore
    .toSorted((a, b) => a.from - b.from)
    .map(({ from, to, act, doing, seen, place, spot, ground, round }, at) => {
      const isMapped = place !== null && spot !== null;
      const spots = isMapped ? spotsAt([spot], place.address) : [];
      // In an interior without a map, the mark stands at the way into it.
      const isHere = isMapped && (spot.map === "world" || spots.some(({ inside }) => inside));
      const value = `${clock(from)} to ${clock(to)}`;
      return {
        id: `hour-${at}`,
        kind: actId(act),
        name: seen ?? (isOutside(person, spot, act) ? `${doing} outside the house` : doing),
        label: joined.length === 1 ? person.name : `${seen ?? doing}, ${value}`,
        value: value.replace(/^m/, "M"),
        from,
        to,
        lines: [
          ...(place && !only ? [[{ text: splitPlace(placeTitle(place))[0].replace(/^./, (c) => c.toUpperCase()) }, { text: spotName(placeTitle(place)), href: placePath(place) }]] : []), // prettier-ignore
          ...(act === "sleep" ? asleepOf(person) : companyOf(person, { from, to, act, spot })),
        ],
        spots,
        // Who does the same all day has no list of hours.
        ...(joined.length === 1 ? { isMapOnly: true as const } : {}),
        ...(isHere && ground ? { reaches: [ground] } : {}),
        ...(isHere && round.length > 0 ? { round: spotsAt(round, place.address) } : {}),
      };
    });
}

/** Such as `Only during the quest "Light the Lamp".` */
function onlyWhen(condition: Condition): Piece[] {
  return conditionText(condition);
}

/** What they give for the things of a player. */
function buysOf(person: PersonDocument): string[] {
  const { buys } = person;
  if (buys === null) return [];
  const gender = countOf(person) > 1 ? null : person.gender;
  const [they, not, buy, pay] = gender === "Male" ? ["he", "doesn't", "buys", "pays"] : gender === "Female" ? ["she", "doesn't", "buys", "pays"] : ["they", "don't", "buy", "pay"]; // prettier-ignore
  const They = capitalized(they);
  const less = buys.otherShare === null ? "" : `, and ${buys.otherShare}% for things ${they} ${not} usually buy`; // prettier-ignore
  return [
    `${They} ${pay} a new character about ${buys.share}% of an item's value${less}.`,
    buys.takesStolen ? `${They} also ${buy} stolen items.` : `${They} ${not} buy stolen items.`,
  ];
}

/** The hours in which the shop is closed, over midnight as one time. */
function closedOf({ closed }: PersonDocument): string | null {
  const [first, last] = [closed[0], closed.at(-1)];
  const isOver = first && last && first !== last && first.from === 0 && last.to === 24;
  const joined = isOver ? [{ from: last.from, to: first.to }, ...closed.slice(1, -1)] : closed;
  const said = joined.map(({ from, to }) => `from ${clock(from)} to ${clock(to)}`);
  return said.length > 0 ? `The shop is closed ${and(said)}.` : null;
}

/** What they mean to a player, in the order in which one would ask. */
export const purposes = [
  "quests",
  "trade",
  "service",
  "part",
  "gift",
  "treasure",
  "other",
] as const;
export type Purpose = (typeof purposes)[number];
export function purposesOf(person: PersonDocument): Purpose[] {
  const { sells, quests, teaches, services, gives } = person;
  const rides = person.rides.filter(({ unconfirmed }) => !unconfirmed);
  const found: Purpose[] = [
    ...(rides.length + teaches.length > 0 ? (["service"] as const) : []),
    ...(sells.length > 0 ? (["trade"] as const) : []),
    ...(quests.length > 0 ? (["quests"] as const) : []),
    // A quest says more about someone than that they also heal.
    ...((services.length > 0 || isGuard(person)) && rides.length + teaches.length === 0
      ? (["service"] as const)
      : []),
  ];
  if (found.length > 0) return found;
  if (questNames(person).size > 0) return ["part"];
  if (gives.some(isSure)) return ["gift"];
  // What one of a hundred bandits carries says nothing about the others.
  return countOf(person) === 1 && treasuresOf(person).length > 0 ? ["treasure"] : ["other"];
}

/**
 * The places of someone whom quests move, in the order of time: first where they are at the start, then one row for
 * each moment that moves them. The game doesn't say for how long they stay there.
 */
function movesOf(person: PersonDocument): Row[] {
  const movingBy = ({ conditions }: PersonDocument["places"][number]) =>
    conditions.find((one) => sinceIn(one, "until") !== undefined);
  const momentOf = (place: PersonDocument["places"][number]) => {
    const by = movingBy(place);
    return by && `${sinceIn(by, "until")} ${secretIn(by) ?? ""}`;
  };
  const sure = person.places.filter(isSure);
  const moved = [...Map.groupBy(sure, momentOf)];
  if (moved.length < 2 || !moved.some(([moment]) => moment === undefined)) return homesOf(person.places, "people", linkTo(person)); // prettier-ignore
  // Who only moves within one place stays there for a reader.
  const [start] = moved.find(([moment]) => moment === undefined)![1];
  if (sure.every(({ place }) => placeTitle(place) === placeTitle(start!.place)))
    return homesOf(
      [start!, ...person.places.filter((place) => !isSure(place))],
      "people",
      linkTo(person),
    );
  const rows = moved
    .toSorted(([a], [b]) => Number(a !== undefined) - Number(b !== undefined))
    .map(([, places], at): Row => {
      const by = movingBy(places[0]!);
      const clause = by && sinceIn(by, "until");
      const secrets = by ? secretsOf(by) : [];
      const own = homesOf(places, "people", linkTo(person));
      const names = [...new Map(own.map(({ name, href }) => [name, { text: name, href: href! }])).values()]; // prettier-ignore
      return {
        id: `move-${at}`,
        kind: "people",
        name: clause ? capitalized(clause) : "At the start",
        label: names.map(({ text }) => text).join(", "),
        lines: [names.flatMap((name, i) => [...(i === 0 ? [] : [{ text: i === names.length - 1 ? " and " : ", " }]), i === 0 ? name : { ...name, text: spotName(name.text) }]), ...(secrets.length > 0 ? [secrets] : [])], // prettier-ignore
        spots: own.flatMap(({ spots }) => spots),
      };
    });
  return [...rows, ...homesOf(person.places.filter((place) => !isSure(place)), "people", linkTo(person))]; // prettier-ignore
}

/** Where they are: their own spot, their own picture when it is wide, or else that of the place that the first sentence names. */
export function backdropOf({ address, places, opening }: PersonDocument) {
  const { spot, scene } = photosOf("person", address);
  // They stand in the middle of their own picture, and a band around their head shows them best.
  const own = spot ?? (scene && scene.width > scene.height ? { ...scene, focus: 36 } : undefined);
  if (own) return own;
  const { scene: around } = photosOf("place", (opening.place ?? places[0]?.place)?.address ?? "");
  return around?.sky ? { ...around, focus: 50 + 100 * around.sky } : around;
}

/**
 * What a player wants to know first, beside what the first sentence says. A service that needs more than its price
 * has a part of its own below.
 */
function glanceOf(person: PersonDocument): Fact[] {
  const { buys } = person;
  const [closed] = person.closed.length === 1 ? person.closed : [];
  // A break splits the day of a merchant into several parts.
  const work = person.day?.parts.filter(({ act }) => act === "shop") ?? [];
  const open = closed ? [{ from: closed.to, to: closed.from }] : work;
  const isShop = person.sells.length > 0;
  return [
    ...(open.length > 0 && isShop ? [{ label: "Open", value: and(open.map(({ from, to }) => `${clock(from)} to ${clock(to)}`)) }] : []), // prettier-ignore
    ...fightOf(person),
    ...servicesOf(person).filter(isBrief).map(({ title, price }) => ({ label: title, value: `${price} ${money}` })), // prettier-ignore
    ...(buys ? [{ label: "Can spend", value: `${grouped(buys.money)} ${money}` }] : []),
    ...factionsOf(person),
  ];
}
/** What people who attack on sight carry to fight with. A bow says nothing without its arrows, which stand below. */
const ARMS: readonly [type: RegExp, called: string][] = [
  [/^Light Weapon$/, "light weapons"],
  [/^Heavy Weapon$/, "heavy weapons"],
  [/^(?:Shortbow|Longbow|Bow)$/, "bows"],
  [/^Throwing (?:weapon|blade)$/i, "throwing weapons"],
  [/ Stave$/, "staves"],
  [/ Slate$/, "slates"],
  [/ Scroll$/, "scrolls"],
  [/^Throwing potion$/, "throwing potions"],
];
/** How strong someone is who attacks a player on sight, as the page of a creature says it. */
function fightOf({ fight, carries }: PersonDocument): Fact[] {
  if (!fight) return [];
  const { level, health, hit } = fight;
  const arms = ARMS.flatMap(([type, called]) => (carries.some((row) => type.test(row.type)) ? [called] : [])); // prettier-ignore
  return [
    { label: "Level", value: span(level.from, level.to) },
    { label: "Health", value: range([health.from, health.to]) },
    ...(hit === null
      ? []
      : [
          {
            label: PER_HIT,
            value: `up to ${hit}`,
            note: "with a weapon, not counting critical hits",
          },
        ]),
    ...(arms.length > 0 ? [{ label: arms.length > 1 ? "Weapons and magic" : "Weapon", value: capitalized(and(arms)) }] : []), // prettier-ignore
  ];
}
/** All of them, because the page of each faction lists its people. */
function factionsOf({ groups }: PersonDocument): Fact[] {
  const factions = groups.flatMap((group) => factionNamed(group) ?? []);
  if (factions.length === 0) return [];
  const value = factions.flatMap(({ name, href }, at) => [...(at > 0 ? [{ text: at === factions.length - 1 ? " and " : ", " }] : []), { text: name, href }]); // prettier-ignore
  return [{ label: factions.length > 1 ? "Factions" : "Faction", value }];
}
const isBrief = ({ price, lines }: Service) => price !== null && lines.length === 0;

const isShop = (address: string, spot: { x: number; z: number }) =>
  [...placeDocuments.values()].some(
    ({ shops }) =>
    shops.some(({ page, spots }) => page?.address === address && spots.some(({ x, z }) => x === spot.x && z === spot.z)), // prettier-ignore
  );

export function personAt(address: string) {
  const person = people.get(address);
  if (!person) throw new Error(`there is no page for a person "${address}"`);
  const { name, rides, gives, canBePickpocketed } = person;
  const treasures = new Set(treasuresOf(person).map(({ item }) => item.name));
  const day = hoursOf(person);
  /** The first sentence says since when they are there. */
  const isSaid = (text: string) => person.opening.tells.includes(text);
  /** What the first sentence keeps to itself. */
  const saidThere = [...person.places, ...person.sells, ...person.teaches].flatMap(({ conditions }) => conditions).filter(({ text }) => isSaid(text)); // prettier-ignore
  const untold = [
    ...new Map(saidThere.map((condition) => [secretIn(condition), condition])).values(),
  ].flatMap((condition) => {
    const [quest] = condition.quests;
    // The sentences before it can name several quests.
    return secretsOf(condition, quest === undefined ? undefined : `Show the step of "${quest}"`);
  });
  const each = dayOfEach(person);
  const moves = each.length > 0 ? each : movesOf(person);
  const [only, ...others] = moves;
  // Beside other places, the row has to keep what tells it apart.
  /** What is true of all their places. It stands once above them, unless the first sentence says it. */
  const everywhere = others.length === 0 ? [] : only!.lines.filter((line) => others.every(({ lines }) => lines.some((other) => wholeTextOf(other) === wholeTextOf(line)))); // prettier-ignore
  const homes =
    only && others.length === 0
      ? [{ ...only, lines: only.lines.filter((line) => !isSaid(textOf(line))) }]
      : moves.map((row) => ({ ...row, lines: row.lines.filter((line) => !everywhere.some((other) => wholeTextOf(other) === wholeTextOf(line))) })); // prettier-ignore
  const isUsual = ({ conditions }: PersonDocument["places"][number]) => conditions.every(({ kind }) => kind === "stock"); // prettier-ignore
  /** Where they are before any quest moves them, or as close to that as we know. */
  const usual = [person.places.filter(isUsual), person.places.filter(isSure), person.places].find((some) => some.length > 0) ?? []; // prettier-ignore
  const usually = homesOf(usual, "people", linkTo(person)).map((row) => ({
    ...row,
    id: `usual-${row.id}`,
    isMapOnly: true as const,
  }));
  const [shop] = homes.filter(({ spots }) => spots.some((spot) => isShop(address, spot)));
  /** Someone who trades only after a move: the page shows both places and points at the shop. */
  const isMoving = shop !== undefined && usually.every(({ spots }) => !spots.some((spot) => isShop(address, spot))); // prettier-ignore
  if (isMoving) shop.kind = "shops";
  return {
    address,
    name,
    /** Such as `Old Marsh Elf`. */
    kind: countOf(person) > 1 || person.race === null ? null : [person.age === "Old" ? "Old" : null, person.race].filter(Boolean).join(" "), // prettier-ignore
    opening: [
      ...openingOf({ ...person, opening: openingFor(person).text }, [
        // A quest without a page leads to whoever starts it, which can be this page.
        ...[...questsWith(person)]
          .flatMap(questNamed)
          .filter(({ href }) => !href.startsWith(`/people/${address}#`)),
        ...rides.flatMap(({ to }) => placeNamed(to)),
        ...[...person.places, ...person.sells, ...person.teaches].flatMap(({ conditions }) =>
          conditions.flatMap(namedIn),
        ),
      ]),
      ...untold,
    ],
    factions: person.groups.flatMap((group) => factionNamed(group) ?? []),
    voice: person.voice ?? null,
    talks: talksAt(address),
    unconfirmed: person.unconfirmed,
    figure: photosOf("person", address).cutout,
    glance: glanceOf(person),
    /** Where they stand: their own picture when it is wide, or else that of the place. */
    backdrop: backdropOf(person),
    stock: stockOfAll(person),
    closed: closedOf(person),
    stockCount: person.sells.length,
    /** What a thief can take instead of buying it. */
    display: person.sells.flatMap(({ conditions }) => conditions.filter(({ kind }) => kind === "display").map(({ text }) => text))[0] ?? null, // prettier-ignore
    /** What has to happen before they open their shop, as far as it is true of everything on sale. */
    shopNotes: [
      ...(person.sells[0]?.conditions ?? [])
        .filter(
          (condition) =>
            // The places say on how many days someone is there.
            !/^(?:stock|unconfirmed|appears)$/.test(condition.kind) &&
            !isSaid(condition.text) &&
            person.sells.every(({ conditions }) =>
              conditions.some((other) => isSame(other, condition)),
            ),
        ) // prettier-ignore
        .map(onlyWhen),
      ...shopLossesOf(person),
    ],
    priceChanges: person.priceChanges.map(({ text, quest }) =>
      linked(text, quest === null ? [] : questNamed(quest)),
    ),
    buys: buysOf(person),
    services: servicesOf(person)
      .filter((service) => !isBrief(service))
      .map(({ title, price, lines }) => ({ title, price, lines })),
    /** What a quest takes away again, unless it stands above their shop. */
    losses: lossesOf(person),
    rides: rides
      .map(({ to, price, arrival, unconfirmed }) => ({
        name: to.name,
        /** Where in a wide place the ride ends. */
        arrival: arrival ? [{ text: `You arrive ${splitPlace(arrival.name)[0]}` }, { text: spotName(arrival.name), href: placePath(arrival) }, { text: "." }] : null, // prettier-ignore
        href: `/places/${to.address}`,
        price,
        look: viewOf(photosOf("place", to.address).scene),
        unconfirmed: rides.every((ride) => ride.unconfirmed === unconfirmed) ? null : unconfirmed,
      }))
      .toSorted((a, b) => a.price - b.price),
    /** What holds for every ride: what a player needs first, or why nobody knows whether they are taken along. */
    rideNotes: (rides[0]?.conditions ?? []).map((condition) => [...linked(told(condition), [...namedIn(condition), ...onlyPlaces]), ...secretsOf(condition)]), // prettier-ignore
    rideDoubt: rides.every((ride) => ride.unconfirmed === rides[0]!.unconfirmed)
      ? (rides[0]?.unconfirmed ?? null)
      : null,
    quests: questsOf(person),
    /** What they give away outside of a quest. */
    gifts: [
      ...Map.groupBy(
        gives.filter((row) => isSure(row) && !row.conditions.some(({ kind }) => kind === "quest")),
        ({ conditions }) => neededFor(conditions) ?? "",
      ),
    ].map(([needed, rows]) => ({ needed, wares: rows.map(wareOf) })),
    day,
    isMany: countOf(person) > 1,
    /** Whether the rows of the places tell what each of several people does through the day. */
    isDayOfEach: each.length > 0,
    gender: person.gender,
    canBePickpocketed,
    ...carriedBy(person, treasures),
    homes,
    homeNotes: everywhere.filter((line) => !isSaid(textOf(line))),
    usual: usually,
    /** The row of their shop, when it isn't where they stand at first. */
    shop: isMoving ? shop.id : null,
    insides: insidesOf([...usually, ...homes, ...day]),
    still: stillOf(worldMap, pointsOf(day.length > 0 ? day : usually)),
    sayings: sayingsOf(name),
    worldMap: worldMapOf("people", name, person.places),
  };
}
/** What a thief can take from them, and what only their body gives. What nobody else has stands first in both. */
function carriedBy(person: PersonDocument, treasures: ReadonlySet<string>) {
  const { carries, canBePickpocketed } = person;
  const all = [...new Map(carries.map((row) => [row.item.name, row])).values()].toSorted(
    (a, b) =>
      Number(treasures.has(b.item.name)) - Number(treasures.has(a.item.name)) || b.value - a.value,
  );
  const takeOf = ({ conditions }: CastItem) => conditions.find(isTaking);
  const isWorn = (row: CastItem) => takeOf(row)?.isWorn === true;
  const isInPockets = (row: CastItem) => takeOf(row)?.isInPockets === true;
  const waresOf = (rows: readonly CastItem[], isLoose: boolean) =>
    rows.map((row): Ware => {
      const pocket = isLoose ? pocketOf(person, row) : undefined;
      const use = treasures.has(row.item.name) ? usesOf(person, row) : [];
      return {
        ...wareOf(row),
        // Nobody wears two of a thing. Another one of it lies in the bag, which says nothing here.
        ...(isWorn(row) ? { name: row.item.name } : {}),
        ...(treasures.has(row.item.name) ? { isOnly: true } : {}),
        ...(use.length > 0 ? { use } : {}),
        ...(pocket ? { pocket } : {}),
      };
    });
  const [pockets, worn] = [true, false].map((isLoose) =>
    waresOf(
      all.filter((row) => isInPockets(row) === isLoose),
      isLoose,
    ),
  );
  const bounty = carries.flatMap(({ conditions }) => conditions).find(({ kind }) => kind === "bounty"); // prettier-ignore
  return {
    pockets: pockets!,
    worn: worn!,
    /** Of several things for one place, they wear the best. */
    wearsAll: canBePickpocketed && worn!.length > 0 && all.filter((row) => !isInPockets(row)).every(isWorn), // prettier-ignore
    /** Whether anyone cares about a crime against them. */
    isLawful: bounty !== undefined,
    /** What a failed try costs, from the cheapest thing to the dearest. */
    fine: bounty === undefined ? null : fineFor(pockets!.flatMap(({ pocket }) => pocket ?? [])),
    kill: bounty?.short ?? null,
  };
}

/** What lies in their home for a player to take, as far as it opens something or belongs to a quest. */
function thingsAt(home: NonNullable<PersonDocument["home"]>): Piece[] {
  return [...items.values()].flatMap(({ name, address, type, versions }) =>
    /^(?:Key|Quest item)$/.test(type) &&
    versions.some(({ sources }) =>
      sources.some(
        ({ kind, spots, conditions }) =>
          /^(?:lying|container)$/.test(kind) &&
          isSure({ conditions }) &&
          spots.some((spot) => spot.map === "world" && isOn(home.ground, spot)),
      ),
    )
      ? [{ text: name, href: itemUrl({ name, address }) }]
      : [],
  );
}
/** Such as `Opens his house, where you can find the Food Store Key.` */
function usesOf({ home, gender }: PersonDocument, { item }: CastItem): Piece[] {
  const opens = items.get(item.address ?? "")?.uses.opens ?? [];
  if (opens.length === 0) return [];
  if (home && opens.every(({ spot }) => spot.map === "world" && isOn(home.ground, spot))) {
    const whose = gender === "Male" ? "his" : gender === "Female" ? "her" : "their";
    const things = thingsAt(home);
    return [
      { text: `Opens ${whose} house${things.length > 0 ? ", where you can find the " : "."}` },
      ...things.flatMap((thing, at) => [...(at > 0 ? [{ text: at === things.length - 1 ? " and the " : ", the " }] : []), thing]), // prettier-ignore
      ...(things.length > 0 ? [{ text: "." }] : []),
    ];
  }
  const doors = [...new Set(opens.map(({ name, place }) => `${name === "Door" ? "a door" : name} ${atPlace(place.name)}`))]; // prettier-ignore
  return [{ text: `Opens ${and(doors.slice(0, 2))}` }];
}
