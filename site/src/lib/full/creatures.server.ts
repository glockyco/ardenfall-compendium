import { itemUrl } from "./itemlinks.server.ts";
import { rangeOf } from "./attackrange.ts";
import { PER_HIT } from "./effects.ts";
import type {
  CastLink,
  AttackRow,
  CreatureDocument,
  Drop as DropRow,
  Form,
  Habitat,
  PlaceLink,
} from "../../../../pipeline/src/publish/document.ts";
import { grouped } from "../../../../pipeline/src/publish/numbers.ts";
import {
  awayLine,
  doubtOf,
  habitatsShown,
  lookOf,
  isSure,
  openingOf,
  whoOf,
} from "./cast.server.ts";
import {
  creatures,
  interiorMaps,
  items,
  placeDocuments,
  placeTitle,
  worldMap,
} from "./documents.server.ts";
import { insidesOf, spotsAt } from "./insides.server.ts";
import { slug } from "./marks.ts";
import { linked, type Piece } from "./links.ts";
import { effectGroups } from "../guide/effects.ts";
import { ruleNamed, ruleUrl } from "./statlinks.ts";
import { isDemo } from "#lib/build.ts";
import { figureOf, type Look, type Photo } from "./photos.ts";
import { photosOf, veiled } from "./photos.server.ts";
import { fightsAt, questPartsAt } from "./questlinks.server.ts";
import type { Row } from "./rows.ts";
import { stillOf } from "#lib/map/still.ts";
import { ringOf } from "#lib/map/reach.ts";
import { eachOdds, odds, secretIn, shareOf, thereOf, told } from "./sources.ts";
import { beforePlace, and, capitalized, placesInText, spotName, span } from "./words.ts";
import { conditionText } from "./named.server.ts";
import { wayOf } from "./ways.server.ts";
import { placePath } from "./placelinks.ts";

const least = (numbers: readonly number[]) => Math.min(...numbers);
const most = (numbers: readonly number[]) => Math.max(...numbers);
const whole = (value: number) => grouped(Math.round(value));
/** `120 to 135`, or one number when both are the same. */
const range = (numbers: readonly number[]) => {
  const [from, to] = [whole(least(numbers)), whole(most(numbers))];
  return from === to ? from : `${from} to ${to}`;
};

/** The game brings in some creatures with next to no health. They would hide what the others can take. */
const FRAIL = 10;
const formsOf = ({ places, forms }: CreatureDocument): readonly Form[] => {
  const met = new Set(habitatsShown(places).flatMap((home) => home.forms));
  const own = forms.filter(({ label }) => met.has(label));
  const sturdy = own.filter(({ health }) => health >= FRAIL);
  return sturdy.length > 0 ? sturdy : own;
};
const hitOf = ({ damage }: AttackRow) => damage ?? 0;
/** Where a player meets it for certain. What it is like elsewhere stands with those places on its page. */
export const levelsOf = ({ places }: CreatureDocument) => {
  const levels = habitatsShown(places).flatMap(({ level }) => [level.from, level.to]);
  return { from: least(levels), to: most(levels) };
};
export const levelText = (creature: CreatureDocument) => {
  const { from, to } = levelsOf(creature);
  return span(from, to);
};
const healthText = (creature: CreatureDocument) =>
  range(formsOf(creature).map(({ health }) => health));

/** The resistances of all its forms, in shares from 0 to 1. A negative one is a weakness. */
function resistancesOf(creature: CreatureDocument) {
  const [first, ...others] = formsOf(creature);
  return (first?.resistances ?? []).filter(({ against, share }) =>
    others.every(({ resistances }) =>
      resistances.some((other) => other.against === against && other.share === share),
    ),
  );
}
const percent = (share: number) => `${Math.round(Math.abs(share) * 100)}%`;

interface Glance {
  label: string;
  value: string;
  note?: string;
  /** What explains the kinds of damage. */
  href?: string;
  /** The answer is that there is nothing, which is said quietly. */
  isNone?: boolean;
}

/** Which hits count as Magic or as an element. The page about the Demo doesn't say it. */
const KINDS_OF_DAMAGE = isDemo ? {} : { href: ruleUrl("damage-kinds") };
const HOWS: Record<AttackRow["kind"], string> = {
  Melee: "in melee",
  Ranged: "with a shot",
  Charge: "with a charge",
  Leap: "with a leap",
  Teleport: "when it teleports to you",
  Area: "with its area attack",
  Waking: "when it wakes",
};

/** The hardest hit in a fight with every way to deal it. What only a sleeping one does stands apart, because it comes once. */
const hardestOf = (attacks: readonly AttackRow[]) => {
  const damage = most([0, ...attacks.map(hitOf)]);
  const same = attacks.filter((attack) => whole(hitOf(attack)) === whole(damage));
  return { damage, hows: [...new Set(same.map(({ kind }) => HOWS[kind]))] };
};
const isWaking = ({ kind }: AttackRow) => kind === "Waking";

/**
 * The same answers in the same order for every creature: what it is and does on the left of its figure, and what hurts
 * it on the right. A range, weakness or resistance that it lacks is left out.
 */
function glanceSides(creature: CreatureDocument): [left: Glance[], right: Glance[]] {
  const forms = formsOf(creature);
  const attacks = forms.flatMap((form) => form.attacks);
  const fight = hardestOf(attacks.filter((attack) => !isWaking(attack)));
  const wakes = hardestOf(attacks.filter(isWaking));
  const all = resistancesOf(creature);
  const weak = all.filter(({ share }) => share < 0);
  const strong = all.filter(({ share }) => share > 0).toSorted((a, b) => b.share - a.share);
  const immune = strong.filter(({ share }) => share >= 1);
  const partly = strong.filter(({ share }) => share < 1);
  const far = attacks.filter(({ kind, damage }) => kind === "Ranged" && damage !== null);
  const reach = most([0, ...far.map((attack) => rangeOf(attack, creature.rest) ?? 0)]);
  const against = (rows: typeof all) =>
    rows.map(({ against: what, share }) => `${what} ${percent(share)}`).join(", ");
  return [
    [
      { label: "Level", value: levelText(creature) },
      { label: "Health", value: healthText(creature) },
      ...(fight.damage > 0
        ? [{ label: PER_HIT, value: `up to ${whole(fight.damage)}`, note: and(fight.hows, "or") }]
        : attacks.length > 0
          ? [{ label: PER_HIT, value: "None", isNone: true }]
          : []),
      ...(wakes.damage > 0
        ? [{ label: "Damage it deals when it wakes up", value: whole(wakes.damage) }]
        : []),
      ...(reach > 0 ? [{ label: "Range", value: `${whole(reach)} m` }] : []),
    ],
    [
      ...(weak.length > 0
        ? [
            {
              label: weak.length > 1 ? "Weaknesses" : "Weakness",
              value: against(weak).replaceAll(/ (\d)/g, " +$1"),
              ...KINDS_OF_DAMAGE,
            },
          ]
        : []),
      ...(immune.length > 0
        ? [
            {
              label: "Immune to",
              value: and(immune.map(({ against: what }) => what)),
              ...KINDS_OF_DAMAGE,
            },
          ]
        : []),
      ...(partly.length > 0
        ? [
            {
              label: partly.length > 1 ? "Resistances" : "Resistance",
              value: against(partly),
              ...KINDS_OF_DAMAGE,
            },
          ]
        : []),
      { label: "XP", value: range(forms.map(({ experience }) => experience)) },
    ],
  ];
}
export const glanceOf = (creature: CreatureDocument): Glance[] => glanceSides(creature).flat();

/** A creature in the table that compares all of them, with the numbers by which a reader sorts it. */
export interface CreatureRow {
  address: string;
  name: string;
  look: Look | undefined;
  level: { text: string; from: number; to: number };
  health: { text: string; from: number; to: number };
  damage: number;
  /** Such as `Shock +25%`, or nothing. */
  weakness: string;
  /** Such as `with a shot`. */
  how: string;
  isUnconfirmed: boolean;
}
export function creatureRow(creature: CreatureDocument): CreatureRow {
  const forms = formsOf(creature);
  const { damage, hows } = hardestOf(forms.flatMap(({ attacks }) => attacks.filter((attack) => !isWaking(attack)))); // prettier-ignore
  const health = forms.map((form) => form.health);
  const weak = resistancesOf(creature).filter(({ share }) => share < 0);
  return {
    address: creature.address,
    name: creature.name,
    look: figureOf("creature", photosOf("creature", creature.address).cutout),
    level: { text: levelText(creature), ...levelsOf(creature) },
    health: { text: healthText(creature), from: least(health), to: most(health) },
    damage: Math.round(damage),
    how: damage > 0 ? and(hows) : "",
    weakness: weak.map(({ against, share }) => `${against} +${percent(share)}`).join(", "),
    isUnconfirmed: creature.unconfirmed !== null,
  };
}
const SHOCK = "Shock";
/** Whether a creature deals Shock damage to a player. In the Demo, none does. */
const hasShock = [...creatures.values()].some(({ forms }) =>
  forms.some(
    ({ attacks }) =>
    attacks.some(({ damageType, applies }) => damageType === SHOCK || applies.some(({ effect }) => effect === SHOCK)), // prettier-ignore
  ),
);
/** The effects that a player can have, with their rows on the page about the rules. */
const onYou = effectGroups.filter(({ id }) => id === "on-you").flatMap(({ effects }) => effects.flatMap(({ id, name }) => ruleNamed(name, id))); // prettier-ignore
/** What an effect of the game does to a player, where its name doesn't say it. */
const EFFECTS: Readonly<Record<string, string>> = {
  Wet: `Its attacks make you Wet, which puts out fire on you${hasShock ? " but increases the Shock Damage you take" : ""}.`,
};
/**
 * What to know for a fight against it. How it behaves comes from the game's code: `IdleStackAIState` lets a creature
 * without a routine stand, `NPCSensors.IsInViewAngle` leaves out what is behind it, and `AITargetter.RecalculateTarget`
 * drops a target that is farther away than it sees.
 */
export function adviceOf(creature: CreatureDocument): string[] {
  const attacks = formsOf(creature).flatMap((form) => form.attacks);
  if (attacks.length === 0) return ["It doesn't attack you."];
  const lines: string[] = [];
  const waking = attacks.find(({ kind }) => kind === "Waking");
  const { does, wakes, sees } = creature.rest;
  const blow = waking ? ` When it wakes up, it damages everyone within ${waking.range} m.` : "";
  if (does === "sleeps")
    lines.push(`It sleeps until you hit it or ${wakes === null ? "come close" : `come within ${wakes} m`}, and crouching doesn't help.${blow}`); // prettier-ignore
  else if (waking) lines.push(`Some of them sleep until something disturbs them.${blow}`);
  // One that was placed by hand can be stuck or tied to its scene.
  if (!creature.isPlaced && sees !== null)
    lines.push(
      does === "stands"
        ? `It sees you from ${sees} m away. Run farther than that and it stops chasing you.`
        : `It stops chasing you once you are more than ${sees} m away.`,
    );
  const stuns = attacks.filter(({ applies }) => applies.some(({ effect }) => effect === "Stunned"));
  if (stuns.length > 0) {
    const [{ kind, applies }] = stuns as [AttackRow];
    const pulls = applies.some(({ effect }) => effect === "Pull");
    const seconds = applies.find(({ effect }) => effect === "Stunned")?.seconds;
    lines.push(
      `Its ${kind === "Ranged" ? "shot" : "strike"} ${pulls ? "pulls you in and " : ""}stuns you${seconds ? ` for ${seconds} seconds` : ""}.${blockOf(stuns, "it")}`,
    );
  }
  const shots = attacks.filter(({ kind, damage }) => kind === "Ranged" && damage !== null);
  if (shots.length > 0) {
    const how = volleyOf(shots);
    const isFirstOnly = how !== null && !how.eachHurts;
    const isUnblocked = shots.every(({ block }) => block === "nobody");
    lines.push(
      [
        "It shoots at you from a distance.",
        ...(how ? [`${how.isSometimes ? "Sometimes it fires" : "It fires"} ${how.told}.`] : []),
        ...(isFirstOnly
          ? [`Only the first shot that hits you does damage${isUnblocked ? ", and you can't block the shots" : ""}.`]
          : isUnblocked ? ["You can't block the shots."] : []),
      ].join(" ") + (isUnblocked ? "" : blockOf(shots, "the shots")),
    ); // prettier-ignore
  }
  const strikes = attacks.filter(({ kind, damage }) => kind === "Melee" && damage !== null);
  if (strikes.length > 0) {
    const row = most(strikes.map(({ hits }) => hits?.to ?? 1));
    const stopped = [...(strikes.every(({ block }) => block === "everybody") ? ["block"] : []), ...(strikes.every(({ canParry }) => canParry) ? ["parry"] : [])]; // prettier-ignore
    const can = stopped.length > 0 ? `you can ${and(stopped, "or")}` : "";
    if (row > 1)
      lines.push(`In melee, it strikes up to ${row === 2 ? "twice" : `${row} times`} in a row.${can ? ` ${capitalized(can)} its strikes.` : ""}`); // prettier-ignore
    else if (can) lines.push(`${capitalized(can)} its melee attacks.`);
  }
  const effects = new Set(
    attacks.flatMap(
      ({ applies }) =>
      applies.filter(({ effect, helps }) => helps === false && !/^(?:Stunned|Pull)$/.test(effect)).map(({ effect }) => effect), // prettier-ignore
    ),
  );
  const plain = [...effects].filter((effect) => EFFECTS[effect] === undefined);
  // "sets you on fire" of one attack, and "set you on fire" of all.
  if (plain.length > 0) lines.push(`Its attacks ${and(plain.map((effect) => doneTo(effect).replace(/^(\w+)s\b/, "$1")))}.`); // prettier-ignore
  lines.push(...[...effects].flatMap((effect) => EFFECTS[effect] ?? []));
  if (attacks.some(({ applies }) => applies.some(({ helps }) => helps)))
    lines.push("It makes the creatures around it stronger.");
  const unstoppable = attacks.filter(
    ({ block, damage, kind }) =>
      block === "nobody" && damage !== null && kind !== "Waking" && kind !== "Ranged",
  );
  if (unstoppable.length > 0) {
    const kinds = [...new Set(unstoppable.map(({ kind }) => STOPPED[kind]))];
    lines.push(`You can't block ${and(kinds, "or")}.`);
  }
  return lines.slice(0, 8);
}
/** The attack with the most shots, such as `13 shots in all directions at once`. Null when each has only one. */
function volleyOf(rows: readonly AttackRow[]) {
  const all = rows.flatMap(({ shots }) => shots);
  const [best] = all.toSorted((a, b) => b.volley * b.volleys - a.volley * a.volleys);
  if (!best || best.volley * best.volleys === 1) return null;
  const { volley, volleys, isAround, eachHurts } = best;
  const times = volleys === 2 ? "twice" : `${volleys} times`;
  const once = `${volley} shots ${isAround ? "in all directions " : ""}at once`;
  const text =
    volley === 1
      ? `${volleys} shots in a row`
      : volleys === 1
        ? once
        : `${once}, ${times} in a row`;
  const told = volley > 1 && volleys === 2 ? `${once}, and then does it again` : text;
  return { text, told, eachHurts, isSometimes: all.length > 1 };
}
/** A sentence about who can block some attacks. Empty when they differ, or when nobody can and another line says so. */
function blockOf(attacks: readonly AttackRow[], what: string): string {
  if (attacks.every(({ block }) => block === "everybody")) return ` You can block ${what}.`;
  return "";
}
const STOPPED: Record<AttackRow["kind"], string> = {
  Melee: "its strikes",
  Ranged: "its shots",
  Charge: "its charge",
  Leap: "its leap",
  Teleport: "the blow when it teleports to you",
  Area: "its area attack",
  Waking: "the blow when it wakes",
};

interface Attack {
  name: string;
  damage: string | null;
  notes: string;
}
/** Its attacks over all levels. Those that a player meets in the same way are one row. */
function attacksOf(creature: CreatureDocument): Attack[] {
  const all = formsOf(creature).flatMap(({ attacks }) => attacks);
  const keyOf = ({ kind, damage, damageType, applies }: AttackRow) =>
    [kind, damage === null, damageType, ...applies.map(({ effect }) => effect)].join("|");
  return [...Map.groupBy(all, keyOf).values()]
    .toSorted((a, b) => most(b.map(hitOf)) - most(a.map(hitOf)))
    .map((same) => {
      const [first] = same as [AttackRow, ...AttackRow[]];
      const damages = same.flatMap(({ damage }) => damage ?? []);
      const heads = same.flatMap(({ headDamage }) => headDamage ?? []);
      const hits = most([1, ...same.map((row) => row.hits?.to ?? 1)]);
      const reach = most([0, ...same.map((row) => rangeOf(row, creature.rest) ?? 0)]);
      const stops = [
        ...(same.every(({ block }) => block === "everybody") ? ["block"] : []),
        ...(same.every(({ canParry }) => canParry) ? ["parry"] : []),
      ];
      const does = first.applies.map(({ effect, seconds }) => {
        const all = same.flatMap(({ applies }) => applies.filter((each) => each.effect === effect).map((each) => each.seconds ?? 0)); // prettier-ignore
        return `${doneTo(effect)}${seconds ? ` for ${range(all)} s` : ""}`;
      });
      const notes = [
        ...(heads.length > 0 ? [`${range(heads)} if it hits your head`] : []),
        ...(volleyOf(same) ? [capitalized(volleyOf(same)!.text)] : []),
        ...(hits > 1 ? [`Up to ${hits} hits in a row`] : []),
        ...(reach > 0 ? [first.kind === "Waking" || first.kind === "Area" ? `Hits everyone within ${whole(reach)} m` : `Range ${whole(reach)} m`] : []),
        ...(does.length > 0 ? [capitalized(and(does))] : []),
        ...(damages.length === 0
          ? ["No damage"]
          : first.kind === "Waking"
          ? []
          : stops.length > 0
            ? [`You can ${and(stops, "or")} it`]
            : ["Can't be blocked"]),
      ]; // prettier-ignore
      return {
        name: NAMES[first.kind],
        damage: damages.length > 0 ? `${range(damages)}${first.damageType ? ` ${first.damageType}` : ""}` : null, // prettier-ignore
        notes: `${notes.join(". ")}.`,
      };
    });
}
/** What an effect of the game does to a player, where its name isn't something that one gets. */
const DOES: Partial<Record<string, string>> = {
  Blind: "blinds you",
  "Collapse Levitation": "ends your Levitation",
  Fire: "sets you on fire",
  "Mana Drain": "drains your Mana",
  Pull: "pulls you",
  Shock: "shocks you",
  Stunned: "stuns you",
  Wet: "makes you wet",
};
const doneTo = (effect: string) => DOES[effect] ?? `gives you ${effect}`;
const NAMES: Record<AttackRow["kind"], string> = {
  Melee: "Strike",
  Ranged: "Shot",
  Charge: "Charge",
  Leap: "Leap",
  Teleport: "Teleport",
  Area: "Area attack",
  Waking: "Waking up",
};

interface Drop {
  name: string;
  href: string;
  look?: Look;
  value: number;
  amount: string | null;
  /** Such as `Always`, `12%`, `At most 12%` or `2 of 3` when only some of those in a place carry it. */
  chance: string;
}
/** The most likely first. `count` is how many of them there are, when the rows are about those in one place. */
function listed(drops: readonly DropRow[], count: number | null): Drop[] {
  return [...Map.groupBy(drops, ({ item }) => item.name).values()]
    .map((same) => {
      const [best] = same.toSorted((a, b) => shareOf(b) - shareOf(a)) as [DropRow];
      const { item, value, amount, chance, isSure, carriers } = best;
      const look = lookOf(item.address);
      const amounts = [...new Set(same.flatMap((row) => [row.amount.from, row.amount.to]))];
      return {
        name: item.name,
        href: itemUrl(item)!,
        ...(look ? { look } : {}),
        value,
        amount: most(amounts) > 1 ? range([amount.from, amount.to, ...amounts]) : null,
        chance:
          chance.kind === "chance"
            ? isSure || carriers === count
              ? capitalized(eachOdds(chance.each))
              : `At most ${odds(chance.each.to)}`
            : isSure
              ? "Always"
              : count === null
                ? "Not always"
                : carriers === count
                  ? "Always"
                  : `${carriers} of the ${count} there`,
        share: shareOf(best) * (isSure || count === null ? 1 : carriers / count),
      };
    })
    .toSorted((a, b) => b.share - a.share || b.value - a.value)
    .map(({ share: _, ...drop }) => drop);
}
/** What those in one place drop, or what all of them do when no place says anything else. */
export function dropsAt({ drops, dropsAt: all }: CreatureDocument, place: PlaceLink): Drop[] {
  const own = all.find((each) => each.place.name === place.name && each.place.address === place.address); // prettier-ignore
  return own ? listed(own.drops, own.count) : listed(drops, null);
}
/** The same drops of several places once, with the places. */
interface DropGroup {
  places: Piece[];
  /** The name of each of them, as it stands within a sentence. */
  names: string[];
  /** Whether only a single one lives there. */
  drops: Drop[];
}

/** The large map with the marks of someone or something. Who is only in interiors has none in the world. */
export function worldMapOf(
  kind: "people" | "creatures",
  name: string,
  homes: readonly Pick<Habitat, "place" | "spots" | "conditions">[],
): string {
  const find = `find=${kind}/${slug(name)}`;
  const outside = homes.map((home) => ({ ...home, spots: home.spots.filter(({ map }) => map === "world") })).filter(({ spots }) => spots.length > 0); // prettier-ignore
  const near = outside.find(isSure) ?? outside[0];
  if (near) {
    // Creatures live all over the world, so the map shows them all. The others are to be seen from close by.
    const { x, z } = near.spots[0]!;
    return `/map?${find}${kind === "creatures" ? "" : `&at=${Math.round(x)},${Math.round(z)},0.5`}`;
  }
  const home = homes.find(isSure) ?? homes[0];
  if (!home) return "/map";
  const { address } = home.place;
  return interiorMaps.has(address)
    ? `/map?inside=${address}&${find}`
    : `/map?mark=interiors/${address}`;
}

/** Where it lives, the places with the most of them first. For a creature, those with the weakest come before. */
export function homesOf(
  habitats: readonly Habitat[],
  kind: string,
  page: CastLink | null,
  /** What the page of a creature says of those in one place, and how far around them they notice someone. */
  about?: { of: (home: Habitat) => Pick<Row, "view" | "lines">; notices: number | null },
): Row[] {
  const shown = (conditions: Habitat["conditions"]) =>
    conditions.filter((each) => /^(?:later|appears|quest|needs)$/.test(each.kind));
  // What sets two rows apart may be nothing that this list tells, such as after how many days they come back.
  const same = Map.groupBy(habitats, ({ place, level, forms, chance, conditions }) =>
    JSON.stringify([
      place,
      level,
      forms,
      chance,
      shown(conditions).map((each) => [told(each), secretIn(each)]),
      wayOf(conditions),
      doubtOf(conditions),
    ]),
  );
  const sum = (counts: readonly number[]) => counts.reduce((total, count) => total + count, 0);
  return [...same.values()]
    .map((own) => ({
      ...own[0]!,
      spots: own.flatMap(({ spots }) => spots),
      count: sum(own.map(({ count }) => count)),
      most: sum(own.map(({ most: top }) => top)),
    }))
    .toSorted(
      (a, b) =>
        Number(isSure(b)) - Number(isSure(a)) ||
        (kind === "creatures" ? a.level.from - b.level.from : 0) ||
        b.most - a.most,
    ) // prettier-ignore
    .map((home, at) => {
      const { place, spots, count, most: top, level, chance, conditions } = home;
      const { lines: said, ...view } = about?.of(home) ?? { lines: [] };
      const own = spotsAt(
        spots.map((spot) => ({ ...spot, ...whoOf(page) })),
        place.address,
      );
      // In an interior without a map, the marks stand at the ways into it.
      const isHere = spots[0]?.map === "world" || own.some(({ inside }) => inside);
      const doubt = doubtOf(conditions);
      const way = wayOf(conditions);
      const levels = span(level.from, level.to);
      const there = thereOf([{ chance, conditions }]);
      return {
        id: `home-${at}`,
        kind,
        name: placeTitle(place),
        href: placePath(place),
        ...(top > 1 ? { many: span(count, top) } : {}),
        lines: [
          ...(kind === "creatures" && said.length === 0 ? [[{ text: `Level ${levels}` }]] : []),
          ...said,
          ...(there ? [[{ text: there }]] : []),
          ...shown(conditions).map((each) => conditionText(each)),
          ...awayLine([{ conditions }]),
        ],
        ...(way ? { way } : {}),
        ...(doubt ? { unconfirmed: doubt } : {}),
        spots: own,
        ...view,
        ...(about?.notices && isHere
          ? { reaches: own.map(({ x, z }) => ({ x, z, radius: about.notices, corners: [] })) }
          : {}),
      };
    });
}

export interface Saying {
  text: string;
  from: string;
  href: string;
}
/** What books and items of the game say about someone, in the game's own words. */
export function sayingsOf(name: string): Saying[] {
  // A name inside a longer one, such as "Golden" before it or "Watch" after it, is about something else.
  const before =
    "(?<!\\p{L})(?<!\\b(?!(?:The|A|An|Some|Many|Most|All|These|If|When) )\\p{Lu}\\p{L}+ )";
  const word = new RegExp(`${before}${name.replaceAll(/[.*+?^${}()|[\]\\]/g, "\\$&")}s?(?!\\p{L}|(?:'s)? \\p{Lu})`, "u"); // prettier-ignore
  const found: Saying[] = [];
  for (const { address, name: title, versions } of items.values()) {
    const [first] = versions;
    const { description, book } = first!.facts;
    const texts = [description ?? "", ...(book?.pages ?? [])];
    const sentence = texts
      .flatMap((text) => text.split(/(?<=[.!?])\s+(?=[\p{Lu}"'])|\n+/u))
      // The first page of a book begins with its title.
      .map((text) => (text.startsWith(title) ? text.slice(title.length) : text).trim())
      // A line of a list or the title says nothing about anyone.
      .find((text) => word.test(text) && text.split(/\s+/).length >= 6 && /[.!?]["']?$/.test(text));
    if (!sentence || sentence.length > 320) continue;
    found.push({
      text: sentence,
      from: title,
      href: `/items/${address}`,
    });
  }
  return found.toSorted((a, b) => b.text.length - a.text.length).slice(0, 3);
}

/** Everything of these rows that the world map shows, with the edges of its ground. */
export const pointsOf = (rows: readonly Row[]) =>
  rows.flatMap(({ spots, reaches = [], round = [] }) =>
    spots.some(({ inside }) => inside)
      ? []
      : [
          ...[...spots, ...round].map(({ x, z }) => ({ x, y: z })),
          ...reaches.flatMap((reach) => ringOf(reach).map(([x, y]) => ({ x, y }))),
        ],
  );

/** Everything that differs between those in two places. */
interface View {
  /** What stands on each side of its figure. */
  glance: [left: Glance[], right: Glance[]];
  advice: Piece[][];
  armor: string | null;
  attacks: Attack[];
}
/** The creature as it is in one place: with the forms that it has there. */
const formIn = (creature: CreatureDocument, home: Habitat): CreatureDocument => ({
  ...creature,
  places: [home],
  forms: creature.forms.filter(({ label }) => home.forms.includes(label)),
  armor: (creature.armorAt.find(({ forms }) => JSON.stringify(forms) === JSON.stringify(home.forms)) ?? creature).armor, // prettier-ignore
});
/** What the game calls those of these forms, such as `Burning Wolf`. Null when that is the name of the page or not one name. */
function calledIn({ name, forms }: CreatureDocument): string | null {
  const [first, ...others] = new Set(forms.map((form) => form.name));
  return first === undefined || others.length > 0 || first === name ? null : first;
}
const viewOf = (creature: CreatureDocument): View => ({
  glance: glanceSides(creature),
  advice: adviceOf(creature).map((line) => linked(line, onYou)),
  armor: creature.armor,
  attacks: attacksOf(creature),
});

/** Its own picture of where it lives, or else that of a place. */
export function homeScene({ address, places }: CreatureDocument): Photo | undefined {
  // Best a place where a player meets it for certain. "South of Westford" isn't Westford, whose picture shows its houses.
  const isIn = ({ place }: Habitat) => place.name === placeDocuments.get(place.address)?.name;
  const home = () => [...places.filter(isSure), ...places].filter(isIn).map(({ place }) => photosOf("place", place.address).scene).find(Boolean); // prettier-ignore
  return photosOf("creature", address).scene ?? home();
}

/** `Level 3, 180 health` */
const numbersOf = (creature: CreatureDocument) =>
  `Level ${levelText(creature)}, ${healthText(creature)} health`;

export function creatureAt(address: string) {
  const creature = creatures.get(address);
  if (!creature) throw new Error(`there is no creature "${address}"`);
  const { does, sees } = creature.rest;
  const views: View[] = [];
  const keyOf = ({ place, forms }: Habitat) => JSON.stringify([place, forms]);
  const told = new Map(
    creature.places.map((home) => {
      const own = formIn(creature, home);
      const called = calledIn(own);
      const view = viewOf(own);
      const known = views.findIndex((each) => JSON.stringify(each) === JSON.stringify(view));
      const line = numbersOf(own);
      return [keyOf(home), { called, view: known >= 0 ? known : views.push(view) - 1, line }] as const; // prettier-ignore
    }),
  );
  const isAlike = views.length === 1;
  const homes = homesOf(creature.places, "creatures", null, {
    // One that is the same everywhere has its numbers at the top.
    of: (home) => {
      const { called, view, line } = told.get(keyOf(home))!;
      return { view, lines: [...(called ? [[{ text: called }]] : []), ...(isAlike ? [] : [[{ text: line }]])] }; // prettier-ignore
    },
    // Only one that stands looks around.
    notices: does === "stands" ? sees : null,
  });
  const sure = creature.places.filter(isSure);
  const groups = Map.groupBy(sure.length > 0 ? sure : creature.places, ({ place }) => JSON.stringify(dropsAt(creature, place))); // prettier-ignore
  const drops = [...groups].map(([own, here]): DropGroup => ({
    places: linksTo(here),
    names: [...new Set(here.map(({ place }) => spotName(placeTitle(place))))],
    drops: JSON.parse(own) as Drop[],
  }));
  const { cutout: figure, ...others } = photosOf("creature", address);
  const scene = figure && homeScene(creature);
  return {
    address,
    name: creature.name,
    opening: openingOf(creature),
    /** All of them in one line, for search results. */
    numbers: numbersOf(creature),
    unconfirmed: creature.unconfirmed,
    /** The whole creature in front of nothing. */
    figure,
    /** Where it lives, best with itself in the place. The figure hides its small copy there. */
    scene: scene && veiled(scene),
    /** The page shows these only without a figure, and the build makes only what a page shows. */
    photos: figure ? {} : others,
    views,
    /** What a fight does to a quest, which matters more than how strong the creature is. */
    warnings: fightsAt(`/creatures/${address}`),
    drops,
    quests: questPartsAt(`/creatures/${address}`, new Set()),
    homes,
    circles:
      does === "stands" && sees !== null ? "The circle shows how far it can see." : undefined,
    still: stillOf(worldMap, pointsOf(homes)),
    insides: insidesOf(homes),
    worldMap: worldMapOf("creatures", creature.name, creature.places),
    sayings: sayingsOf(creature.name),
  };
}
/** Such as `in Westford and north of Eastford`, with a link for each. */
function linksTo(homes: readonly Habitat[]): Piece[] {
  const unique = [...new Map(homes.map(({ place }) => [placeTitle(place), { ...place, name: placeTitle(place) }])).values()]; // prettier-ignore
  const named = placesInText(unique);
  return named.flatMap(({ before, name, place }, at) => [
    {
      text: `${beforePlace(
        named.map((one) => one.name),
        at,
      )}${before}`,
    },
    { text: name, href: placePath(place) },
  ]);
}
