import type { Quest, Ref, RewardSet } from "../../../contract/generated/snapshot.ts";

/** What one reward of a quest gives a player. */
export type PaidReward =
  | { readonly kind: "money"; readonly amount: number }
  | { readonly kind: "experience"; readonly amount: number }
  | { readonly kind: "items"; readonly items: RewardSet["rewards"][number]["items"] }
  /** The standing with a faction. The game skips the reward of a faction that it lacks. */
  | { readonly kind: "faction"; readonly faction: Ref; readonly amount: number }
  /** What the people of an object of the quest think of the player. */
  | { readonly kind: "person"; readonly people: readonly Ref[]; readonly amount: number };

type Row = RewardSet["rewards"][number];
type Reader = (row: Row, quest: Pick<Quest, "id" | "objects">) => readonly PaidReward[];

const amountOf = ({ gameClass, amount }: Row, quest: Pick<Quest, "id">): number => {
  if (amount === null) throw new Error(`A ${gameClass} of the quest ${quest.id} has no amount.`);
  return amount;
};
/** The classes that inherit from `QuestReward`, each after its `GiveReward`. */
const READERS: Readonly<Record<string, Reader>> = {
  GoldQuestReward: (row, quest) => [{ kind: "money", amount: amountOf(row, quest) }],
  XPQuestReward: (row, quest) => [{ kind: "experience", amount: amountOf(row, quest) }],
  ItemsQuestReward: ({ items }) => [{ kind: "items", items }],
  FactionRepQuestReward: (row, quest) =>
    row.faction === null
      ? []
      : [{ kind: "faction", faction: row.faction, amount: amountOf(row, quest) }],
  CharacterRepQuestReward: (row, quest) => {
    // The game skips one whose object is missing or holds nobody.
    const people = quest.objects.find(({ number }) => number === row.questObject)?.people ?? [];
    return people.length === 0 ? [] : [{ kind: "person", people, amount: amountOf(row, quest) }];
  },
};

/** What a set of rewards gives. It throws for a class that nobody has read, so that no reward goes missing. */
export function paidBy(
  quest: Pick<Quest, "id" | "objects">,
  { rewards }: Pick<RewardSet, "rewards">,
): PaidReward[] {
  return rewards.flatMap((row) => {
    const name = row.gameClass.split(".").at(-1) ?? "";
    const read = Object.hasOwn(READERS, name) ? READERS[name] : undefined;
    if (read === undefined)
      throw new Error(
        `The quest ${quest.id} gives a ${row.gameClass}, which quest-rewards.ts doesn't know. Read its GiveReward.`,
      );
    return read(row, quest);
  });
}
