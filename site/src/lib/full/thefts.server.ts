import type { CastItem, PersonDocument } from "../../../../pipeline/src/publish/document.ts";
import type { Pocket } from "./character/pockets.ts";
import { bounties, items } from "./documents.server.ts";

const isLoose = ({ conditions }: CastItem) =>
  conditions.some((one) => one.kind === "take" && one.isInPockets);
/** What the chance to take a thing depends on. Undefined for what a thief can't take. */
export function pocketOf({ forms }: PersonDocument, row: CastItem): Pocket | undefined {
  const { name, address } = row.item;
  const weight = items.get(address?.split("#")[0] ?? "")?.versions.find((one) => one.name === name)?.facts.weight; // prettier-ignore
  return isLoose(row) && weight !== undefined
    ? { level: Math.max(...forms.map(({ level }) => level)), weight, value: row.value }
    : undefined;
}

/** What a failed try costs, from the cheapest of these things to the dearest. Null while the documents don't say it. */
export function fineFor(pockets: readonly Pocket[]): { least: number; most: number } | null {
  if (bounties === null) return null;
  const worth = Math.max(0, ...pockets.map(({ value }) => value));
  return { least: bounties.theftLeast, most: Math.max(bounties.theftLeast, bounties.theftTimes * worth) }; // prettier-ignore
}
