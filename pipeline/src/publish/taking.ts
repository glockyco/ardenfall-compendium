import type { TakeCondition } from "./document.ts";
import { pronounsOf } from "./pronouns.ts";
import { capitalized } from "./text.ts";
import { UNNAMED } from "./unnamed.ts";

/** How a player gets a thing from someone who has it on them. */
export interface Taking {
  /** Whether they leave a new character alone, so that only a crime gets it. */
  readonly isPeaceful: boolean;
  /** `sometimes` for a thing that they can wear, which no thief finds then. */
  readonly inPockets: "always" | "sometimes" | "never";
  readonly isWorn: boolean;
}

/** Someone who stands alone in a source, so that the text can speak of them. */
export interface Owner {
  /** With an article when several people share it. */
  readonly name: string;
  readonly gender: string | null;
}

export function takeCondition(
  { isPeaceful, inPockets, isWorn }: Taking,
  owner: Owner | null,
): TakeCondition {
  const { subject, object, possessive, isPlural } = pronounsOf(owner?.gender ?? null);
  const body = owner === null ? "their bodies" : `${possessive} body`;
  const wear = owner === null ? "They wear it" : `${capitalized(owner.name)} wears it`;
  const facts = { ...UNNAMED, isInPockets: inPockets === "always", isWorn };
  if (isPeaceful && inPockets !== "always") {
    const kill = `ou can take it from ${body} if you kill ${object}`;
    const unworn = `pickpocket it while ${subject} ${isPlural ? "don't" : "doesn't"} wear it`;
    return {
      ...facts,
      kind: "kill",
      text: isWorn
        ? `${wear}, and y${kill}.`
        : inPockets === "never"
          ? `Y${kill}.`
          : `Y${kill}, or ${unworn}.`,
      short: inPockets === "sometimes" ? "Only by killing or pickpocketing" : "Only by killing",
    };
  }
  if (inPockets === "always")
    return {
      ...facts,
      kind: "take",
      text: `You can pickpocket it from ${object}, or take it from ${body} if you kill ${object}.`,
      short: "Pickpocket or kill",
    };
  return {
    ...facts,
    kind: "take",
    text: isWorn
      ? `${wear}, and you can take it from ${body}.`
      : inPockets === "never"
        ? "Dropped when killed."
        : "Can be taken from the body, or pickpocketed if they don't wear it.",
    short: "When killed",
  };
}
