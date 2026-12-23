import { isRecord } from "./load.ts";

/** The name a player reads for a row, whichever member of its kind holds it. */
export function nameOf(row: unknown): string | null {
  if (!isRecord(row)) return null;
  const facts = isRecord(row.facts) ? row.facts : {};
  for (const name of [row.name, row.title, row.doorName, facts.name]) {
    if (typeof name === "string" && name.trim() !== "") return name;
  }
  return null;
}
