import type { AttackRow, Rest } from "../../../../pipeline/src/publish/document.ts";

/** Attacks that reach everyone around a creature, whether it has noticed them or not. */
const AROUND: ReadonlySet<AttackRow["kind"]> = new Set(["Area", "Waking"]);

/**
 * From how far an attack can start, in metres. The range of an attack only says up to which distance a creature may
 * use it. `AITargetter.RecalculateTarget` drops a target that is farther away than the creature sees, so it never
 * attacks from there.
 */
export function rangeOf(
  { kind, range }: Pick<AttackRow, "kind" | "range">,
  { sees }: Pick<Rest, "sees">,
): number | null {
  if (range === null || sees === null || AROUND.has(kind)) return range;
  return Math.min(range, sees);
}
