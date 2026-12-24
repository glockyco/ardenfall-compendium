import type { EntryArea, EntryEffectKind } from "../../../contract/generated/snapshot.ts";
import { describeArea } from "../reach/fingerprint.ts";
import type { Finding } from "../snapshot/findings.ts";
import type { LoadedSnapshot } from "../snapshot/load.ts";
import { whereIs } from "./where.ts";

/** What an area can do that decides where a player gets, or that tells them something about the edge. */
const DECIDING: Partial<Record<EntryEffectKind, string>> = {
  endsGame: "ends the game",
  movesPlayer: "moves the player",
  showsMessage: "shows a message",
  unread: "has an effect that nothing reads",
};
const CHANGED = {
  shape: "its shape",
  effects: "what it does or when",
  presence: "when it is there",
} as const;

/** Areas on the ground that came, went or changed. */
export function changedAreas(before: LoadedSnapshot, after: LoadedSnapshot): Finding[] {
  const findings: Finding[] = [];
  const add = (
    loaded: LoadedSnapshot,
    area: EntryArea,
    change: "new" | "gone",
    question: string,
  ): void => {
    findings.push({
      rule: `update entryArea ${change}`,
      subject: `${area.id}\n${JSON.stringify(describeArea(loaded, area))}`,
      message: `The area ${whereIs(loaded, area.position)} that ${whatItDoes(area)} is ${change}. ${question}`,
    });
  };
  for (const area of after.snapshot.entryAreas) {
    const known = before.rows.entryArea.get(area.id);
    if (whatItDoes(area) === null && (known === undefined || whatItDoes(known) === null)) continue;
    if (known === undefined) {
      add(after, area, "new", "Does the playable area end or change there?");
      continue;
    }
    const [old, now] = [describeArea(before, known), describeArea(after, area)];
    const changes = (["shape", "effects", "presence"] as const).filter(
      (part) => old[part] !== now[part],
    );
    if (changes.length > 0) {
      const words = changes.map((part) => CHANGED[part]).join(" and ");
      // What it did before can be what matters.
      const shown = whatItDoes(area) === null ? known : area;
      findings.push({
        rule: "update entryArea changed",
        subject: `${area.id}\n${JSON.stringify([old, now])}`,
        message: `The area ${whereIs(after, area.position)} that ${whatItDoes(shown)} changed ${words}. Is the edge of the playable area still right?`,
      });
    }
  }
  for (const area of before.snapshot.entryAreas)
    if (whatItDoes(area) !== null && !after.rows.entryArea.has(area.id))
      add(before, area, "gone", "Can a player go on there now?");
  return findings;
}

/** Null for an area that only harms, swims or plays a sound. */
function whatItDoes({ effects }: EntryArea): string | null {
  const words = new Set(effects.flatMap(({ kind }) => DECIDING[kind] ?? []));
  return words.size === 0 ? null : [...words].join(" and ");
}
