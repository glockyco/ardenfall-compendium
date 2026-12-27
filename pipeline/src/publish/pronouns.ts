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
