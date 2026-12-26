import { readFileSync } from "node:fs";
import { join } from "node:path";
import type {
  Version,
  BasicsDocument,
  CharacterDocument,
  ItemDocument,
} from "../../../../pipeline/src/publish/document.ts";
import { shareOf, textAt } from "../../../../pipeline/src/rules/scaling.ts";
import { type Block, links, type Numbers, partsOf, type Row } from "../guide/rules.ts";
import { lookOf } from "./cast.server.ts";
import { reached } from "./character/steps.ts";
import { documentsFolder, itemAt, items, people } from "./documents.server.ts";
import { linked, type Piece } from "./links.ts";
import { photosOf } from "./photos.server.ts";
import { figureOf, type Look } from "./photos.ts";

/** What the page needs has to be in the documents. A sentence with a gap would be worse than a build that stops. */
function sure<T>(value: T | null | undefined, what: string): T {
  if (value === null || value === undefined) throw new Error(`the documents don't say ${what}`);
  return value;
}
const only = (values: Iterable<string>, what: string) => {
  const [value, ...others] = new Set(values);
  if (others.length > 0) throw new Error(`the documents say several things about ${what}`);
  return sure(value, what);
};
const { curves, stats } = JSON.parse(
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
export function damageAtStart({ facts: { damage, scale, addsToBow } }: Version): string | null {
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

/** How much Diyuul lies in containers with one of these names. */
function moneyIn(names: readonly string[]): string {
  const amounts = itemAt("diyuul").versions.flatMap(({ sources }) =>
    sources.flatMap(({ from, amount }) =>
      names.includes(from ?? "") ? [amount.from, amount.to] : [],
    ),
  );
  if (amounts.length === 0)
    throw new Error(`the documents don't say what ${names.join(", ")} hold`);
  return `${Math.min(...amounts)} to ${Math.max(...amounts)}`;
}

/** The one price that a merchant asks for an item, whatever its version. */
export function priceAt(address: string, merchant: string): string {
  const prices = new Set(itemAt(address).versions.flatMap(({ sources }) => sources.flatMap(({ from, price }) => (from === merchant ? (price ?? []) : [])))); // prettier-ignore
  const [price] = prices;
  if (price === undefined || prices.size !== 1)
    throw new Error(`the documents don't say what ${merchant} asks for ${address}`);
  return price.toLocaleString("en-US");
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
  const hits = read("stave-of-frost-shot", /^Applies ([\d.]+) Frost.*? applies ([\d.]+) Frost Damage over (\d+)/); // prettier-ignore
  const merchants = [...people.values()].flatMap(({ name, buys, places }) =>
    buys === null
      ? []
      : [{ name, buys, place: sure(places.at(-1)?.place?.name, `where ${name} is`) }],
  );
  const wear = [...items.values()].flatMap(({ versions }) =>
    versions.flatMap(({ facts }) =>
      facts.details.flatMap(({ label, note }) =>
        label === "Durability" ? (/^(\d+)/.exec(note ?? "")?.[1] ?? []) : [],
      ),
    ),
  );
  const slate = "slate-of-summon-javak";
  const asked = sure(itemAt(slate).versions[0]!.facts.skill?.minimum, "what the slate asks for");
  return {
    ...basics,
    potion: {
      full,
      seconds: quick,
      start,
      price: only(
        pricesOf([itemAt(potion)], () => true),
        "the price of the potion",
      ),
    },
    food: { meat, anduli, seconds: only([seconds, same], "how long food takes") },
    heal: priceOf("zoa", "heal"),
    bed: priceOf("chasa", "bed"),
    merchants: merchants
      .map(({ name, buys, place }) => ({
        name,
        // He sells only at the second of his places, and only after a conversation at the first.
        where:
          name === "Gekki" ? `${place}, after you talk to him on the beach where you start` : place,
        money: `${buys.money}`,
        takesStolen: buys.takesStolen,
      }))
      .toSorted((a, b) => Number(b.money) - Number(a.money)),
    sells: {
      share: only(
        merchants.map(({ buys }) => `${buys.share}`),
        "what merchants pay",
      ),
      other: only(merchants.map(({ buys }) => `${buys.otherShare}`), "what merchants pay for the rest"), // prettier-ignore
    },
    finds: { chests: moneyIn(["Chest"]), boxes: moneyIn(["Barrel", "Crate"]) },
    stave: {
      shot: hits.slice(0, 3) as [string, string, string],
      spike: hits.slice(3, 6) as [string, string, string],
    },
    // The sentence is about someone with the skill that the slate asks for.
    javak: {
      seconds: read(slate, /for (\d+) seconds/, doneBy(slate, asked))[0]!,
      start: read(slate, /for (\d+) seconds/)[0]!,
      skill: `${asked}`,
    },
    lockpick: priceAt("lockpick", "Gekki"),
    slate: only(
      pricesOf([...items.values()].filter(({ type }) => / Slate$/.test(type)), (seller) => seller === "Hiamo"), // prettier-ignore
      "the price of slates",
    ),
    uses: Number(only(wear, "how long items last")).toLocaleString("en-US"),
  };
}

export type Shown =
  | { kind: "text"; pieces: Piece[] }
  | { kind: "rows"; rows: ShownRow[] }
  | { kind: "table"; head: string[]; rows: string[][] };
export interface ShownRow {
  name: string;
  href?: string | undefined;
  look?: Look | undefined;
  value?: string | undefined;
  unit?: string | undefined;
  lines: Piece[][];
}

/** The picture of an item or a person, by the address of the page. */
function lookAt(href: string | undefined): Look | undefined {
  const [, kind, address] = /^\/(items|people)\/([\w-]+)$/.exec(href ?? "") ?? [];
  if (address === undefined) return undefined;
  return kind === "items" ? lookOf(address) : figureOf("person", photosOf("person", address).cutout); // prettier-ignore
}

/** The page about the rules, with a link at each name where a part names it first. */
export function rulesPage() {
  const parts = partsOf(rulesNumbers()).map(({ id, title, isBeside = false, blocks }) => {
    const left = new Map(Object.entries(links).filter(([, href]) => href !== `#${id}`));
    const pieces = (text: string): Piece[] => {
      const found = linked(text, [...left].map(([name, href]) => ({ name, href }))); // prettier-ignore
      for (const { text: name, href } of found) if (href) left.delete(name);
      return found;
    };
    const rowOf = ({ name, value, unit, text }: Row): ShownRow => {
      const href = links[name];
      left.delete(name);
      return { name, href, look: lookAt(href), value, unit, lines: text ? [pieces(text)] : [] };
    };
    const shown = (block: Block): Shown => {
      if (typeof block === "string") return { kind: "text", pieces: pieces(block) };
      if (!Array.isArray(block)) return { kind: "table", ...block };
      const rows = block.map(rowOf);
      // Names stand in one line, also beside the one row without a picture.
      const hasLook = rows.some(({ look }) => look !== undefined);
      return { kind: "rows", rows: hasLook ? rows.map((row) => ({ ...row, look: row.look ?? "" })) : rows }; // prettier-ignore
    };
    return { id, title, isBeside, blocks: blocks.map(shown) };
  });
  return { parts, picture: photosOf("place", "bisawa").scene };
}
