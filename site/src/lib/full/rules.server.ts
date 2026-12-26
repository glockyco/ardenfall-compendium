import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { BasicsDocument, ItemDocument } from "../../../../pipeline/src/publish/document.ts";
import { type Block, links, type Numbers, partsOf } from "../guide/rules.ts";
import { documentsFolder, itemAt, items, people, today } from "./documents.server.ts";
import { linked, type Piece } from "./links.ts";
import { photosOf } from "./photos.server.ts";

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
/** The first match of a pattern in the texts of an item, without the whole of it. */
function read(address: string, pattern: RegExp): string[] {
  const { versions } = itemAt(address);
  const texts = versions[0]!.facts.effects.map(({ text }) => text);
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

function numbers(): Numbers {
  const basics = JSON.parse(
    readFileSync(join(documentsFolder, "basics.json"), "utf8"),
  ) as BasicsDocument;
  const potion = "potion-of-restore-health";
  const [full, quick] = read(potion, /^Restores (\d+) Health over (\d+)/) as [string, string];
  const [start] = itemAt(potion).versions[0]!.facts.notes.flatMap((note) => /gets (\d+) instead/.exec(note)?.slice(1) ?? []); // prettier-ignore
  const [meat, seconds] = read("meat", /^Restores (\d+) Health over (\d+)/) as [string, string];
  const [anduli, same] = read("anduli", /^Restores (\d+) Health over (\d+)/) as [string, string];
  const hits = read("stave-of-frost-shot", /^Applies ([\d.]+)(?: to \d+)? Frost.*? applies ([\d.]+)(?: to \d+)? Frost Damage over (\d+)/); // prettier-ignore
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
  // The sentence is about someone with the skill that the slate asks for.
  const { versions } = JSON.parse(
    readFileSync(join(documentsFolder, "items/slate-of-summon-javak.json"), "utf8"),
  ) as ItemDocument;
  const slate = versions[0]!.facts.effects.map((effect) => today.withSkill(effect)).join(" ");
  return {
    ...basics,
    potion: {
      full,
      seconds: quick,
      start: sure(start, "what a potion does for a new character"),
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
          name === "Gekki" ? `${place}, after your first talk near the start of the game` : place,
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
    javak: {
      seconds: sure(/for (\d+) seconds/.exec(slate)?.[1], "how long a Javak stays"),
      skill: `${sure(itemAt("slate-of-summon-javak").versions[0]!.facts.skill?.minimum, "what the slate asks for")}`,
    },
    slate: only(
      pricesOf([...items.values()].filter(({ type }) => / Slate$/.test(type)), (seller) => seller === "Hiamo"), // prettier-ignore
      "the price of slates",
    ),
    uses: Number(only(wear, "how long items last")).toLocaleString("en-US"),
  };
}

export type Shown =
  | { kind: "text"; pieces: Piece[] }
  | { kind: "list"; lines: Piece[][] }
  | { kind: "table"; head: string[]; rows: Piece[][][] };

/** The page about the rules, with a link at each name where a part names it first. */
export function rulesPage() {
  const parts = partsOf(numbers()).map(({ id, title, blocks }) => {
    const left = new Map(Object.entries(links).filter(([, href]) => href !== `#${id}`));
    const pieces = (text: string): Piece[] => {
      const found = linked(text, [...left].map(([name, href]) => ({ name, href }))); // prettier-ignore
      for (const { text: name, href } of found) if (href) left.delete(name);
      return found;
    };
    const shown = (block: Block): Shown =>
      typeof block === "string"
        ? { kind: "text", pieces: pieces(block) }
        : Array.isArray(block)
          ? { kind: "list", lines: block.map(pieces) }
          : { kind: "table", head: block.head, rows: block.rows.map((row) => row.map(pieces)) };
    return { id, title, blocks: blocks.map(shown) };
  });
  return {
    parts,
    pictures: {
      top: photosOf("place", "bisawa").scene,
      spells: photosOf("place", "katsowa-coastal-cavern").scene,
    },
  };
}
