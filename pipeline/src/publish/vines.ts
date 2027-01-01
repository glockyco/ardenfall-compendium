import type { Position } from "../../../contract/generated/snapshot.ts";
import type { Evidence } from "../reach/evidence.ts";
import type { SceneKind } from "../reach/keys.ts";
import type { Reach } from "../reach/reach.ts";
import { HEALING_SPARKS } from "../rules/unexported.ts";
import type { PlaceSparks, PlaceVines } from "./document.ts";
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

/** Vines or sparks at one spot, before equal ones in a place become one row. */
interface Seen<Row> {
  readonly position: Position;
  readonly row: Omit<Row, "spots">;
}

/** The sparks that were seen to help. The export names others, for which nobody knows yet whether they do. */
export function sparksIn({ loaded }: SourceContext, evidence: Evidence): Seen<PlaceSparks>[] {
  return loaded.snapshot.entryAreas.flatMap((area) => {
    const isHealing = area.effects.some(({ subjects }) => subjects.some(({ id }) => id === HEALING_SPARKS.effect)); // prettier-ignore
    if (area.graph !== null || !isHealing || cutOffAt(evidence, "entryArea", area) !== null) return []; // prettier-ignore
    const health = HEALING_SPARKS.others[area.id] ?? HEALING_SPARKS.health;
    return [
      {
        position: area.position,
        row: { name: "Healing sparks", text: `Step into them to restore about ${health} health.` },
      },
    ];
  });
}

/** A spell of each element that breaks vines, as an example. */
const BREAKERS: Readonly<Record<string, string>> = { Frost: "an Ice Spike", Fire: "a Fireball" };

/** The vines that block a way. */
export function vinesIn({ loaded }: SourceContext, evidence: Evidence): Seen<PlaceVines>[] {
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
