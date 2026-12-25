import type {
  CastLink,
  ChangedStanding,
  FactionDocument,
  StandingEffect,
  WornStanding,
} from "../../../../pipeline/src/publish/document.ts";
import type { CardItem } from "./cards.ts";
import { castUrl, faceOf, isCutout } from "./cast.server.ts";
import { factions, items, standings } from "./documents.server.ts";
import { linked, type Piece } from "./links.ts";
import type { Photo } from "./photos.ts";
import { iconUrl } from "./pictures.ts";
import { and } from "./words.ts";

/** Something that raises or lowers a standing, with how much. */
export interface Change {
  id: string;
  /** The kind of its mark. */
  kind: "quests" | "people";
  name: string;
  pieces: Piece[];
  points: string;
}
/** Someone in a row of small faces. */
export interface Face {
  name: string;
  href: string;
  picture?: Photo;
}

const peopleIn = (people: readonly CastLink[]) =>
  people.flatMap((person) => {
    const href = castUrl(person);
    return href ? [{ name: person.name, href, address: person.address }] : [];
  });
const facesOf = (people: readonly CastLink[]): Face[] =>
  peopleIn(people).map(({ name, href, address }) => {
    const picture = faceOf("person", address);
    return { name, href, ...(picture ? { picture } : {}) };
  });

/** Who does something at a step, as a card. What nobody in particular does isn't worth one. */
function cardOf({ step, page, quest, text, without }: StandingEffect, isGain: boolean): CardItem[] {
  const [person] = page ? peopleIn([page]) : [];
  if (!person) return [];
  const said = (isGain ? text : without).replace(`${person.name} `, "").replace(/\.$/, "");
  // The reply itself is long, and the game marks it when the time comes.
  const does = quest === null ? said : `trusts your good name in the quest "${quest}"`;
  const picture = faceOf("person", person.address);
  return [
    {
      id: `${person.address}-${step}`,
      kind: "people",
      name: person.name,
      href: person.href,
      line: isGain ? `From ${step}: ${does}` : `At ${step} or worse: ${does}`,
      ...(picture ? { picture, isCutout: isCutout("person", person.address) } : {}),
    },
  ];
}

const signed = (amount: number) =>
  `${amount > 0 ? "+" : "-"}${Math.abs(amount).toLocaleString("en-US")}`;

function changeOf({ amounts, quest, page, reply }: ChangedStanding): Change {
  const points = amounts.map(signed).join(" or ");
  if (quest !== null) return { id: quest, kind: "quests", name: quest, pieces: [], points };
  const pieces = linked(`Say this to ${page!.name}`, peopleIn([page!]));
  return { id: `${reply}`, kind: "people", name: `"${reply}"`, pieces, points };
}

/** Clothes that do the same for the same people stand together, each page once for all of its versions. */
const clothesOf = (worn: readonly WornStanding[], whom: string) =>
  [...Map.groupBy(worn, ({ amount }) => amount)].map(([amount, all]) => {
    const names = [...new Set(all.map(({ item }) => item.address ?? item.name))]
      .map((address) => ({ name: items.get(address)?.name ?? address, href: `/items/${address}` }))
      .toSorted((a, b) => a.name.localeCompare(b.name, "en"));
    return {
      id: `${whom} ${amount}`,
      points: signed(amount),
      pieces: [...linked(and(names.map(({ name }) => name)), names), { text: ` with ${whom}` }],
    };
  });

const stepAt = (fits: (edge: number) => boolean) =>
  standings.steps.find(({ edge }) => fits(edge))!.name;

export type FactionView = ReturnType<typeof viewOf>;
function viewOf(faction: FactionDocument) {
  const { address, name, icon, home, traders, otherTraders } = faction;
  // A town and its faction can have one name.
  const lives = home
    ? `Most of its people live in ${home.name === name ? "the town of " : ""}${home.name}.`
    : "";
  const isUseless = faction.gains.length === 0 && traders.length === 0;
  const useless = `A standing above ${stepAt((edge) => edge === 0)} brings you nothing yet.`;
  const others = facesOf(otherTraders);
  const outside = others.length === 1 ? " isn't a member, so your standing doesn't change the prices there." : " aren't members, so your standing doesn't change their prices."; // prettier-ignore
  return {
    address,
    name,
    icon: icon ? iconUrl(icon) : undefined,
    opening: linked(
      [lives, isUseless ? useless : ""].filter(Boolean).join(" "),
      home ? [{ name: home.name, href: `/places/${home.address}` }] : [],
    ),
    cards: [
      ...faction.gains.flatMap((effect) => cardOf(effect, true)),
      ...faction.losses.flatMap((effect) => cardOf(effect, false)),
    ],
    traders: facesOf(traders),
    /** Who trades here without being in it. */
    outsiders: others.length > 0 ? [...linked(and(others.map((one) => one.name)), others), { text: outside }] : [], // prettier-ignore
    raises: faction.raises.map(changeOf),
    /** What lowers it by a quest gives away how the quest can go, so the page folds it. */
    lowers: faction.lowers.map(changeOf),
  };
}

const rangeOf = (at: number) => {
  const { from } = standings.steps[at]!;
  const to = standings.steps[at + 1]?.from;
  if (from === null) return `${to! - 1} and less`;
  if (to == null) return `${from} and more`;
  return from < 0 && at < 3 ? `${to - 1} to ${from}` : `${from} to ${to - 1}`;
};

/** How much a page has to tell about a faction. Two of the same length stand side by side. */
const lengthOf = ({ cards, traders, raises }: FactionView) =>
  2 * cards.length + traders.length / 2 + raises.length;

export const factionPage = () => ({
  factions: [...factions.values()].map(viewOf).toSorted((a, b) => lengthOf(b) - lengthOf(a)),
  steps: standings.steps.map(({ name, edge }, at) => ({
    name,
    range: rangeOf(at),
    isStart: edge === 0,
  })),
  firstGain: stepAt((edge) => edge > 0),
  worst: { ...standings.steps[0]! },
  best: { ...standings.steps.at(-1)! },
  clothes: [
    ...clothesOf(standings.worn, "everyone"),
    ...[...factions.values()].flatMap(({ worn, name }) => clothesOf(worn, name)),
  ],
});
