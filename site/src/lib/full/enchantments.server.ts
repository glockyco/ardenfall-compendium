import type { ItemDocument, Version } from "../../../../pipeline/src/publish/document.ts";
import { character } from "#lib/build.ts";
import { lookOf } from "./cast.server.ts";
import { enchantmentGroups, items } from "./documents.server.ts";
import { merged } from "./effects.ts";
import { shortText, whenText } from "./effecttext.ts";
import { type Enchantment, enchantmentId, type Purpose } from "./enchantments.ts";
import { rowUrl } from "./itemlinks.server.ts";
import { wayBy } from "./named.server.ts";
import { iconUrl } from "./pictures.ts";
import { confirmed, rankOf } from "./sources.ts";
import { and, several } from "./words.ts";

interface Found {
  item: ItemDocument;
  version: Version;
  name: string;
  when: string | null;
}
const isIn = ({ name, when }: Found) => ({ from, when: own }: Version["facts"]["effects"][number]) => from === name && own === when; // prettier-ignore

/** What an enchantment does for a new character, from the weakest to the strongest of its items. */
export function doneBy({ when, things }: Enchantment): string {
  const known = things.filter(({ way }) => way !== null);
  const own = known.length > 0 ? known : things;
  const lines = own[0]!.texts.map((_, at) => merged(own.flatMap(({ texts }) => texts[at]?.text ?? []))); // prettier-ignore
  return [when && `${whenText(when)}:`, shortText(lines.join(" "))].filter(Boolean).join(" ");
}

const sorted = new Map(enchantmentGroups.map((one, at) => [enchantmentId(one.name, one.when), { ...one, at }])); // prettier-ignore

/** The symbol of the school whose spells an enchantment makes stronger. The game has none for the enchantment. */
const schoolLook = (texts: readonly string[]) => {
  const [, school] = /(\p{L}+) Spell Power/iu.exec(texts.join(" ")) ?? [];
  const icon = school && character.stats.find(({ name }) => name === `${school} Magic`)?.icon;
  return icon ? iconUrl(icon) : undefined;
};
/** The word in the names of some of its items, unless the name of the enchantment begins like it. */
function calledBy(
  name: string,
  words: readonly string[],
  things: readonly string[],
): string | null {
  const stem = (word: string) => word.toLowerCase().slice(0, 4);
  const own = name.split(/[\s-]+/).map(stem);
  const word = words.find((one) => things.some((thing) => thing.includes(one)));
  if (word === undefined) return null;
  const isTold = word.split(/[\s-]+/).some((part) => !/^(?:of|the)$/i.test(part) && own.includes(stem(part))); // prettier-ignore
  return isTold ? null : word;
}

/** `on arrows and throwing blades` */
const onTypes = (types: readonly string[]) => `on ${and(types.map((type) => several(type).toLowerCase()))}`; // prettier-ignore

const found = [
  ...Map.groupBy(
    [...items.values()].flatMap((item) =>
      item.versions.flatMap(
        (version): Found[] =>
        [...new Map(version.facts.effects.flatMap(({ from, when }) => (from === null ? [] : [[enchantmentId(from, when), { item, version, name: from, when }] as const]))).values()], // prettier-ignore
      ),
    ),
    ({ name, when }) => enchantmentId(name, when),
  ),
];
const isAlone = (name: string) => found.filter(([, [one]]) => one!.name === name).length === 1;

const own = found
  .map(([id, own]): Enchantment => {
    const { name, when } = own[0]!;
    const types = [...new Set(own.map(({ item }) => item.type))].sort();
    const { called = [], icon, group } = sorted.get(id) ?? {};
    return {
      id,
      name,
      apart: isAlone(name) ? null : onTypes(types),
      when,
      called: calledBy(name, called, own.map(({ version }) => version.name)), // prettier-ignore
      look: icon ? iconUrl(icon) : schoolLook(own.flatMap((one) => one.version.facts.effects.filter(isIn(one)).map(({ text }) => text))), // prettier-ignore
      purpose: group?.id ?? null,
      types,
      things: own
        .map((one) => {
          const sources = confirmed(one.version.sources);
          return { one, sources, rank: rankOf(sources) };
        })
        .toSorted((a, b) => a.rank - b.rank || a.one.item.name.localeCompare(b.one.item.name, "en"))
        .map(({ one, sources }) => ({
          name: one.item.versions.length > 1 ? one.version.name : one.item.name,
          href: rowUrl(one.item, one.version),
          look: lookOf(one.item.address),
          type: one.item.type,
          texts: one.version.facts.effects.filter(isIn(one)).map(({ text, grows }) => ({ text, grows })), // prettier-ignore
          way: sources.length > 0 ? wayBy(sources) : null,
        })),
    };
  })
  // Those on the most items come first, because a player meets them most.
  .toSorted((a, b) => b.things.length - a.things.length || a.name.localeCompare(b.name, "en") || (a.when ?? "").localeCompare(b.when ?? "", "en")); // prettier-ignore

/** Every enchantment that an item of the pages has, with those items. One without a symbol has that of others with its purpose. */
export const enchantments: readonly Enchantment[] = own.map((one) => ({
  ...one,
  look: one.look ?? own.find(({ purpose, look }) => purpose !== null && purpose === one.purpose && look)?.look, // prettier-ignore
}));

/** What the enchantments do for a player, in the order of the list in `pipeline`. */
export const purposes: readonly Purpose[] = [
  ...Map.groupBy(enchantmentGroups, ({ group }) => group.id).values(),
].map((own) => {
  const { id, title } = own[0]!.group;
  const looks = own.map(({ name, when }) => enchantments.find((one) => one.id === enchantmentId(name, when))?.look); // prettier-ignore
  return { id, title, look: looks.find((look) => look !== undefined) };
});
