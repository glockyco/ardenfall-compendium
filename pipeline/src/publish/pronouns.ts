import type { Graph } from "../../../contract/generated/snapshot.ts";

/** How a sentence goes on about someone whom it has named. */
export interface Pronouns {
  readonly subject: string;
  readonly object: string;
  readonly possessive: string;
  readonly isPlural: boolean;
}

const THEY: Pronouns = { subject: "they", object: "them", possessive: "their", isPlural: true };

export function pronounsOf(gender: string | null): Pronouns {
  if (gender === "Male")
    return { subject: "he", object: "him", possessive: "his", isPlural: false };
  if (gender === "Female")
    return { subject: "she", object: "her", possessive: "her", isPlural: false };
  return THEY;
}

/** So many times the narrator has to call someone by the other pronoun. A single one can be about somebody else. */
const OFTEN = 3;

/**
 * The gender that a player reads. A few people have another one in their data than in their own conversations, whose
 * narration says such things as `*He nods.*`. The narration counts when it never agrees with the data.
 */
export function toldGender(gender: string | null, own: readonly Graph[]): string | null {
  const other = { Male: "Female", Female: "Male" }[gender ?? ""];
  if (other === undefined) return gender;
  const words = own.flatMap(({ nodes }) =>
    nodes.flatMap(({ lines }) =>
      lines.flatMap((line) => [...line.matchAll(/\*(He|His|She|Her) /g)].map(([, word]) => word!)),
    ),
  );
  const told = words.map((word) => (word === "He" || word === "His" ? "Male" : "Female"));
  return told.length >= OFTEN && told.every((one) => one === other) ? other : gender;
}
