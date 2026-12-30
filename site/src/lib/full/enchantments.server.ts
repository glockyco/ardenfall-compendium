import type { ItemDocument, Version } from "../../../../pipeline/src/publish/document.ts";
import { items } from "./documents.server.ts";
import { merged } from "./effects.ts";
import { type Enchantment, enchantmentId } from "./enchantments.ts";
import { rowUrl } from "./itemlinks.server.ts";
import { kindOf, kinds } from "./kinds.ts";
import { confirmed } from "./sources.ts";

interface Found {
  item: ItemDocument;
  version: Version;
  name: string;
  when: string | null;
}
const isIn = ({ name, when }: Found) => ({ from, when: own }: Version["facts"]["effects"][number]) => from === name && own === when; // prettier-ignore

/** What an enchantment does for a new character, from the weakest to the strongest of its items. */
export function doneBy({ when, things }: Enchantment): string {
  const known = things.filter(({ isUnconfirmed }) => !isUnconfirmed);
  const own = known.length > 0 ? known : things;
  const lines = own[0]!.texts.map((_, at) => merged(own.flatMap(({ texts }) => texts[at]?.text ?? []))); // prettier-ignore
  return [when && `${when}:`, ...lines].filter(Boolean).join(" ");
}

/** Every enchantment that an item of the pages has, with those items. */
export const enchantments: readonly Enchantment[] = [
  ...Map.groupBy(
    [...items.values()].flatMap((item) =>
      item.versions.flatMap((version): Found[] =>
        [...new Map(version.facts.effects.flatMap(({ from, when }) => (from === null ? [] : [[enchantmentId(from, when), { item, version, name: from, when }] as const]))).values()], // prettier-ignore
      ),
    ),
    ({ name, when }) => enchantmentId(name, when),
  ),
]
  .map(([id, own]): Enchantment => {
    const { name, when } = own[0]!;
    const types = [...new Set(own.map(({ item }) => item.type))].sort();
    return {
      id,
      name,
      when,
      types,
      kinds: kinds.filter((kind) => types.some((type) => kindOf(type) === kind)).map(({ title }) => title), // prettier-ignore
      things: own
        .map((one) => ({
          name: one.item.versions.length > 1 ? one.version.name : one.item.name,
          href: rowUrl(one.item, one.version),
          texts: one.version.facts.effects.filter(isIn(one)).map(({ text, grows }) => ({ text, grows })), // prettier-ignore
          isUnconfirmed: confirmed(one.version.sources).length === 0,
        }))
        .toSorted((a, b) => Number(a.isUnconfirmed) - Number(b.isUnconfirmed) || a.name.localeCompare(b.name, "en")), // prettier-ignore
    };
  })
  .toSorted((a, b) => a.name.localeCompare(b.name, "en") || (a.when ?? "").localeCompare(b.when ?? "", "en")); // prettier-ignore
