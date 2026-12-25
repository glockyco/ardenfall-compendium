import type { LoadedSnapshot } from "../snapshot/load.ts";
import type { Cast } from "./cast.ts";
import { type QuestNames, until } from "./conditions.ts";
import type { Step } from "./stories.ts";
import { capitalized, listed, shownText } from "./text.ts";
import type { World } from "./world.ts";

/** The names of whoever trades with the goods of a shop. */
export function merchantNames(loaded: LoadedSnapshot, cast: Cast, shopId: string): string[] {
  const names = loaded.snapshot.people
    .filter(({ facts }) => facts.shop?.id === shopId)
    .flatMap(({ id, facts }) => shownText(cast.people.get(id)?.name ?? facts.name) ?? []);
  return [...new Set(names)];
}

/**
 * What a discount does to the prices of whoever trades with a shop, such as `Bo's prices fall by 20%`.
 * `ShopInstance.IsDiscountValid` lets it count only in the shops that accept it, and some change nothing.
 */
export function priceChanges(
  { snapshot, rows }: LoadedSnapshot,
  discountId: string,
  merchantsOf: (shopId: string) => readonly string[],
): string[] {
  const row = rows.tradeDiscount.get(discountId);
  const by = Math.round(((row?.valueMultiplier ?? 1) - 1) * 100);
  if (row === undefined || by === 0) return [];
  const amount = `${Math.abs(by)}%`;
  return snapshot.shops
    .filter(({ discounts }) => discounts.some(({ id }) => id === discountId))
    .flatMap(({ id }) => merchantsOf(id))
    .flatMap((name) => [
      ...(row.appliesToBuying ? [`${name}'s prices ${by < 0 ? "fall" : "rise"} by ${amount}`] : []),
      ...(row.appliesToSelling
        ? [`${name} pays you ${amount} ${by < 0 ? "less" : "more"} for what you sell`]
        : []),
    ]);
}

/** What changes the prices of one shop during the game, each with the moment from which it counts. */
export function pricesOf(
  { loaded, world }: { readonly loaded: LoadedSnapshot; readonly world: World },
  steps: readonly Step[],
  shopId: string,
  name: string,
): string[] {
  const discounts = loaded.rows.shop.get(shopId)?.discounts ?? [];
  return discounts.flatMap(({ id }) => {
    const changes = priceChanges(loaded, id, (other) => (other === shopId ? [name] : []));
    const switching = steps.filter(
      ({ action }) =>
        action.kind === "switchDiscount" &&
        action.value === "True" &&
        action.subjects.some((one) => one.id === id),
    );
    if (changes.length === 0 || switching.length === 0) return [];
    const people = new Set(
      switching.flatMap(({ speakers }) => (speakers ?? []).flatMap((one) => one.name ?? [])),
    );
    const who = listed(
      [...people].map((one) => (one === name ? "them" : one)),
      "or",
    );
    const nameOf: QuestNames = (quest) => world.questName(quest);
    const during = nameOf(switching[0]!.story.quest);
    const about = during === null ? "" : ` in the quest "${during}"`;
    // Of several conversations, each leads there only with some of the answers.
    const [only, ...others] = switching;
    const before =
      others.length > 0 || only === undefined
        ? null
        : until(world.moments.beforeTalk(only.story.graph, only.nodeId, only.action), nameOf);
    const when =
      others.length > 0
        ? `after some of the conversations with ${who}${about}`
        : before === null
          ? `once you have talked to ${who}${about}`
          : `once ${before.text} and you have talked to ${who} again`;
    return changes.map((change) => capitalized(`${change} ${when}.`));
  });
}
