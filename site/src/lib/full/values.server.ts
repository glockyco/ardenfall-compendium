import type { CastItem, Source } from "../../../../pipeline/src/publish/document.ts";
import { items, obtainable } from "./documents.server.ts";

const versions = obtainable.items.flatMap(({ versions }) => versions);
const bySource = new Map(versions.flatMap(({ facts, sources }) => sources.map((source) => [source, facts.value] as const))); // prettier-ignore

/** What the thing behind a source is worth, from which the price of each merchant follows. Empty without a price. */
export function valueBehind(source: Source): { asks?: readonly number[] } {
  const value = bySource.get(source);
  return source.price === null || value === undefined ? {} : { asks: [value] };
}
/** The same for something on sale at a person. */
export function valueOfWare({ item, price }: CastItem): { asks?: readonly number[] } {
  if (price === null) return {};
  const own = items.get(item.address?.split("#")[0] ?? "")?.versions.filter(({ name }) => name === item.name) ?? []; // prettier-ignore
  const values = new Set(own.map(({ facts }) => facts.value));
  if (values.size !== 1)
    throw new Error(`${item.name} has ${values.size} values, and one price needs one`);
  return { asks: [...values] };
}
