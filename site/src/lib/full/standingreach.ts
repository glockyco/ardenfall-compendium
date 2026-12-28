import type { FactionDocument, QuestOption } from "../../../../pipeline/src/publish/document.ts";

type Changing = Pick<FactionDocument, "name" | "raises" | "lowers" | "members">;

/**
 * The best and the worst reputation at which a player can still meet someone of a faction. What a player says or uses
 * may work again and again, so it has no end. `options` are those of the quests.
 */
export function standingReach(
  { name, raises, lowers, members }: Changing,
  options: readonly Pick<QuestOption, "rewards" | "outcome" | "changes">[],
): { best: number; worst: number } {
  /** The points of the choices after which nobody of the faction is left. */
  const deadly = new Set(
    options.flatMap(({ rewards, outcome, changes }) => {
      const dead = [...outcome, ...changes].flatMap(({ about }) => about?.kind === "death" ? about.whose : []); // prettier-ignore
      return members.every((one) => dead.includes(one.name))
        ? rewards.flatMap(({ standing }) => (standing?.faction === name ? standing.by : []))
        : [];
    }),
  );
  const sum = (changes: Changing["raises"], pick: (...amounts: number[]) => number) =>
    changes.reduce((all, { quest, amounts }) => {
      if (quest === null) return pick(-Infinity, Infinity);
      return all + pick(0, ...amounts.filter((amount) => !deadly.has(amount)));
    }, 0);
  return { best: sum(raises, Math.max), worst: sum(lowers, Math.min) };
}
