import type { TakeCondition } from "./document.ts";
import { pronounsOf } from "./pronouns.ts";
import { capitalized, uncapitalized } from "./text.ts";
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
interface Owner {
  /** With an article when several people share it. */
  readonly name: string;
  readonly gender: string | null;
}

const alsoOf = (text: string) => `You can also ${uncapitalized(text)}`;

export function takeCondition(
  { isPeaceful, inPockets, isWorn }: Taking,
  owner: Owner | null,
  /** What to call whoever has it, also when several do. */
  who: string | null,
  /** Nobody wears a weapon, and boots are several things. */
  { isPlural: isSeveral, isWeapon }: { readonly isPlural: boolean; readonly isWeapon: boolean },
): TakeCondition {
  const it = isSeveral ? "them" : "it";
  const { subject, object, possessive, isPlural } = pronounsOf(owner?.gender ?? null);
  const body = owner === null ? "their bodies" : `${possessive} body`;
  const wear =
    owner === null
      ? `They ${isWeapon ? "carry" : "wear"} ${it}`
      : `${capitalized(owner.name)} ${isWeapon ? "carries" : "wears"} ${it}`;
  const facts = {
    ...UNNAMED,
    isInPockets: inPockets === "always",
    isInPocketsUnworn: inPockets === "sometimes",
    isWorn: isWorn && !isWeapon,
    who,
  };
  const unworn = `pickpocket ${it} while ${subject} ${isPlural ? "aren't" : "isn't"} ${isWeapon ? "holding" : "wearing"} ${it}`;
  if (isPeaceful && inPockets !== "always") {
    const kill = `Kill ${object} and take ${it} from ${body}${inPockets === "sometimes" ? `, or ${unworn}` : ""}.`;
    return {
      ...facts,
      kind: "kill",
      text: isWorn ? `${wear}. ${kill}` : kill,
      also: alsoOf(kill),
      short: inPockets === "sometimes" ? "Kill or pickpocket them" : "Kill them",
    };
  }
  if (inPockets === "always") {
    const rob = `pickpocket ${it}${it === object ? "" : ` from ${object}`}, or take ${it} from ${body} if you kill ${object}.`;
    return {
      ...facts,
      kind: "take",
      text: `You can ${rob}`,
      also: alsoOf(rob),
      short: "Pickpocket or kill them",
    };
  }
  const take = `Take ${it} from ${body}${inPockets === "sometimes" ? `, or ${unworn}` : ""}.`;
  return {
    ...facts,
    kind: "take",
    text: isWorn ? `${wear}, and you can take ${it} from ${body}.` : take,
    also: alsoOf(take),
    short: "Dropped when killed",
  };
}
