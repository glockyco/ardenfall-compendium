import type { NeedCondition } from "./document.ts";

/** What a player has to have, to be or to hand over, at the end of a sentence. */
export function needWords({ form, words }: NonNullable<NeedCondition["ask"]>): string {
  const before = { has: "if you have", plays: "if you play", gives: "for", unless: "unless" };
  return `${before[form]} ${words}`;
}
