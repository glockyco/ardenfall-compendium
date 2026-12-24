import type { Position } from "../../../contract/generated/snapshot.ts";
import { type Appearance, type Cast, LATER } from "./cast.ts";
import { duringQuest } from "./conditions.ts";
import type { Condition } from "./document.ts";
import { questName } from "./quests.ts";
import type { Step, Story } from "./stories.ts";

export interface Merchant {
  readonly merchant: string;
  readonly position: Position;
  readonly shopId: string;
  readonly conditions: readonly Condition[];
}

/** Everyone whose conversation opens a shop. Two merchants of the game have a shop and never offer it. */
export function merchantsOf({ cast }: { readonly cast: Cast }, steps: readonly Step[]): Merchant[] {
  const opening = steps.filter(({ action }) => action.kind === "openShop");
  const talks = (appearance: Appearance, story: Story) =>
    (story.speakers ?? []).some(
      ({ name, position }) => name === appearance.name && position === appearance.position,
    );
  const merchants = cast.appearances.flatMap((appearance): Merchant[] => {
    const { shop, name, position, conditions } = appearance;
    const sells =
      shop !== null &&
      opening.some(({ story, action }) => action.subjects.length === 0 && talks(appearance, story));
    const merchant = appearance.facts.randomName ? "A merchant with a random name" : name;
    return sells ? [{ merchant, position, shopId: shop.id, conditions }] : [];
  });
  const named = opening.flatMap(({ story, action }) => {
    const quest = questName(story.quest);
    const conditions: Condition[] = [quest === null ? LATER : duringQuest(quest)];
    return action.subjects.flatMap(({ id }) =>
      (story.speakers ?? [])
        .filter(
          ({ position }) =>
            !merchants.some((known) => known.shopId === id && known.position === position),
        )
        .map(({ name, position }) => ({
          merchant: name ?? "An unnamed merchant",
          position,
          shopId: id,
          conditions,
        })),
    );
  });
  return [...merchants, ...named];
}
