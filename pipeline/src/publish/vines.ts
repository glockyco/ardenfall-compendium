import type { Position } from "../../../contract/generated/snapshot.ts";
import type { Evidence } from "../reach/evidence.ts";
import type { SceneKind } from "../reach/keys.ts";
import type { Reach } from "../reach/reach.ts";
import type { PlaceVines } from "./document.ts";
import type { SourceContext } from "./sources.ts";

/** Whether nobody has proven a way, while nothing named closes one. */
export const isUnproven = (reach: Reach): boolean =>
  reach.kind === "unavailable" && reach.cut.by === null;

/**
 * Why no page may show something that hangs in a passage or stands in the sea, or null when one may. The calculation
 * knows no ground there, so only something that cuts the spot off is a reason.
 */
export function cutOffAt(
  evidence: Evidence,
  kind: SceneKind,
  row: { readonly id: string; readonly presentAtStart: boolean; readonly position: Position },
): string | null {
  const presence = evidence.reachOf(evidence.presenceOf(kind, row).need);
  if (presence.kind === "unavailable") return presence.cut.reason;
  const reach = evidence.at(row.position);
  return reach.kind === "unavailable" && !isUnproven(reach) ? reach.cut.reason : null;
}

/** Vines at one spot, before equal ones in a place become one row. */
interface Seen {
  readonly position: Position;
  readonly row: Omit<PlaceVines, "spots">;
}

/** A spell of each element that breaks vines, as an example. */
const BREAKERS: Readonly<Record<string, string>> = { Frost: "an Ice Spike", Fire: "a Fireball" };

/** The vines that block a way. */
export function vinesIn({ loaded }: SourceContext, evidence: Evidence): Seen[] {
  return loaded.snapshot.vines.flatMap((vines) => {
    if (cutOffAt(evidence, "vines", vines) !== null) return [];
    const { harmedBy, weakTo, experience } = vines;
    if (harmedBy === null && weakTo !== null) throw new Error(`The vines ${vines.id} break by an element and by any hit.`); // prettier-ignore
    const how =
      harmedBy === null
        ? `Cut them with a weapon${experience > 0 ? ` for ${experience} XP` : ""}.`
        : `You can only break them with ${harmedBy}${BREAKERS[harmedBy] ? `, such as ${BREAKERS[harmedBy]}` : ""}.`; // prettier-ignore
    return [
      {
        position: vines.position,
        row: {
          name: harmedBy === null ? "Vines" : `Vines weak to ${harmedBy}`,
          text: `They block the way. ${how}`,
        },
      },
    ];
  });
}
