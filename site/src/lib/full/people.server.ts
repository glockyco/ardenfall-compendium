import type {
  CastLink,
  CastItem,
  Condition,
  DayPart,
  PersonDocument,
  Spot,
} from "../../../../pipeline/src/publish/document.ts";
import { amountOf, grouped } from "../../../../pipeline/src/publish/numbers.ts";
import { castUrl, countOf, neededFor, doubtOf, lookOf, isGuard, isSure, onlyWith, openingOf, treasuresOf } from "./cast.server.ts"; // prettier-ignore
import { homesOf, pointsOf, sayingsOf, worldMapOf } from "./creatures.server.ts";
import { insidesOf, spotsAt } from "./insides.server.ts";
import { bounties, items, people, placeDocuments, worldMap } from "./documents.server.ts";
import { factionNamed } from "./factionlinks.server.ts";
import { kindOf, kinds } from "./kinds.ts";
import { linked, type Piece, textOf } from "./links.ts";
import { photosOf } from "./photos.server.ts";
import { PART, questLook, questPartsAt, rolesOf } from "./questlinks.server.ts";
import { questUrl } from "./quests.server.ts";
import { conditionText, namedIn, peopleNamed, placeNamed, questNamed } from "./named.server.ts";
import { lossesOf, type Service, servicesOf } from "./services.server.ts";
import { viewOf, type Look } from "./photos.ts";
import { actId } from "./acts.ts";
import { isOn } from "#lib/map/reach.ts";
import { stillOf } from "#lib/map/still.ts";
import type { Hour, Row } from "./rows.ts";
import type { Fact } from "./facts.ts";
import { ALWAYS, money, odds, stockOf, told } from "./sources.ts";
import { and, atPlace, lower, splitPlace, spotName } from "./words.ts";
import { placePath } from "./placelinks.ts";

const itemUrl = (address: string | null) => `/items/${address}`;
const shareOf = ({ chance }: CastItem) => (chance.kind === "certain" ? 1 : chance.any);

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
  note: string;
  /** What the note names. */
  named?: { name: string; href: string }[];
  /** What it is good for, which stands instead of the note. */
  use?: Piece[];
  /** What the chance to pickpocket it depends on, besides the thief. */
  pocket?: { level: number; weight: number; value: number };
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
  const address = item.address!.split("#")[0]!;
  const shares = rows.map(shareOf);
  const [least, most] = [Math.min(...shares), Math.max(...shares)].map(odds);
  // On each day it is as likely as the next one, but not that one of all versions is there.
  const often = rows.every(isAlways)
    ? ""
    : `, each in stock on ${least === most ? least : `${least} to ${most}`} of days`;
  return {
    name: items.get(address)?.name ?? item.name,
    href: itemUrl(address),
    ...(first!.look ? { look: first!.look } : {}),
    price: range(rows.flatMap(({ price }) => price ?? [])),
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
  const groups = Map.groupBy(sells, (row) => laterOf(row)?.text);
  // What holds for the whole shop stands above it.
  const usual = groups.size === 1 ? sells : (groups.get(undefined) ?? []);
  const added = groups.size === 1 ? [] : [...groups].filter(([text]) => text !== undefined);
  const isOnly = (row: CastItem) => Boolean(onlyWith("person", address, row));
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
  // A shop can itself be closed until something happens, which stands above its goods.
  const isBound = usual.every(({ conditions }) => conditions.some(({ kind }) => /^(?:later|quest|needs|appears)$/.test(kind))); // prettier-ignore
  const title = !isBound && steady.every((row) => stockOf(row)) ? ALWAYS : "Whenever the shop is open"; // prettier-ignore
  return [
    ...(isMixed ? [shelf(title, steady)] : []),
    // The first sentence of the page begins with the largest choice, too.
    ...kinds
      .map((kind) => ({
        title: kind.title,
        own: usual.filter((row) => kindOf(row.type) === kind && !(isMixed && isAlways(row))),
      }))
      .filter(({ own }) => own.length > 0)
      .toSorted((a, b) => b.own.length - a.own.length)
      .map(({ title, own }) => shelf(title, own)),
    ...added.map(([text, rows]) => {
      const { short = "" } = laterOf(rows[0]!) ?? {};
      return shelf(short.replace(/^Quest: (.+)$/, 'After the quest "$1"'), rows, text);
    }),
  ];
}
function wareOf(row: CastItem): Ware {
  const look = lookOf(row.item.address);
  const { from, to } = row.amount;
  const many = to > 1 ? ` (${from === to ? to : `${from} to ${to}`})` : "";
  return {
    name: row.item.name + (row.price === null ? many : ""),
    href: itemUrl(row.item.address),
    ...(look ? { look } : {}),
    price: row.price === null ? null : grouped(row.price),
    note: row.price === null ? "" : (stockOf(row) ?? ""),
  };
}

export interface QuestRole {
  name: string;
  href?: string;
  look?: Look;
  isStart: boolean;
  /** What this person does in it besides, one thing to a line. */
  lines: Piece[][];
  unconfirmed?: string;
}

const questIn = (text: string) => /\bquests? "([^"]+)"/i.exec(text)?.[1];
/** The quests that someone has a part in. */
function questNames({ quests, gives, takes, losses }: PersonDocument): Set<string> {
  return new Set([
    ...quests.map(({ quest }) => quest),
    ...gives.flatMap(({ conditions }) => conditions.flatMap(({ kind, text }) => (kind === "quest" ? (questIn(text) ?? []) : []))), // prettier-ignore
    ...takes.flatMap(({ quest }) => quest ?? []),
    ...losses.flatMap((text) => questIn(text) ?? []),
  ]);
}
const isDuring = ({ conditions }: CastItem, name: string) =>
  conditions.some(({ kind, text }) => kind === "quest" && questIn(text) === name);

/** Every quest that leads to someone, by its name, such as one that sends a player to them. */
const questsWith = (person: PersonDocument) =>
  new Set([
    ...questNames(person),
    ...questPartsAt(`/people/${person.address}`, new Set()).map(({ name }) => name),
  ]);
/**
 * The first sentence. Of someone who does nothing else for a player, it also names the quests that they belong to,
 * because that is why a player looks for them.
 */
function sentenceOf(person: PersonDocument): string {
  const { opening } = person;
  const names = [...questsWith(person)];
  if (countOf(person) > 1 || !/^(?:part|gift|treasure|other)$/.test(purposesOf(person)[0]!) || names.length === 0) return opening; // prettier-ignore
  const said = ` and has a part in the quest${names.length > 1 ? "s" : ""} ${and(names.map((name) => `"${name}"`))}`; // prettier-ignore
  return opening.replace(/\.(?= They aren't there |$)/, `${said}.`);
}

function questsOf(person: PersonDocument): QuestRole[] {
  const { quests, gives, takes, losses, gender } = person;
  const [they, them] = gender === "Male" ? ["he", "him"] : gender === "Female" ? ["she", "her"] : ["they", "them"]; // prettier-ignore
  const They = they!.charAt(0).toUpperCase() + they!.slice(1);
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
    /** The first sentence of the page says it. */
    const role = told.get(name);
    const isSaid =
      role === undefined &&
      / starts the quests? /.test(person.opening) &&
      person.opening.includes(`"${name}"`);
    const doubt = start && doubtOf(start.conditions);
    const given = gives.filter((row) => isSure(row) && isDuring(row, name));
    const taken = takes.filter(({ quest }) => quest === name);
    const loss = losses.find((text) => questIn(text) === name);
    const links = (rows: readonly { item: CastItem["item"]; count?: number }[]): Piece[] => {
      const unique = [...new Map(rows.map((row) => [row.item.name, row])).values()];
      return unique.flatMap(({ item, count = 1 }, at) => [
        ...(at === 0 ? [] : [{ text: at === unique.length - 1 ? " and " : ", " }]),
        ...(count === 1 && !item.name.startsWith("The ") ? [{ text: "the " }] : []),
        { text: amountOf(item.name, count), href: itemUrl(item.address) },
      ]);
    };
    /** Where a player gets what someone wants, when only the quest itself has it. */
    const places = taken.flatMap(({ item }) => {
      const easy = items.get(item.address ?? "")?.easiest;
      return easy?.kind === "gift" && easy.page === null && easy.place ? [easy.place] : [];
    });
    const [found] = places;
    const ends = loss
      ? [[{ text: `If ${they} ${s ? "dies" : "die"}, you can't ${/ before\b/.test(loss) ? "start " : ""}${/ before or during\b/.test(loss) ? "or " : ""}${/ during\b/.test(loss) ? "complete " : ""}the quest anymore.` }]] // prettier-ignore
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
  const known = new Set([...shown, ...roles.filter(({ isSaid }) => isSaid)].map(({ name }) => name)); // prettier-ignore
  return [
    ...shown,
    ...questPartsAt(`/people/${person.address}`, known)
      .filter(({ name, text }) => text !== PART || !sentenceOf(person).includes(`"${name}"`))
      .map(({ text: _, pieces, ...part }) => ({ ...part, isStart: false, lines: [pieces] })),
  ];
}

const linkTo = ({ name, address }: Pick<PersonDocument, "name" | "address">): CastLink => ({
  kind: "person",
  name,
  address,
});

const clock = (hour: number) => (hour % 24 === 0 ? "midnight" : `${hour % 24}:00`);

/** What a thief wants to know about the hours in which someone is in bed. */
function asleepOf(person: PersonDocument): Piece[][] {
  const { home, gender, canBePickpocketed } = person;
  const [they, them, s] = gender === "Male" ? ["He", "him", "s"] : gender === "Female" ? ["She", "her", "s"] : ["They", "them", ""]; // prettier-ignore
  const { others, empty } = home ?? { others: [], empty: [] };
  const out = and(empty.map(({ from, to }) => `from ${clock(from)} to ${clock(to)}`));
  return [
    [{ text: `${they} see${s} and hear${s} nothing then${canBePickpocketed ? `, but you can't pickpocket ${them}` : ""}.` }], // prettier-ignore
    ...(others.length > 0 && out !== ""
      ? [linked(`${they} live${s} with ${and(others.map((name) => (name.endsWith(" Villager") ? `a ${name}` : name)))}. ${others.length > 1 ? "All of them" : "Both"} are out ${out}.`, peopleNamed(others))] // prettier-ignore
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
    .map((part) =>
      joined.length > 1 && part.from < 6
        ? { ...part, from: part.from + 24, to: part.to + 24 }
        : part,
    ) // prettier-ignore
    .toSorted((a, b) => a.from - b.from)
    .map(({ from, to, act, doing, place, spot, ground, round }, at) => {
      const isMapped = place !== null && spot !== null;
      const spots = isMapped ? spotsAt([spot], place.address) : [];
      // In an interior without a map, the mark stands at the way into it.
      const isHere = isMapped && (spot.map === "world" || spots.some(({ inside }) => inside));
      const value = `${clock(from)} to ${clock(to)}`;
      return {
        id: `hour-${at}`,
        kind: actId(act),
        name: isOutside(person, spot, act) ? `${doing} outside the house` : doing,
        label: value.replace(/^m/, "M"),
        value: value.replace(/^m/, "M"),
        from,
        to,
        lines: [
          ...(place && !only ? [[{ text: splitPlace(place.name)[0].replace(/^./, (c) => c.toUpperCase()) }, { text: spotName(place.name), href: placePath(place) }]] : []), // prettier-ignore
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
  const text = told(condition);
  return conditionText(
    condition,
    /^(?:After|During|If|Once) /.test(text) ? `Only ${lower(text)}` : text,
  );
}

/** What they give for the things of a player. */
function buysOf(person: PersonDocument): string[] {
  const { buys } = person;
  if (buys === null) return [];
  const gender = countOf(person) > 1 ? null : person.gender;
  const [they, deal, buy, pay] = gender === "Male" ? ["he", "doesn't", "buys", "pays"] : gender === "Female" ? ["she", "doesn't", "buys", "pays"] : ["they", "don't", "buy", "pay"]; // prettier-ignore
  const They = they.charAt(0).toUpperCase() + they.slice(1);
  const less = buys.otherShare === null ? "" : `, or ${buys.otherShare}% for items that ${they} ${deal} normally trade in`; // prettier-ignore
  return [
    `At the start, ${they} ${pay} about ${buys.share}% of an item's value${less}.`,
    buys.takesStolen ? `${They} also ${buy} stolen items.` : `${They} ${deal} buy stolen items.`,
  ];
}

/** The hours in which the shop is closed, over midnight as one time. */
function closedOf({ closed }: PersonDocument): string | null {
  const [first, last] = [closed[0], closed.at(-1)];
  const isOver = first && last && first !== last && first.from === 0 && last.to === 24;
  const joined = isOver ? [{ from: last.from, to: first.to }, ...closed.slice(1, -1)] : closed;
  const said = joined.map(({ from, to }) => `from ${from}:00 to ${to % 24}:00`);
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
  const { sells, quests, rides, teaches, services, gives } = person;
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

const LATER = /^Not there until (.+)\.$/;
/**
 * The places of someone whom quests move, in the order of time: first where they are at the start, then one row for
 * each moment that moves them. The game doesn't say for how long they stay there.
 */
function movesOf(person: PersonDocument): Row[] {
  const momentOf = ({ conditions }: PersonDocument["places"][number]) =>
    conditions.flatMap(({ text }) => LATER.exec(text)?.[1] ?? [])[0];
  const sure = person.places.filter(isSure);
  const moved = [...Map.groupBy(sure, momentOf)];
  if (moved.length < 2 || !moved.some(([moment]) => moment === undefined)) return homesOf(person.places, "people", linkTo(person)); // prettier-ignore
  // Who only moves within one place stays there for a reader.
  const [start] = moved.find(([moment]) => moment === undefined)![1];
  if (sure.every(({ place }) => place.name === start!.place.name))
    return homesOf(
      [start!, ...person.places.filter((place) => !isSure(place))],
      "people",
      linkTo(person),
    );
  const rows = moved
    .toSorted(([a], [b]) => Number(a !== undefined) - Number(b !== undefined))
    .map(([moment, places], at): Row => {
      const own = homesOf(places, "people", linkTo(person));
      const names = [...new Map(own.map(({ name, href }) => [name, { text: name, href: href! }])).values()]; // prettier-ignore
      return {
        id: `move-${at}`,
        kind: "people",
        name: moment ? `Once ${moment}` : "At the start",
        label: names.map(({ text }) => text).join(", "),
        lines: [names.flatMap((name, i) => [...(i === 0 ? [] : [{ text: i === names.length - 1 ? " and " : ", " }]), name])], // prettier-ignore
        spots: own.flatMap(({ spots }) => spots),
      };
    });
  return [...rows, ...homesOf(person.places.filter((place) => !isSure(place)), "people", linkTo(person))]; // prettier-ignore
}

/** Where they are: their own spot, their own picture when it is wide, or else that of the place that the first sentence names. */
function backdropOf({ address, places, opening }: PersonDocument) {
  const { spot, scene } = photosOf("person", address);
  // They stand in the middle of their own picture, and a band around their head shows them best.
  const own = spot ?? (scene && scene.width > scene.height ? { ...scene, focus: 36 } : undefined);
  const { place } = places.find(({ place }) => opening.includes(place.name)) ?? places[0] ?? {};
  if (own) return own;
  const { scene: around } = photosOf("place", place?.address ?? "");
  return around?.sky ? { ...around, focus: 50 + 100 * around.sky } : around;
}

/**
 * What a player wants to know first, beside what the first sentence says. A service that needs more than its price
 * has a part of its own below.
 */
function glanceOf(person: PersonDocument): Fact[] {
  const { buys } = person;
  const work = person.day?.parts.find(({ act }) => act === "shop");
  const [closed] = person.closed.length === 1 ? person.closed : [];
  const open = closed ? { from: closed.to, to: closed.from } : work;
  const isShop = person.sells.length > 0;
  return [
    ...(open && isShop ? [{ label: "Open", value: `${clock(open.from)} to ${clock(open.to)}` }] : []), // prettier-ignore
    ...servicesOf(person).filter(isBrief).map(({ title, price }) => ({ label: title, value: `${price} ${money}` })), // prettier-ignore
    ...(buys ? [{ label: "Buys for up to", value: `${grouped(buys.money)} ${money}` }] : []),
    ...person.groups.flatMap((group) => factionNamed(group) ?? []).slice(0, 1).map(({ name, href }) => ({ label: "Faction", value: [{ text: name, href }] })), // prettier-ignore
  ];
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
  const isSaid = (text: string) => {
    const moment = LATER.exec(text)?.[1] ?? lower(text).replace(/\.$/, "");
    return person.opening.includes(moment);
  };
  const moves = movesOf(person);
  const [only, ...others] = moves;
  // Beside other places, the row has to keep what tells it apart.
  /** What is true of all their places. It stands once above them, unless the first sentence says it. */
  const everywhere = others.length === 0 ? [] : only!.lines.filter((line) => others.every(({ lines }) => lines.some((other) => textOf(other) === textOf(line)))); // prettier-ignore
  const homes =
    only && others.length === 0
      ? [{ ...only, lines: only.lines.filter((line) => !isSaid(textOf(line))) }]
      : moves.map((row) => ({ ...row, lines: row.lines.filter((line) => !everywhere.some((other) => textOf(other) === textOf(line))) })); // prettier-ignore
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
  if (isMoving) {
    shop.kind = "shops";
    const start = homes.find((row) => row !== shop);
    const they = person.gender === "Male" ? "he" : person.gender === "Female" ? "she" : "they";
    if (start && /^Once you talk to /.test(shop.name))
      start.lines = [...start.lines, [{ text: `Talk to ${person.gender === "Male" ? "him" : person.gender === "Female" ? "her" : "them"} here first. Then ${they} open${they === "they" ? "" : "s"} the shop.` }]]; // prettier-ignore
  }
  return {
    address,
    name,
    /** Such as `Old Marsh Elf`, unless the first sentence says it. */
    kind: countOf(person) > 1 || person.opening.includes(person.race ?? "") ? null : [person.age === "Old" ? "Old" : null, person.race].filter(Boolean).join(" ") || null, // prettier-ignore
    opening: openingOf({ ...person, opening: sentenceOf(person) }, [
      // A quest without a page leads to whoever starts it, which can be this page.
      ...[...questsWith(person)]
        .flatMap(questNamed)
        .filter(({ href }) => !href.startsWith(`/people/${address}#`)),
      ...rides.flatMap(({ to }) => placeNamed(to)),
      ...[...person.places, ...person.sells, ...person.teaches].flatMap(({ conditions }) =>
        conditions.flatMap(namedIn),
      ),
    ]),
    factions: person.groups.flatMap((group) => factionNamed(group) ?? []),
    voice: person.voice ?? null,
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
    shopNotes: (person.sells[0]?.conditions ?? [])
      .filter(
        ({ kind, text }) =>
          // The places say on how many days someone is there.
          !/^(?:stock|unconfirmed|appears)$/.test(kind) &&
          !isSaid(text) &&
          person.sells.every(({ conditions }) => conditions.some((other) => other.text === text)),
      ) // prettier-ignore
      .map(onlyWhen),
    priceChanges: person.priceChanges.map((text) => linked(text, questNamed(questIn(text) ?? ""))),
    buys: buysOf(person),
    services: servicesOf(person).filter((service) => !isBrief(service)),
    /** What a quest takes away again, unless it stands above their shop. */
    losses: lossesOf(person),
    rides: rides
      .filter(({ unconfirmed }) => !unconfirmed)
      .map(({ to, price }) => ({
        name: to.name,
        href: `/places/${to.address}`,
        price,
        look: viewOf(photosOf("place", to.address).scene),
      }))
      .toSorted((a, b) => a.price - b.price),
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
  const { carries, canBePickpocketed, forms } = person;
  const all = [...new Map(carries.map((row) => [row.item.name, row])).values()].toSorted(
    (a, b) =>
      Number(treasures.has(b.item.name)) - Number(treasures.has(a.item.name)) || b.value - a.value,
  );
  const takeOf = ({ conditions }: CastItem) =>
    conditions.find(({ kind }) => kind === "take" || kind === "kill");
  const isWorn = (row: CastItem) => takeOf(row)?.text.startsWith("They wear it,") === true;
  const level = Math.max(...forms.map((form) => form.level));
  const waresOf = (rows: readonly CastItem[], isLoose: boolean) =>
    rows.map((row): Ware => {
      const weight = weightOf(row);
      const use = treasures.has(row.item.name) ? usesOf(person, row) : [];
      return {
        ...wareOf(row),
        // Nobody wears two of a thing. Another one of it lies in the bag, which says nothing here.
        ...(isWorn(row) ? { name: row.item.name } : {}),
        ...(treasures.has(row.item.name) ? { isOnly: true } : {}),
        ...(use.length > 0 ? { use } : {}),
        ...(isLoose && weight !== undefined ? { pocket: { level, weight, value: row.value } } : {}),
      };
    });
  const [pockets, worn] = [true, false].map(
    (isLoose) =>
    waresOf(all.filter((row) => (takeOf(row)?.short === "Pickpocket or kill") === isLoose), isLoose), // prettier-ignore
  );
  const bounty = carries.flatMap(({ conditions }) => conditions).find(({ kind }) => kind === "bounty"); // prettier-ignore
  const worth = Math.max(0, ...pockets!.map(({ pocket }) => pocket?.value ?? 0));
  return {
    pockets: pockets!,
    worn: worn!,
    /** Of several things for one place, they wear the best. */
    wearsAll: canBePickpocketed && worn!.length > 0 && all.filter((row) => takeOf(row)?.short !== "Pickpocket or kill").every(isWorn), // prettier-ignore
    /** Whether anyone cares about a crime against them. */
    isLawful: bounty !== undefined,
    /** What a failed try costs, from the cheapest thing to the dearest. */
    fine:
      bounty === undefined || bounties === null
        ? null
        : { least: bounties.theftLeast, most: Math.max(bounties.theftLeast, bounties.theftTimes * worth) }, // prettier-ignore
    kill: bounty?.short ?? null,
  };
}
const weightOf = ({ item }: CastItem) =>
  items.get(item.address?.split("#")[0] ?? "")?.versions.find(({ name }) => name === item.name)
    ?.facts.weight;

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
      ? [{ text: name, href: itemUrl(address) }]
      : [],
  );
}
/** Such as `Opens his house, where the Food Store Key lies.` */
function usesOf({ home, gender }: PersonDocument, { item }: CastItem): Piece[] {
  const opens = items.get(item.address ?? "")?.uses.opens ?? [];
  if (opens.length === 0) return [];
  if (home && opens.every(({ spot }) => spot && spot.map === "world" && isOn(home.ground, spot))) {
    const whose = gender === "Male" ? "his" : gender === "Female" ? "her" : "their";
    const things = thingsAt(home);
    return [
      { text: `Opens ${whose} house${things.length > 0 ? ", where the " : "."}` },
      ...things.flatMap((thing, at) => [...(at > 0 ? [{ text: at === things.length - 1 ? " and the " : ", the " }] : []), thing]), // prettier-ignore
      ...(things.length > 0 ? [{ text: things.length > 1 ? " lie." : " lies." }] : []),
    ];
  }
  const doors = [...new Set(opens.map(({ name, place }) => `${name === "Door" ? "a door" : name} ${atPlace(place.name)}`))]; // prettier-ignore
  return [{ text: `Opens ${and(doors.slice(0, 2))}` }];
}
