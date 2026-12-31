import { readFileSync } from "node:fs";
import { join } from "node:path";
import type {
  Version,
  BasicsDocument,
  CharacterDocument,
  ItemDocument,
} from "../../../../pipeline/src/publish/document.ts";
import {
  FULL,
  lockChance,
  mixedAt,
  shareOf,
  textAt,
} from "../../../../pipeline/src/rules/scaling.ts";
import type { Numbers } from "../guide/mechanics.ts";
import { reached } from "./character/steps.ts";
import { creation, documentsFolder, itemAt, people, obtainable } from "./documents.server.ts";
import { damageOf } from "./shots.ts";
import { surelyIn } from "./sources.ts";

/** What the page needs has to be in the documents. A sentence with a gap would be worse than a build that stops. */
export function sure<T>(value: T | null | undefined, what: string): T {
  if (value === null || value === undefined) throw new Error(`the documents don't say ${what}`);
  return value;
}
const only = (values: Iterable<string>, what: string) => {
  const [value, ...others] = new Set(values);
  if (others.length > 0) throw new Error(`the documents say several things about ${what}`);
  return sure(value, what);
};
const { curves, stats, locks, movement } = JSON.parse(
  readFileSync(join(documentsFolder, "character.json"), "utf8"),
) as CharacterDocument;
const startOf = (isAttribute: boolean) =>
  sure(stats.find((stat) => stat.isAttribute === isAttribute)?.start, "how a new character starts");
const effectsOf = (address: string) => itemAt(address).versions[0]!.facts.effects;
/** What an item does for a new character who has learned this much of its skill. */
const doneBy = (address: string, skill = startOf(false)) =>
  effectsOf(address).map((effect) =>
    textAt(effect, (scale) =>
      shareOf(sure(curves[scale.curve], `the rule for ${scale.curve}`), scale, {
        attribute: startOf(true),
        skill,
      }),
    ),
  );
/** The damage of a weapon in the hands of a new character. */
export function damageAtStart({ facts }: Version): string | null {
  const damage = damageOf(facts);
  const { scale, addsToBow } = facts;
  const start = { attribute: startOf(true), skill: startOf(false) };
  return damage === null
    ? null
    : reached(damage, scale, (by) => shareOf(sure(curves[by.curve], `the rule for ${by.curve}`), by, start), addsToBow); // prettier-ignore
}
/** The first match of a pattern in what an item does, without the whole of it. */
function read(address: string, pattern: RegExp, texts = doneBy(address)): string[] {
  const found = texts.flatMap((text) => pattern.exec(text)?.slice(1) ?? []);
  return sure(found.length > 0 ? found : null, `what ${address} does`);
}
const pricesOf = (all: Iterable<ItemDocument>, from: (seller: string) => boolean) =>
  [...all].flatMap(({ versions }) =>
    versions.flatMap(({ sources }) =>
      sources.flatMap(({ from: seller, price }) =>
        price !== null && from(seller ?? "") ? [`${price}`] : [],
      ),
    ),
  );
const personAt = (address: string) => sure(people.get(address), `who ${address} is`);
const priceOf = (address: string, kind: string) =>
  `${sure(personAt(address).services.find((service) => service.kind === kind)?.price, `what ${address} asks`)}`;

/** The one price that a merchant asks for an item, whatever its version. */
function priceAt(address: string, merchant: string): string {
  const prices = new Set(itemAt(address).versions.flatMap(({ sources }) => sources.flatMap(({ from, price }) => (from === merchant ? (price ?? []) : [])))); // prettier-ignore
  const [price] = prices;
  if (price === undefined || prices.size !== 1)
    throw new Error(`the documents don't say what ${merchant} asks for ${address}`);
  return price.toLocaleString("en-US");
}

/** How a Very Easy lock looks to someone with the lowest skill. */
function chanceAtStart() {
  const level = sure(
    locks.levels.find(({ name }) => name === "Very Easy"),
    "a lock that is very easy",
  );
  const { shown, real } = lockChance(locks, level, level.from.skill, 0);
  return { shown: Math.round(shown * 100), real: Math.round(real * 100) };
}
export function rulesNumbers(): Numbers {
  const basics = JSON.parse(
    readFileSync(join(documentsFolder, "basics.json"), "utf8"),
  ) as BasicsDocument;
  const potion = "potion-of-restore-health";
  const healing = /^Restores (\d+) Health over (\d+)/;
  // With enough Alchemy it does what the tooltip says.
  const tooltip = effectsOf(potion).map((effect) => textAt(effect, () => ({ times: 1, plus: 0 })));
  const [full, quick] = read(potion, healing, tooltip) as [string, string];
  const [start] = read(potion, healing) as [string];
  if (start === full)
    throw new Error("the page says that a potion grows with Alchemy, and it doesn't");
  const [meat, seconds] = read("meat", healing) as [string, string];
  const [anduli, same] = read("anduli", healing) as [string, string];
  const wear = obtainable.items.flatMap(({ versions }) =>
    versions.flatMap(({ facts }) =>
      facts.details.flatMap(({ label, value }) =>
        label === "Durability" ? (/^([\d,]+) /.exec(value)?.[1] ?? []) : [],
      ),
    ),
  );
  const slate = "slate-of-summon-javak";
  const asked = sure(itemAt(slate).versions[0]!.facts.skill?.minimum, "what the slate asks for");
  const [level, ...others] = creation.levelPoints;
  if (!level || level.isAttribute || others.length > 0)
    throw new Error("the page says that a level brings points for skills only, and it doesn't");
  if (basics.moving.jumpStamina !== 0)
    throw new Error("the page says that a jump costs no Stamina, and it does");
  const replies = [
    ...creation.traits.flatMap(({ rewards }) => rewards),
    ...creation.openings.flatMap(({ rewards }) => rewards),
  ].flatMap(({ experience }) => experience ?? []);
  if (replies.length === 0) throw new Error("the documents don't say what XP a reply gives");
  const running = sure(
    movement.find(({ name }) => name === "Running"),
    "how fast a character runs",
  );
  const run = (agility: number) => mixedAt(running, startOf(false), agility);
  return {
    ...basics,
    agility: {
      points: FULL.attribute,
      faster: Math.round((run(FULL.attribute) / run(1) - 1) * 100),
    },
    replies: { least: Math.min(...replies), most: Math.max(...replies) },
    potion: {
      seconds: quick,
      found: `${surelyIn(itemAt(potion).versions[0]!.sources, "katsowa-coastal-cavern")}`,
      price: only(
        pricesOf([itemAt(potion)], () => true),
        "the price of the potion",
      ),
    },
    torches: `${itemAt("torch").versions[0]!.sources.reduce((sum, { count }) => sum + count, 0)}`,
    lock: chanceAtStart(),
    muffled: read("thieves-backpack", /Muffles footsteps by (\d+)%/)[0]!,
    food: { meat, anduli, seconds: only([seconds, same], "how long food takes") },
    heal: priceOf("zoa", "heal"),
    merchants: [...people.values()]
      .flatMap(({ name, buys }) => (buys === null ? [] : [{ name, money: `${buys.money}` }]))
      .toSorted((a, b) => Number(b.money) - Number(a.money)),
    // The sentence is about someone with the skill that the slate asks for.
    javak: {
      seconds: read(slate, /for (\d+) seconds/, doneBy(slate, asked))[0]!,
      start: read(slate, /for (\d+) seconds/)[0]!,
      skill: `${asked}`,
    },
    lockpick: priceAt("lockpick", "Gekki"),
    firstPicks: `${surelyIn(itemAt("lockpick").versions[0]!.sources, "katsowa-coastal-cavern")}`,
    perLevel: { points: level.points, ...sure(level.most, "how many points a skill can take") },
    uses: only(wear, "how long items last"),
  };
}
