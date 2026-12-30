import type { WornStanding } from "../../../../pipeline/src/publish/document.ts";
import type { GrownText } from "../../../../pipeline/src/rules/scaling.ts";
import { opinionFactor } from "../../../../pipeline/src/rules/prices.ts";
import { character } from "#lib/build.ts";
import { lookOf } from "./cast.server.ts";
import { basics, factions, items, quests, questUrl, standings } from "./documents.server.ts"; // prettier-ignore
import { likedFor } from "./liking.ts";
import { factionUrl } from "./factionlinks.server.ts";
import { signed } from "./factions.server.ts";
import { rowUrl } from "./itemlinks.server.ts";
import type { Piece } from "./links.ts";
import type { Look } from "./photos.ts";
import { iconUrl } from "./pictures.ts";
import { ruleLink } from "./statlinks.ts";
import { wayTo } from "./named.server.ts";
import { confirmed } from "./sources.ts";
import { rivalsOf } from "./questlist.server.ts";

/** One of the numbers that make up what a person thinks of the player. */
export interface Share {
  id: string;
  name: string;
  href?: string;
  looks: Look[];
  /** What changes the number, and by how much. */
  counts: { points: string; what: string }[];
  line: Piece[];
}
/** Clothes that do something together, whichever piece of them a player wears. */
export interface WornSet {
  name: string;
  pieces: { name: string; href: string; look: Look | undefined }[];
  /** Whose opinion they change, and by how much. */
  changes: { who: string; href?: string; emblem?: string; points: string; isGood: boolean }[];
  /** What the number means for someone who thinks nothing else of the player. */
  means: string;
}
/** An item that makes people like the player more. */
export interface Liking {
  name: string;
  href: string;
  look: Look | undefined;
  /** The game's sentence, whose numbers can follow the character. */
  effect: GrownText;
  /** The highest level of a target that it works on, such as `5`. */
  level?: string;
  way: Piece[];
}
/** A quest with what it does to the reputation. */
export interface Side {
  name: string;
  href?: string;
  changes: { who: string; href: string; emblem?: string; points: string; isGood: boolean }[];
}

const { opinion } = character.trade;
/** `21% higher prices`, by the rule for every merchant, from someone who thinks nothing else of the player. */
function meaningOf(amount: number): string {
  const percent = (1 / opinionFactor(opinion, amount) - 1) * 100;
  const size = Math.abs(percent) < 1 ? "Under 1" : `${Math.round(Math.abs(percent))}`;
  return `${size}% ${percent > 0 ? "higher" : "lower"} prices`;
}

function setsOf(): WornSet[] {
  const all: { who: string; href?: string; emblem?: string; worn: WornStanding }[] = [
    ...standings.worn.map((worn) => ({ who: "Everyone", worn })),
    ...[...factions.values()].flatMap(
      ({ name, address, icon, worn: own }) =>
      own.map((worn) => ({ who: name, href: factionUrl(address), ...(icon ? { emblem: iconUrl(icon) } : {}), worn })), // prettier-ignore
    ),
  ];
  return [...Map.groupBy(all, ({ worn }) => worn.name)]
    .map(([name, own]): WornSet & { size: number } => {
      const amounts = own.map(({ worn }) => worn.amount);
      const [first] = own;
      return {
        name,
        size: Math.max(...amounts.map(Math.abs)),
        pieces: first!.worn.items.map(({ name: piece, address }) => ({ name: piece, href: `/items/${address}`, look: lookOf(address) })), // prettier-ignore
        changes: own
          .toSorted((a, b) => b.worn.amount - a.worn.amount)
          .map(({ worn, ...who }) => ({ ...who, points: signed(worn.amount), isGood: worn.amount > 0 })), // prettier-ignore
        means: own.length === 1 ? meaningOf(first!.worn.amount) : "",
      };
    })
    .toSorted((a, b) => b.size - a.size)
    .map(({ size: _, ...set }) => set);
}

/** Every item that a player can get and that makes people like them, from the weakest to the strongest. */
function likings(): Liking[] {
  const strength = ({ effect }: Liking) => likedFor(effect.text)!.points;
  return [...items.values()]
    .flatMap((item) =>
      item.versions.flatMap((version): Liking[] => {
        const effect = version.facts.effects.find(({ text }) => likedFor(text) !== null);
        if (!effect || confirmed(version.sources).length === 0) return [];
        const [level] = version.facts.effects.flatMap(({ text }) => /\bup to Level (\d+)/.exec(text)?.[1] ?? []); // prettier-ignore
        const { text, grows } = effect;
        return [{ name: version.name, href: rowUrl(item, version), look: lookOf(item.address), effect: { text, grows }, ...(level ? { level } : {}), way: wayTo(version) }]; // prettier-ignore
      }),
    )
    .toSorted((a, b) => strength(a) - strength(b) || a.name.localeCompare(b.name, "en"));
}

/** What a quest does to every faction, the gains first. */
const changedBy = (quest: string): Side["changes"] =>
  [...factions.values()]
    .flatMap(({ name, address, icon, raises, lowers }) =>
      [...raises, ...lowers].flatMap(
        ({ quest: own, amounts }) =>
        own === quest ? [{ who: name, href: factionUrl(address), ...(icon ? { emblem: iconUrl(icon) } : {}), amount: amounts[0]! }] : [], // prettier-ignore
      ),
    )
    .toSorted((a, b) => b.amount - a.amount)
    .map(({ amount, ...who }) => ({ ...who, points: signed(amount), isGood: amount > 0 }));

/** Two quests of which a player can only complete one, where that changes a reputation. */
function sidesOf(): [Side, Side][] {
  const sideOf = ({ name }: { name: string }): Side => {
    const href = questUrl(name);
    return { name, ...(href ? { href } : {}), changes: changedBy(name) };
  };
  return [...quests.values()]
    .flatMap((one) =>
      rivalsOf(one)
        .filter(({ address }) => one.address < address)
        .map((other): [Side, Side] => [sideOf(one), sideOf(other)]),
    )
    .filter((pair) => pair.every(({ changes }) => changes.length > 0));
}

const statLook = (id: string) => {
  const icon = character.stats.find((stat) => stat.id === id)?.icon;
  return icon ? [iconUrl(icon)] : [];
};
/** The four numbers that a person adds up, in the order in which a player can do something about them. */
function sharesOf(sets: readonly WornSet[]): Share[] {
  const amounts = standings.worn.map(({ amount }) => amount);
  const wrong = "offences" in basics ? basics.offences : undefined;
  return [
    {
      id: "faction",
      name: "Faction reputation",
      looks: [...factions.values()].flatMap(({ icon }) => (icon ? iconUrl(icon) : [])).slice(0, 3),
      counts: [],
      line: [{ text: "Crimes don't change your reputation with a faction." }], // prettier-ignore
    },
    {
      id: "deeds",
      name: "Crimes and failed checks",
      looks: statLook("thievery"),
      ...(wrong
        ? {
            counts: [
              { points: `-${wrong.failedCheck}`, what: "Failed check" },
              { points: `-${wrong.kill}`, what: "Kill in front of them" },
              { points: `-${wrong.hit}`, what: "Each hit" },
              { points: `-${wrong.theft.least} to -${wrong.theft.most}`, what: "Theft" },
            ],
            line: [{ text: "People forgive most of a crime after you pay your " }, ruleLink("bounty", "bounty"), { text: "." }],
          }
        : { counts: [], line: [{ text: "People like you less if you fail a check with them or if they see you commit a crime." }] }), // prettier-ignore
    },
    {
      id: "charisma",
      name: "Charisma",
      href: "/character/charisma",
      looks: statLook("charisma"),
      counts: [
        { points: `+${opinion.perCharisma}`, what: `Each point above ${opinion.neutral}` },
        { points: `-${opinion.perCharisma}`, what: `Each point below ${opinion.neutral}` },
      ],
      line: [],
    },
    ...(sets.length === 0
      ? []
      : [
          {
            id: "worn",
            name: "Clothes",
            href: "#clothes",
            looks: sets.slice(0, 2).flatMap(({ pieces }) => pieces.at(-1)?.look ?? []),
            counts: [{ points: `${signed(Math.min(...amounts))} to ${signed(Math.max(...amounts))}`, what: "Depends on the set" }], // prettier-ignore
            line: [],
          },
        ]),
  ];
}

/** What makes up an opinion, what clothes do to it, how to be liked again and where a player takes a side. */
export function opinions() {
  const sets = setsOf();
  return { shares: sharesOf(sets), sets, likings: likings(), sides: sidesOf() };
}
export type Opinions = ReturnType<typeof opinions>;
