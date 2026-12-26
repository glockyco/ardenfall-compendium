import type { CharacterDocument } from "../../../../../pipeline/src/publish/document.ts";
import { beginningOf } from "../../../../../pipeline/src/rules/scaling.ts";

/** The skills whose start follows an attribute. */
export const startingWith = (id: string, { stats }: Pick<CharacterDocument, "stats">) =>
  stats.filter(({ from }) => from.some(({ attribute }) => attribute === id));

/** The next points of an attribute with which skills start higher, as `At 7: +1 Light Weapon, Stealth`. */
export function higherStart(
  id: string,
  now: number,
  character: Pick<CharacterDocument, "stats" | "beginning">,
  valueOf: (id: string) => number,
): string | null {
  const { most } = character.stats.find((stat) => stat.id === id)!;
  const skills = startingWith(id, character);
  const at = ({ from }: (typeof skills)[number], points: number) =>
    beginningOf(character.beginning, from, (one) => (one === id ? points : valueOf(one)));
  for (let points = now + 1; points <= most; points++) {
    const higher = skills.filter((skill) => at(skill, points) > at(skill, now));
    if (higher.length > 0) return `At ${points}: +1 ${higher.map(({ name }) => name).join(", ")}`;
  }
  return null;
}

/** Puts what begins at the same points in one line: `At 6: Mana 152 instead of 145, +1 Alchemy`. */
export const together = (lines: readonly (string | null)[]): string[] =>
  [...Map.groupBy(lines.filter((line) => line !== null), (line) => /^At \d+: /.exec(line)?.[0] ?? "")] // prettier-ignore
    .flatMap(([at, own]) =>
      at === "" ? own : at + own.map((line) => line.slice(at.length)).join(", "),
    );
