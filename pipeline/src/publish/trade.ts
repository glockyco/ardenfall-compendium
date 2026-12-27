import type { CharacterFacts, Item } from "../../../contract/generated/snapshot.ts";
import { isMoney } from "../rules/money.ts";
import { dealsIn, newCharacter, payingOf, sellingShare } from "../rules/prices.ts";
import { paidBy } from "../rules/quest-rewards.ts";
import { tradeFactor } from "../rules/standings.ts";
import type { LoadedSnapshot } from "../snapshot/load.ts";
import type { Cast } from "./cast.ts";
import type { CastLink, Purchases } from "./document.ts";
import { doubtIn } from "./gate.ts";
import type { Merchant } from "./merchants.ts";
import { type QuestNames, until } from "./conditions.ts";
import type { StandingChanges } from "./quest-results.ts";
import type { Step } from "./stories.ts";
import { capitalized, listed, shownText } from "./text.ts";
import type { World } from "./world.ts";

/** What someone who trades with a shop gives for the things of a new character. */
export function purchasesOf({ snapshot, rows }: LoadedSnapshot, shopId: string): Purchases | null {
  const shop = rows.shop.get(shopId);
  if (shop === undefined) return null;
  const rule = payingOf(snapshot.balance);
  const percent = (isOwn: boolean) =>
    Math.round(sellingShare(rule, newCharacter(snapshot.balance), isOwn) * 100);
  return {
    money: shop.gold,
    share: percent(true),
    otherShare: shop.trades.length > 0 ? percent(false) : null,
    // `InventoryTradeUI.UpdateInventory` refuses both for the same reason.
    takesStolen: shop.buysIllegalItems,
  };
}

/** The merchants with a page who pay the full share for an item. Everyone else pays the smaller one or refuses it. */
export function dealersIn(
  { rows }: LoadedSnapshot,
  merchants: readonly Merchant[],
  item: Item,
): CastLink[] {
  // `BaseItem.AllowRemoval` keeps it with the player. Money buys things and is no goods itself.
  if (item.questItem || isMoney(item)) return [];
  const found = merchants.flatMap(({ page, shopId, conditions }) => {
    const shop = rows.shop.get(shopId);
    if (shop === undefined || page === null || doubtIn(conditions) !== null) return [];
    if (item.illegal && !shop.buysIllegalItems) return [];
    return dealsIn(shop, item, (id) => rows.item.get(id)) ? [[page.address, page] as const] : [];
  });
  return [...new Map(found).values()].sort((a, b) => a.name.localeCompare(b.name, "en"));
}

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

/** From here on, a change of the prices is worth a sentence. */
const NOTICED = 5;

/**
 * What a change of a standing does to prices, such as `Bo's prices rise by about 10%`. It counts from Neutral,
 * where a new character stands, because a point above it weighs less than one below.
 */
function pricesAfter({ snapshot }: LoadedSnapshot, by: number, names: readonly string[]): string[] {
  const percent = Math.round((1 / tradeFactor(snapshot.balance, by) - 1) * 100);
  if (Math.abs(percent) < NOTICED) return [];
  return names.map(
    (name) => `${name}'s prices ${percent < 0 ? "fall" : "rise"} by about ${Math.abs(percent)}%`,
  );
}

/**
 * The same for every merchant. What a merchant thinks is the sum of an own opinion and that of all their factions, as
 * in `CharacterRelationshipController.CalculateRelationship`, also of those that the game doesn't show.
 */
export function pricesAfterStanding(
  loaded: LoadedSnapshot,
  cast: Cast,
  { factions, people }: StandingChanges,
  /** Below this change, a merchant does more than ask for more money. */
  least: number,
): string[] {
  const changed = loaded.snapshot.people.flatMap(({ id, facts }) => {
    if (facts.shop === null) return [];
    const name = shownText(cast.people.get(id)?.name ?? facts.name);
    const by = facts.factions.reduce((sum, faction) => sum + (factions.get(faction.id) ?? 0), people.get(id) ?? 0); // prettier-ignore
    return name === null || by < least ? [] : [{ name, by }];
  });
  // What costs a player the most stands first.
  const sentences = changed.toSorted((a, b) => Math.abs(b.by) - Math.abs(a.by)).flatMap(({ name, by }) => pricesAfter(loaded, by, [name])); // prettier-ignore
  return [...new Set(sentences)];
}

/**
 * What the good ends of quests do to the prices of a merchant through an opinion of their own and through factions
 * that the game hides. The page of a faction tells the same about those that it shows.
 */
export function pricesAfterQuests(
  { loaded, world }: { readonly loaded: LoadedSnapshot; readonly world: World },
  facts: CharacterFacts,
  /** The rows of the merchant, who can stand in several places. */
  ids: ReadonlySet<string>,
  name: string,
  /** Whether they stop trading with the end of a quest, so that no price of theirs matters afterwards. */
  stopsAfter: (title: string) => boolean,
): string[] {
  const { snapshot, rows } = loaded;
  const factions = new Set(facts.factions.map(({ id }) => id));
  const isShown = (id: string) => rows.faction.get(id)?.shownToPlayer === true;
  return snapshot.quests.flatMap((quest) => {
    const title = quest.disabled ? null : world.questName(quest);
    if (title === null || stopsAfter(title)) return [];
    const paid = quest.rewardSets
      .filter(({ enabledAtStart, given }) => enabledAtStart && given === "OnSuccess")
      .flatMap((set) => paidBy(quest, set));
    const sum = (rewards: readonly { readonly amount: number }[]) => rewards.reduce((total, { amount }) => total + amount, 0); // prettier-ignore
    const own = sum(paid.flatMap((one) => (one.kind === "person" && one.people.some(({ id }) => ids.has(id)) ? one : []))); // prettier-ignore
    const theirs = paid.flatMap((one) => (one.kind === "faction" && factions.has(one.faction.id) ? one : [])); // prettier-ignore
    // The page of a faction can't tell what an opinion of their own adds.
    const by = own + sum(theirs.filter(({ faction }) => own !== 0 || !isShown(faction.id)));
    return pricesAfter(loaded, by, [name]).map(
      (change) => `${change} once the quest "${title}" is over.`,
    );
  });
}

const AFTER_TALK = /^.+ prices (rise|fall) by (\d+%) once the quest "(.+)" is over and (.+)$/;

/** Joins what one quest does to prices in two steps, so that nobody has to guess which of two sentences holds. */
export function inSteps(first: readonly string[], then: readonly string[]): string[] {
  const rest = [...then];
  const joined = first.map((sentence) => {
    const at = rest.findIndex((other) => {
      const [, way, , quest] = AFTER_TALK.exec(other) ?? [];
      return (
        way !== undefined &&
        sentence.includes(` prices ${way} by `) &&
        sentence.endsWith(` once the quest "${quest}" is over.`)
      );
    });
    const [other] = at < 0 ? [] : rest.splice(at, 1);
    const [, , amount, , talk] = AFTER_TALK.exec(other ?? "") ?? [];
    return amount === undefined
      ? sentence
      : `${sentence.slice(0, -1)}, and by another ${amount} once ${talk}`;
  });
  return [...joined, ...rest];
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
          ? `once you've talked to ${who}${about}`
          : `once ${before.text} and you've talked to ${who} again`;
    return changes.map((change) => capitalized(`${change} ${when}.`));
  });
}
