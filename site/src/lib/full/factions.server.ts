import type {
  CastLink,
  ChangedStanding,
  FactionDocument,
  StandingEffect,
  WornStanding,
} from "../../../../pipeline/src/publish/document.ts";
import { isRuin } from "../../../../pipeline/src/rules/standings.ts";
import type { CardItem } from "./cards.ts";
import { castUrl, faceOf, isCutout, isSure, lookOf } from "./cast.server.ts";
import { lineFor } from "./castlists.server.ts";
import {
  factions,
  items,
  people,
  placeDocuments,
  quests,
  standings,
  questUrl,
  words,
} from "./documents.server.ts";
import { factionUrl } from "./factionlinks.server.ts";
import { piecesOf } from "./guidetext.server.ts";
import { linked, type Piece } from "./links.ts";
import { slug } from "./marks.ts";
import { photosOf } from "./photos.server.ts";
import type { Look, Photo } from "./photos.ts";
import { iconUrl } from "./pictures.ts";
import { withQuests } from "./services.server.ts";
import { and, atPlace, capitalized, someOf } from "./words.ts";

/** Someone in a row of small faces. */
interface Face {
  name: string;
  href: string;
  picture?: Photo;
}
/** Something that raises or lowers a reputation, with how much. */
export interface Change {
  id: string;
  name: string;
  href?: string;
  lines: Piece[][];
  points: string;
  /** The face of who gives the quest or hears the reply. */
  face?: Photo;
  /** The drawing of what a player wears for it. */
  look?: Look;
  /** The kind of its mark, for what has neither. */
  kind: "quests" | "people" | "finds";
}
/** What a player gets or loses at one step of the reputation. */
export interface StepView {
  name: string;
  range: string;
  /** How good the step is, from 0 to 100. */
  good: number;
  /** Who does something for a player, and what. */
  people: { name: string; href?: string; picture?: Photo; text: Piece[] }[];
  /** What nobody in particular does. */
  texts: string[];
}

const facesOf = (all: readonly CastLink[]): Face[] =>
  all.flatMap((person) => {
    const href = castUrl(person);
    const picture = faceOf(person.kind, person.address);
    return href ? [{ name: person.name, href, ...(picture ? { picture } : {}) }] : [];
  });

/** Where the words that the game explains stand. */
export const wordsPath = "/factions#words";
export const wordId = (name: string) => `word-${slug(name)}`;
/** The page of a place or a faction with this name. */
export function pageNamed(name: string): string | undefined {
  const place = [...placeDocuments.values()].find((one) => one.name === name && one.addition === null); // prettier-ignore
  const faction = [...factions.values()].find((one) => one.name === name);
  return place ? `/places/${place.address}` : faction && factionUrl(faction.address);
}

const number = (amount: number) => Math.abs(amount).toLocaleString("en-US");
const signed = (amount: number) =>
  isRuin(standings.steps, amount)
    ? `down to ${standings.steps[0]!.name}`
    : `${amount > 0 ? "+" : "-"}${number(amount)}`;

const rangeOf = (at: number) => {
  const { from, edge } = standings.steps[at]!;
  const to = standings.steps[at + 1]?.from;
  if (from === null) return `${to! - 1} or less`;
  if (to == null) return `${from} or more`;
  return edge < 0 ? `${to - 1} to ${from}` : `${from} to ${to - 1}`;
};
const placeOfStep = (name: string) => standings.steps.findIndex((step) => step.name === name);

/** What a step does to prices, such as `4 to 7% lower prices`. Nobody trades at the worst one. */
function pricesOf(
  { prices, pricesAtEnd }: (typeof standings.steps)[number],
  merchants: readonly Face[],
): Piece[][] {
  if (pricesAtEnd === null) return [];
  const [low, high] = [number(prices), number(pricesAtEnd)];
  const whose = merchants.length === 0 ? "" : ` from ${and(merchants.map(({ name }) => name))}`;
  const change = `${low === high ? low : `${low} to ${high}`}% ${prices > 0 ? "higher" : "lower"}`;
  return [linked(`${change} prices${whose}`, merchants)];
}

/** What happens at the steps, with those of one name together. A gain counts from its step on, a loss up to it. */
function stepsOf(effects: readonly StandingEffect[], isGain: boolean): StepView[] {
  return [...Map.groupBy(effects, ({ step }) => step)].map(([name, own]) => {
    const at = placeOfStep(name);
    const { edge } = standings.steps[at]!;
    const said = own.map((effect) => ({ ...effect, says: isGain ? effect.text : effect.without }));
    const view: StepView = {
      name,
      range: `${edge} or ${isGain ? "more" : "less"}`,
      good: (100 * at) / (standings.steps.length - 1),
      people: [],
      texts: said.filter(({ page }) => page === null).map(({ says }) => says),
    };
    for (const { page, says, quests: named } of said) {
      if (page === null) continue;
      const own = castUrl(page);
      const picture = faceOf(page.kind, page.address);
      const text = capitalized(says.replace(`${page.name} `, ""));
      view.people.push({
        name: page.name,
        ...(own ? { href: own } : {}),
        ...(picture ? { picture } : {}),
        text: withQuests(text, named),
      });
    }
    return view;
  });
}

const placeLink = ({ name, address }: { name: string; address: string }) => ({
  name,
  href: `/places/${address}`,
});

/** A quest that raises a reputation says who starts it, and one that lowers it which quest a player can finish instead. */
function questChange(
  faction: FactionDocument,
  change: ChangedStanding,
  isRaise: boolean,
  choices: string,
): Change {
  const name = change.quest!;
  const href = questUrl(name);
  const document = [...quests.values()].find((quest) => quest.name === name);
  const [giver] = document?.starts ?? [];
  const face = giver?.page && faceOf(giver.page.kind, giver.page.address);
  const start =
    giver && isRaise
      ? linked(`${giver.name}, ${giver.place.name}`, [...(giver.page ? facesOf([giver.page]) : []), placeLink(giver.place)]) // prettier-ignore
      : null;
  const others = isRaise ? faction.lowers : faction.raises;
  const isOpen = change.amounts.length > 1 || others.some(({ quest }) => quest === name);
  // The other quest of a pair, of which a player can finish only one.
  const rival = isRaise ? undefined : document?.closes.find(({ quest }) => others.some((other) => other.quest === quest?.name)); // prettier-ignore
  const rivalUrl = rival?.quest ? questUrl(rival.quest.name) : undefined;
  return {
    id: name,
    kind: "quests",
    name,
    ...(href ? { href } : {}),
    ...(face ? { face } : {}),
    lines: [
      ...(start ? [start] : []),
      ...(isOpen ? [[{ text: choices }]] : []),
      ...(rival ? [linked(rival.text, rival.quest && rivalUrl ? [{ name: rival.quest.name, href: rivalUrl }] : [])] : []), // prettier-ignore
    ],
    // One for each way in which the quest can end.
    points: and(change.amounts.toReversed().map(signed), "or"),
  };
}

/** The quests first, then what a player can do again, then what they can say. */
function changesOf(faction: FactionDocument, isRaise: boolean, choices: string): Change[] {
  const all = isRaise ? faction.raises : faction.lowers;
  const said = new Set<string>();
  const changes = all.flatMap((change): Change[] => {
    const { amounts, quest, page, reply, object, place, note } = change;
    if (quest !== null) return [questChange(faction, change, isRaise, choices)];
    const points = signed(amounts[0]!);
    if (object !== null) {
      const deed = reply?.replace(/^\[|\]$/g, "") ?? "";
      const where = place ? ` ${atPlace(place.name)}` : "";
      const lines = [linked(`${deed}${where}. ${note ?? ""}`, place?.address ? [placeLink({ name: place.name, address: place.address })] : [])]; // prettier-ignore
      return [{ id: object, kind: "finds", name: object, lines, points }];
    }
    // Of several things to say to one person, the one that changes most is enough.
    if (page === null || said.has(page.address)) return [];
    said.add(page.address);
    const face = faceOf(page.kind, page.address);
    const [spot] = people.get(page.address)?.places.filter(isSure) ?? [];
    const lines = [
      linked(
        `${isRaise ? "Say" : "When you say"} this to ${page.name}${spot ? ` ${atPlace(spot.place.name)}` : ""}.`,
        [...facesOf([page]), ...(spot ? [placeLink(spot.place)] : [])],
      ),
    ];
    return [{ id: `${reply}`, kind: "people", name: `"${reply}"`, lines, points, ...(face ? { face } : {}) }]; // prettier-ignore
  });
  const again = (change: Change) =>
    change.kind === "finds" ? 0 : change.kind === "quests" ? -1 : 1;
  return [
    ...changes.toSorted((a, b) => again(a) - again(b)),
    ...clothesOf(faction.worn.filter(({ amount }) => amount > 0 === isRaise)),
  ];
}

/** Clothes that do the same stand in one row, each page once for all of its versions. */
function clothesOf(worn: readonly WornStanding[]): Change[] {
  return [...Map.groupBy(worn, ({ amount }) => amount)].map(([amount, all]) => {
    const [first, ...others] = [...new Set(all.map(({ item }) => item.address ?? ""))]
      .map((address) => ({ name: items.get(address)!.name, href: `/items/${address}`, address }))
      .toSorted((a, b) => a.name.localeCompare(b.name, "en"));
    const look = lookOf(first!.address);
    const clothes = [first!, ...others].map(({ name }) => name);
    return {
      id: `${first!.address} ${amount}`,
      kind: "finds",
      name: first!.name,
      href: first!.href,
      ...(look ? { look } : {}),
      lines: [
        linked(`Only while you wear ${others.length === 0 ? "it" : and(clothes, "or")}.`, others),
      ],
      points: signed(amount),
    };
  });
}

/** How many members of a faction a player meets in each place. */
function countsOf({ members }: FactionDocument): Map<string, number> {
  const counts = new Map<string, number>();
  for (const { address } of members)
    for (const { place } of people.get(address)!.places.filter(isSure))
      // Someone who only passes by is near a place and not in it.
      if (placeDocuments.get(place.address)!.name === place.name)
        counts.set(place.address, (counts.get(place.address) ?? 0) + 1);
  return counts;
}
const counts = new Map([...factions].map(([address, faction]) => [address, countsOf(faction)]));

/** The places where a player meets many of them. Two are enough for a sentence. */
function homesOf({ address, home, members }: FactionDocument) {
  if (home) return [placeLink(home)];
  return [...counts.get(address)!]
    .filter(([, count]) => count > 1 && count >= members.length / 3)
    .toSorted((a, b) => b[1] - a[1])
    .slice(0, 2)
    .map(([place]) => placeLink(placeDocuments.get(place)!));
}

/** Everyone in a faction whom a player can meet. Outside its home their place stands on the card too. */
const membersOf = ({ members, home }: FactionDocument): CardItem[] =>
  members.map((member) => {
    const { kind, address, name } = member;
    const own = people.get(address)!.places;
    const sure = own.filter(isSure);
    const places = [...new Set((sure.length > 0 ? sure : own).map(({ place }) => placeDocuments.get(place.address)!.name))]; // prettier-ignore
    const href = castUrl(member)!;
    const picture = faceOf(kind, address);
    const isAway = places.length === 1 && places[0] !== home?.name;
    return {
      name,
      href,
      kind: "people",
      line: lineFor(href),
      ...(isAway ? { when: places[0]! } : {}),
      ...(picture ? { picture, isCutout: isCutout(kind, address) } : {}),
    };
  });

/** The place where a player meets most of them, of those that belong to no other faction more. */
function sceneOf({
  address,
  home,
}: FactionDocument): { picture: Photo; place: string } | undefined {
  const isTheirs = (place: string, count: number) =>
    [...counts].every(([other, own]) => other === address || (own.get(place) ?? 0) < count);
  const places = [...counts.get(address)!]
    .filter(([place, count]) => isTheirs(place, count))
    .toSorted((a, b) => b[1] - a[1])
    .map(([place]) => place);
  for (const place of [...(home ? [home.address] : []), ...places]) {
    const { scene } = photosOf("place", place);
    if (scene) return { picture: scene, place: placeDocuments.get(place)!.name };
  }
  return undefined;
}

/** The steps at which something that ends at a step is still there, such as `Neutral or better`. */
const above = (step: string) => `${standings.steps[placeOfStep(step) + 1]!.name} or better`;
/** The one thing that sets a faction apart: what somebody does for its friends, then its merchants. */
export function lineOf({ gains, losses, traders, raises }: FactionDocument): string {
  const gain = gains.findLast(({ brief }) => brief !== null);
  if (gain) return `${capitalized(gain.brief!)} at ${gain.step}`;
  const loss = losses.find(({ page, brief }) => page !== null && brief !== null);
  if (loss) return `${loss.only} at ${above(loss.step)}`;
  if (traders.length > 0)
    return `Lower prices from ${traders.length === 1 ? traders[0]!.name : `${traders.length} merchants`} with a good reputation`;
  const own = raises.filter(({ quest }) => quest !== null).length;
  return own === 0 ? "" : `${own} quest${own === 1 ? "" : "s"} for a better reputation`;
}

/** Everything that a reputation changes, for the card of a faction. One of it alone would pass for all. */
export function effectsOf(faction: FactionDocument): string[] {
  const { gains, losses, traders } = faction;
  const names = traders.map(({ name }) => name);
  const all = [
    ...(names.length > 0 ? [`A good reputation lowers the prices of ${someOf(names)}, and a bad one raises them.`] : []), // prettier-ignore
    ...gains.flatMap(({ brief, step }) => (brief === null ? [] : [`${capitalized(brief)} at ${step}.`])), // prettier-ignore
    ...losses.map(({ only, step }) => `${only} at ${above(step)}.`),
  ];
  const line = lineOf(faction);
  return all.length > 0 || line === "" ? all : [`${line}.`];
}

const WORDS: Record<number, string> = { 3: "three", 4: "four", 5: "five", 6: "six" };
/** How far the quests of a faction bring a player, and what is left for something that works again and again. */
export function reachOf({ raises }: FactionDocument): string {
  const own = raises.filter(({ quest }) => quest !== null);
  const documents = own.flatMap(
    ({ quest }) => [...quests.values()].find(({ name }) => name === quest) ?? [],
  );
  // Without the pages of the quests, nobody knows whether one of them closes another.
  const isFree = documents.every(({ closes }) => closes.every((one) => own.every(({ quest }) => quest !== one.quest?.name))); // prettier-ignore
  if (own.length === 0 || documents.length < own.length || !isFree) return "";
  const sum = own.reduce((all, { amounts }) => all + amounts[0]!, 0);
  const good = standings.steps.filter(({ edge }) => edge > 0);
  const reached = good.findLast(({ edge }) => edge <= sum);
  const [only] = own;
  const which = own.length === 1 ? `"${only!.quest}"` : own.length === 2 ? "both quests" : `all ${WORDS[own.length] ?? own.length} quests`; // prettier-ignore
  const upTo = own.some(({ amounts }) => amounts.length > 1) ? "up to " : "";
  const first = `With ${which}, you get ${upTo}${sum} reputation${reached ? ` and become ${reached.name}` : ""}.`;
  const repeated = raises.find(({ object }) => object !== null);
  if (!repeated) return first;
  const times = good.filter(({ edge }) => edge > sum).map(({ name, edge }) => `${Math.ceil((edge - sum) / repeated.amounts[0]!)} times for ${name}`); // prettier-ignore
  return times.length === 0
    ? first
    : `${first} After that, use the ${repeated.object} ${and(times)}.`;
}

/** What a written text says of them, each sentence with whoever says it in the game. */
const aboutOf = ({ about }: FactionDocument): { text: Piece[]; by: Piece[] }[] =>
  about.map(({ text, people: tellers, books, isWord }) => {
    const by = [
      ...facesOf(tellers).map(({ name, href }) => ({ text: name, href })),
      ...books.map(({ name, address }) => ({ text: name, href: `/items/${address}` })),
      ...(isWord ? [{ text: "the game's own dictionary", href: wordsPath }] : []),
    ];
    return { text: piecesOf(text), by: by.flatMap((one, at) => (at === 0 ? [one] : [{ text: ", " }, one])) }; // prettier-ignore
  });
/** Every book and item that a player can get and whose own text names them. */
function namedBy({ name }: FactionDocument): Piece[] {
  // "Tsubaki" for "Tsubaki Otsoboro", because nobody writes the whole name.
  const word = new RegExp(`(?<!\\p{L})${name.split(" ")[0]}(?!\\p{L})`, "u");
  const found = [...items.values()].filter(
    ({ unconfirmed, versions }) =>
    unconfirmed === null && versions.some(({ facts }) => [facts.description ?? "", ...(facts.book?.pages ?? [])].some((text) => word.test(text))), // prettier-ignore
  );
  return found
    .toSorted((a, b) => Number(b.type === "Book") - Number(a.type === "Book") || a.name.localeCompare(b.name, "en")) // prettier-ignore
    .flatMap(({ name: title, address }, at) => [...(at === 0 ? [] : [{ text: ", " }]), { text: title, href: `/items/${address}` }]); // prettier-ignore
}

/** `choices` is what a quest says whose points depend on how it goes. */
export function factionAt(address: string, choices: string) {
  const faction = factions.get(address);
  if (!faction) throw new Error(`there is no faction "${address}"`);
  const homes = homesOf(faction);
  const scene = sceneOf(faction);
  const { name, icon, gains, losses, traders } = faction;
  return {
    address,
    name,
    icon: icon ? iconUrl(icon) : undefined,
    kind: [
      { text: "Faction", href: "/factions" },
      ...(homes.length === 0 ? [] : linked(` in ${and(homes.map((home) => home.name))}`, homes)),
    ],
    ...(scene ? { scene } : {}),
    about: aboutOf(faction),
    namedBy: namedBy(faction),
    gains: stepsOf(gains, true),
    losses: stepsOf(losses, false),
    merchants: facesOf(traders),
    members: membersOf(faction),
    raises: changesOf(faction, true, choices),
    reach: reachOf(faction),
    lowers: changesOf(faction, false, choices),
  };
}

/** With `merchants`, the prices of each step say whose they are. */
export const factionList = (merchants: readonly Face[]) => ({
  tiles: [...factions.values()].map((faction): CardItem => {
    const { address, name, icon } = faction;
    const scene = sceneOf(faction);
    return {
      id: address,
      name,
      href: factionUrl(address),
      kind: "people",
      line: lineOf(faction),
      // Without a picture, the emblem takes its place.
      ...(icon ? { [scene ? "emblem" : "icon"]: iconUrl(icon) } : {}),
      ...(scene ? { picture: scene.picture } : {}),
    };
  }),
  steps: standings.steps.map((step, at) => ({
    name: step.name,
    range: rangeOf(at),
    texts: [
      ...(step.edge === 0 ? [[{ text: "You start here" }]] : pricesOf(step, merchants)),
      ...(at === 0 ? [[{ text: "Its members refuse to talk or trade with you, except for quests" }]] : []), // prettier-ignore
    ],
  })),
  /** Whether anyone does something only for those whom a faction likes. */
  hasFriends: [...factions.values()].some(({ gains }) => gains.length > 0),
  start: standings.steps.find(({ edge }) => edge === 0)!.name,
  /** The words that the game explains, each with the page of what bears the name. */
  words: words.map(({ name, others, meanings, language }) => ({
    id: wordId(name),
    name,
    // A place comes before the people who live there.
    href: pageNamed(name),
    others,
    meaning: meanings.join(" "),
    language,
  })),
  // Those that change most stand first.
  clothes: clothesOf(standings.worn.toSorted((a, b) => Math.abs(b.amount) - Math.abs(a.amount))),
});
