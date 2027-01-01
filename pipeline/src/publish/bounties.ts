import type { Check } from "../../../contract/generated/snapshot.ts";
import type { LoadedSnapshot } from "../snapshot/load.ts";

/**
 * The factions whose members take the money for a bounty. The talk belongs to a quest, which gives it to everyone in a
 * faction instead of to people by name.
 */
export function factionsThatTakeBounties({ snapshot, rows }: LoadedSnapshot): ReadonlySet<string> {
  return new Set(
    snapshot.quests
      .filter(({ disabled }) => !disabled)
      .flatMap(({ objects }) => objects)
      .filter(({ dialogues }) =>
        dialogues.some(({ id }) =>
          rows.dialogue
            .get(id)
            ?.graph.nodes.some(({ actions }) =>
              actions.some(({ kind, value }) => kind === "changeBounty" && value === "Clear"),
            ),
        ),
      ) // prettier-ignore
      .flatMap(({ members }) => factionsIn(members)),
  );
}

function factionsIn(check: Check | null): string[] {
  if (check === null || check.negated) return [];
  if (check.kind === "any") return check.checks.flatMap(factionsIn);
  if (check.kind !== "faction")
    throw new Error(`Who takes a bounty hangs on "${check.kind}", which the pages can't tell yet.`);
  return check.subjects.map(({ id }) => id);
}
