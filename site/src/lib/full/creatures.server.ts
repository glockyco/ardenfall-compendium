import type {
  CastLink,
  AttackRow,
  CastItem,
  CreatureDocument,
  Form,
  Habitat,
} from "../../../../pipeline/src/publish/document.ts";
import { grouped } from "../../../../pipeline/src/publish/numbers.ts";
import { awayLine, doubtOf, lookOf, isSure, openingOf, reasonOf, whoOf } from "./cast.server.ts";
import { creatures, interiorMaps, items, placeDocuments } from "./documents.server.ts";
import { insidesOf, spotsAt } from "./insides.server.ts";
import { slug } from "./marks.ts";
import { dropPlaces, dropShare } from "./drops.server.ts";
import type { Piece } from "./links.ts";
import type { Look } from "./photos.ts";
import { photosOf, veiled } from "./photos.server.ts";
import { questPartsAt } from "./questlinks.server.ts";
import type { Row } from "./rows.ts";
import { odds, thereOf, told } from "./sources.ts";
import { and } from "./words.ts";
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
const formsOf = ({ forms }: CreatureDocument): readonly Form[] => {
  const sturdy = forms.filter(({ health }) => health >= FRAIL);
  return sturdy.length > 0 ? sturdy : forms;
};
const reachOf = ({ damage, headDamage }: AttackRow) => most([damage ?? 0, headDamage ?? 0]);
export const hardestHit = (creature: CreatureDocument) =>
  most([0, ...formsOf(creature).flatMap(({ attacks }) => attacks.map(reachOf))]);
export const levelsOf = ({ places, forms }: CreatureDocument) => {
  const levels = [...places.flatMap(({ level }) => [level.from, level.to]), ...forms.map(({ level }) => level)]; // prettier-ignore
  return { from: least(levels), to: most(levels) };
};
export const levelText = (creature: CreatureDocument) => {
  const { from, to } = levelsOf(creature);
  return from === to ? `${from}` : `${from} to ${to}`;
};
export const healthText = (creature: CreatureDocument) =>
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

export interface Glance {
  label: string;
  value: string;
  note?: string;
  /** The answer is that there is nothing, which is said quietly. */
  isNone?: boolean;
}

const HOWS: Record<AttackRow["kind"], string> = {
  Melee: "in melee",
  Ranged: "with a shot",
  Charge: "with a charge",
  Leap: "with a leap",
  Teleport: "when it teleports to you",
  Area: "with its area attack",
  Waking: "when it wakes",
};

/** The same answers in the same order for every creature. A weakness or resistance that it lacks is left out. */
function glanceOf(creature: CreatureDocument): Glance[] {
  const forms = formsOf(creature);
  const attacks = forms.flatMap((form) => form.attacks);
  const hardest = attacks.toSorted((a, b) => reachOf(b) - reachOf(a))[0];
  const hit = hardest ? reachOf(hardest) : 0;
  const all = resistancesOf(creature);
  const weak = all.filter(({ share }) => share < 0);
  const strong = all.filter(({ share }) => share > 0).toSorted((a, b) => b.share - a.share);
  const immune = strong.filter(({ share }) => share >= 1);
  const partly = strong.filter(({ share }) => share < 1);
  const far = attacks.filter(({ kind, damage }) => kind === "Ranged" && damage !== null);
  const reach = most([0, ...far.map(({ range: metres }) => metres ?? 0)]);
  const against = (rows: typeof all) =>
    rows.map(({ against: what, share }) => `${what} ${percent(share)}`).join(", ");
  return [
    { label: "Level", value: levelText(creature) },
    { label: "Health", value: healthText(creature) },
    hit > 0 && hardest
      ? {
          label: "Hardest hit",
          value: whole(hit),
          note: hardest.headDamage === null ? HOWS[hardest.kind] : "with a headshot",
        }
      : attacks.length > 0
        ? { label: "Hardest hit", value: "None", isNone: true }
        : [],
    reach > 0
      ? { label: "Range", value: `${whole(reach)} m` }
      : attacks.length === 0
        ? []
        : { label: "Range", value: "Melee only", isNone: true },
    ...(weak.length > 0
      ? [
          {
            label: weak.length > 1 ? "Weaknesses" : "Weakness",
            value: against(weak).replaceAll(/ (\d)/g, " +$1"),
          },
        ]
      : []),
    ...(immune.length > 0
      ? [{ label: "Immune to", value: and(immune.map(({ against: what }) => what)) }]
      : []),
    ...(partly.length > 0
      ? [{ label: partly.length > 1 ? "Resistances" : "Resistance", value: against(partly) }]
      : []),
    { label: "XP", value: range(forms.map(({ experience }) => experience)) },
  ].flat();
}
/** What sets the fight against it apart from others, the most dangerous first. */
function adviceOf(creature: CreatureDocument): string[] {
  const forms = formsOf(creature);
  const attacks = forms.flatMap((form) => form.attacks);
  const lines: string[] = attacks.length === 0 ? ["It doesn't attack you."] : [];
  const waking = attacks.filter(({ kind }) => kind === "Waking");
  if (waking.length > 0) {
    const [{ range: metres }] = waking as [AttackRow];
    const isAll = forms.every((form) => form.attacks.some(({ kind }) => kind === "Waking"));
    lines.push(
      `${isAll ? "It sleeps until something disturbs it. When it wakes" : "Some of them sleep until something disturbs them. When one wakes"}, everyone within ${metres} m takes damage.`,
    );
  }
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
    lines.push(
      `It shoots at you from afar${how ? `, ${how.isSometimes ? "sometimes " : ""}${how.text}` : ""}.${how && !how.eachHurts ? " Only one of them hurts you." : ""}${blockOf(shots, "the shots")}`, // prettier-ignore
    );
  }
  const strikes = attacks.filter(({ kind, damage }) => kind === "Melee" && damage !== null);
  if (strikes.length > 0) {
    const row = most(strikes.map(({ hits }) => hits?.to ?? 1));
    const stops = [...(strikes.every(({ block }) => block === "everybody") ? ["block"] : []), ...(strikes.every(({ canParry }) => canParry) ? ["parry"] : [])]; // prettier-ignore
    lines.push(
      `It strikes in melee${row > 1 ? `, up to ${row} times in a row` : ""}.${stops.length > 0 ? ` You can ${and(stops, "or")} that.` : ""}`, // prettier-ignore
    );
  }
  const effects = new Map<string, AttackRow>();
  for (const attack of attacks)
    for (const { effect, helps } of attack.applies)
      if (helps === false && !/^(?:Stunned|Pull)$/.test(effect) && !effects.has(effect))
        effects.set(effect, attack);
  if (effects.size > 0) lines.push(`Its hits apply ${and([...effects.keys()])} to you.`);
  if (attacks.some(({ applies }) => applies.some(({ helps }) => helps)))
    lines.push("It makes the creatures around it stronger.");
  const unstoppable = attacks.filter(
    ({ block, damage, kind }) => block === "nobody" && damage !== null && kind !== "Waking",
  );
  if (unstoppable.length > 0) {
    const kinds = [...new Set(unstoppable.map(({ kind }) => STOPPED[kind]))];
    lines.push(`You can't block ${and(kinds, "or")}.`);
  }
  return lines.slice(0, 6);
}
/** The attack with the most shots, such as `13 shots in all directions, twice`. Null when each has only one. */
function volleyOf(rows: readonly AttackRow[]) {
  const all = rows.flatMap(({ shots }) => shots);
  const [best] = all.toSorted((a, b) => b.volley * b.volleys - a.volley * a.volleys);
  if (!best || best.volley * best.volleys === 1) return null;
  const { volley, volleys, isAround, eachHurts } = best;
  const again = volleys === 1 ? "" : volleys === 2 ? ", twice" : `, ${volleys} times`;
  const text =
    volley === 1
      ? `${volleys} shots in a row`
      : `${volley} shots ${isAround ? "in all directions" : "side by side"}${again}`;
  return { text, eachHurts, isSometimes: all.length > 1 };
}
/** The perk that lets a melee weapon block what flies. It has this name in both games. */
const PERK = "Slicer and Dicer";
/** A sentence about who can block some attacks. Empty when they differ, or when nobody can and another line says so. */
function blockOf(attacks: readonly AttackRow[], what: string): string {
  if (attacks.every(({ block }) => block === "everybody")) return ` You can block ${what}.`;
  if (attacks.every(({ block }) => block === "withPerk"))
    return ` You can only block ${what} with the perk ${PERK}.`;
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

export interface Attack {
  name: string;
  damage: string | null;
  notes: string;
}
const capitalized = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
/** Its attacks over all levels. Those that a player meets in the same way are one row. */
function attacksOf(creature: CreatureDocument): Attack[] {
  const all = formsOf(creature).flatMap(({ attacks }) => attacks);
  const keyOf = ({ kind, damage, damageType, applies }: AttackRow) =>
    [kind, damage === null, damageType, ...applies.map(({ effect }) => effect)].join("|");
  return [...Map.groupBy(all, keyOf).values()]
    .toSorted((a, b) => most(b.map(reachOf)) - most(a.map(reachOf)))
    .map((same) => {
      const [first] = same as [AttackRow, ...AttackRow[]];
      const damages = same.flatMap(({ damage }) => damage ?? []);
      const heads = same.flatMap(({ headDamage }) => headDamage ?? []);
      const hits = most([1, ...same.map((row) => row.hits?.to ?? 1)]);
      const reach = most([0, ...same.map((row) => row.range ?? 0)]);
      const stops = [
        ...(same.every(({ block }) => block === "everybody") ? ["block"] : []),
        ...(same.every(({ canParry }) => canParry) ? ["parry"] : []),
      ];
      const notes = [
        ...(heads.length > 0 ? [`${range(heads)} with a headshot`] : []),
        ...(volleyOf(same) ? [volleyOf(same)!.text] : []),
        ...(hits > 1 ? [`up to ${hits} hits in a row`] : []),
        ...(reach > 0 ? [`${first.kind === "Waking" || first.kind === "Area" ? "within" : "up to"} ${whole(reach)} m`] : []),
        ...first.applies.map(({ effect, seconds }) => `${effect}${seconds ? ` for ${range(same.flatMap(({ applies }) => applies.filter((each) => each.effect === effect).map((each) => each.seconds ?? 0)))} s` : ""}`),
        ...(damages.length === 0 || first.kind === "Waking"
          ? []
          : stops.length > 0
            ? [`you can ${and(stops, "or")} it`]
            : [same.every(({ block }) => block === "withPerk") ? `you can only block it with the perk ${PERK}` : "you can't block it"]),
      ]; // prettier-ignore
      return {
        name: NAMES[first.kind],
        damage: damages.length > 0 ? `${range(damages)}${first.damageType ? ` ${first.damageType}` : ""}` : null, // prettier-ignore
        notes: capitalized(notes.join(", ")),
      };
    });
}
const NAMES: Record<AttackRow["kind"], string> = {
  Melee: "Strike",
  Ranged: "Shot",
  Charge: "Charge",
  Leap: "Leap",
  Teleport: "Teleport",
  Area: "Area attack",
  Waking: "Waking up",
};

export interface Drop {
  name: string;
  href: string;
  look?: Look;
  type: string;
  value: number;
  amount: string | null;
  chance: string;
  /** The few places where it drops, when not all of them do. */
  where: Piece[] | null;
}
const shareOf = ({ chance }: CastItem) => (chance.kind === "certain" ? 1 : chance.any);
/** The most likely first. The same item from two kinds of forms is one row with the better chance. */
export function dropsOf({ address, drops }: CreatureDocument): Drop[] {
  return [...Map.groupBy(drops, ({ item }) => item.name).values()].map((same) => {
    const [best] = same.toSorted((a, b) => shareOf(b) - shareOf(a)) as [(typeof same)[number]];
    const { item, type, value, amount, chance } = best;
    const look = lookOf(item.address);
    const counts = same.flatMap((row) => [row.amount.from, row.amount.to]);
    const amounts = [...new Set([amount.from, amount.to, ...counts])];
    return {
      name: item.name,
      href: `/items/${item.address}`,
      ...(look ? { look } : {}),
      type,
      value,
      amount: most(amounts) > 1 ? range(amounts) : null,
      chance: chance.kind === "chance" ? odds(chance.any) : dropShare(address, item.name),
      where: chance.kind === "chance" ? null : dropPlaces(address, item.name),
    };
  });
}

/** The large map with the marks of someone or something. Who is only in interiors has none in the world. */
export function worldMapOf(
  kind: "people" | "creatures" | "quests",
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
  page: CastLink | null = null,
): Row[] {
  const shown = (conditions: Habitat["conditions"]) =>
    conditions.filter((each) => /^(?:later|appears|quest|needs)$/.test(each.kind));
  // What sets two rows apart may be nothing that this list tells, such as after how many days they come back.
  const same = Map.groupBy(habitats, ({ place, level, chance, conditions }) =>
    JSON.stringify([
      place,
      level,
      chance,
      shown(conditions).map(told),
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
    .map(({ place, spots, count, most: top, level, chance, conditions }, at) => {
      const doubt = reasonOf(conditions);
      const way = wayOf(conditions);
      const levels = level.from === level.to ? `${level.from}` : `${level.from} to ${level.to}`;
      const there = thereOf([{ chance, conditions }]);
      return {
        id: `home-${at}`,
        kind,
        name: place.name,
        href: placePath(place),
        ...(top > 1 ? { many: count === top ? `${top}` : `${count} to ${top}` } : {}),
        lines: [
          ...(kind === "creatures" ? [[{ text: `Level ${levels}` }]] : []),
          ...(there ? [[{ text: there }]] : []),
          ...shown(conditions).map((each) => conditionText(each)),
          ...awayLine([{ conditions }]),
        ],
        ...(way ? { way } : {}),
        ...(doubt ? { unconfirmed: doubt } : {}),
        spots: spotsAt(
          spots.map((spot) => ({ ...spot, ...whoOf(page) })),
          place.address,
        ),
      };
    });
}

export interface Saying {
  text: string;
  from: string;
  href: string;
}
/** What books and items of the game say about someone, in the game's own words. */
export function sayingsOf(name: string, exclude: string | null = null): Saying[] {
  // A name inside a longer one, such as "Golden" before it or "Watch" after it, is about something else.
  const before =
    "(?<!\\p{L})(?<!\\b(?!(?:The|A|An|Some|Many|Most|All|These|If|When) )\\p{Lu}\\p{L}+ )";
  const word = new RegExp(`${before}${name.replaceAll(/[.*+?^${}()|[\]\\]/g, "\\$&")}s?(?!\\p{L}|(?:'s)? \\p{Lu})`, "u"); // prettier-ignore
  const found: Saying[] = [];
  for (const { address, name: title, versions } of items.values()) {
    if (address === exclude) continue;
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

export function creatureAt(address: string) {
  const creature = creatures.get(address);
  if (!creature) throw new Error(`there is no creature "${address}"`);
  const homes = homesOf(creature.places, "creatures");
  const { cutout: figure, ...others } = photosOf("creature", address);
  const { places } = creature;
  // Best a place where a player meets it for certain. "South of Westford" isn't Westford, whose picture shows its houses.
  const isIn = ({ place }: (typeof places)[number]) => place.name === placeDocuments.get(place.address)?.name; // prettier-ignore
  const home = () => [...places.filter(isSure), ...places].filter(isIn).map(({ place }) => photosOf("place", place.address).scene).find(Boolean); // prettier-ignore
  const scene = figure && (others.scene ?? home());
  return {
    address,
    name: creature.name,
    // The answers beside the picture tell its level and strength.
    opening: openingOf({ ...creature, opening: creature.opening.replace(/ It is level .*$/, "") }),
    unconfirmed: creature.unconfirmed,
    /** The whole creature in front of nothing. */
    figure,
    /** Where it lives, best with itself in the place. The figure hides its small copy there. */
    scene: scene && veiled(scene),
    /** The page shows these only without a figure, and the build makes only what a page shows. */
    photos: figure ? {} : others,
    glance: glanceOf(creature),
    advice: adviceOf(creature),
    attacks: attacksOf(creature),
    armor: creature.armor,
    drops: dropsOf(creature),
    quests: questPartsAt(`/creatures/${address}`, new Set()),
    homes,
    insides: insidesOf(homes),
    worldMap: worldMapOf("creatures", creature.name, creature.places),
    sayings: sayingsOf(creature.name),
  };
}
