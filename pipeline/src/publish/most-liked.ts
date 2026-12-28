import type { Participant, Quest } from "../../../contract/generated/snapshot.ts";
import { likedFor } from "../rules/prices.ts";
import { paidBy } from "../rules/quest-rewards.ts";
import { FULL } from "../rules/scaling.ts";
import type { Appearance } from "./cast.ts";
import type { SourceContext } from "./sources.ts";
import type { Speaker } from "./stories.ts";

/**
 * How much someone can like a player at most before some quests are over, as the sum of
 * `CharacterRelationshipController.CalculateRelationship`: everything that the other quests bring, all the clothes that
 * they like and full Charisma. It is `Infinity` when a reply raises it outside of a quest, because a player may be able
 * to say it again. Potions that raise Charisma for a minute don't count.
 */
export function mostLiked(
  { loaded, world, stories }: Pick<SourceContext, "loaded" | "world" | "stories">,
  appearances: readonly Appearance[],
  /** The names of the quests that aren't over. */
  before: ReadonlySet<string>,
): number {
  const { snapshot, rows } = loaded;
  const factions = new Set(appearances.flatMap(({ facts }) => facts.factions.map(({ id }) => id)));
  const people = new Set(appearances.flatMap(({ figure: { origin } }) => (origin.kind === "person" ? origin.id : []))); // prettier-ignore
  const isOver = (quest: Quest) => !before.has(world.questName(quest) ?? "");
  const isThem = (who: Participant | null, speakers: readonly Speaker[] | null): boolean => {
    if (who?.role === "speaker")
      return (speakers ?? []).some(({ figure }) => appearances.some((one) => one.figure === figure)); // prettier-ignore
    const object = rows.quest.get(who?.quest?.id ?? "")?.objects.find(({ number }) => number === who?.questObject); // prettier-ignore
    return [who?.ref, ...(object?.people ?? [])].some((one) => people.has(one?.id ?? ""));
  };

  let most = likedFor(snapshot.balance, FULL.attribute);
  for (const { reputation } of snapshot.itemTags)
    for (const { factions: liking, amount } of reputation)
      if (amount > 0 && liking.some(({ id }) => factions.has(id))) most += amount;
  for (const quest of snapshot.quests)
    if (!quest.disabled && isOver(quest))
      for (const paid of quest.rewardSets.flatMap((set) => paidBy(quest, set))) {
        const isTheirs =
          paid.kind === "faction"
            ? factions.has(paid.faction.id)
            : paid.kind === "person" && paid.people.some(({ id }) => people.has(id));
        if (isTheirs && "amount" in paid) most += Math.max(paid.amount, 0);
      }
  for (const { quest, steps } of stories) {
    if (quest !== null && !isOver(quest)) continue;
    for (const { action, speakers } of steps) {
      const { kind, who, subjects, amount } = action;
      const isTheirs =
        kind === "changeFactionStanding"
          ? subjects.some(({ id }) => factions.has(id))
          : kind === "changeRelationship" && isThem(who, speakers);
      if (!isTheirs || (amount !== null && amount <= 0)) continue;
      // Only the running game knows an amount that a variable holds.
      most += quest === null || amount === null ? Infinity : amount;
    }
  }
  return most;
}
