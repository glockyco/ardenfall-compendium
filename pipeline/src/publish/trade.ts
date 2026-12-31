import type { CharacterFacts, Item } from "../../../contract/generated/snapshot.ts";
import { isMoney } from "../rules/money.ts";
import { dealsIn, newCharacter, payingOf, sellingShare } from "../rules/prices.ts";
import { paidBy } from "../rules/quest-rewards.ts";
import { tradeFactor } from "../rules/standings.ts";
import type { LoadedSnapshot } from "../snapshot/load.ts";
import type { Cast } from "./cast.ts";
import type { CastLink, PersonDocument, Purchases } from "./document.ts";
import type { Merchant } from "./merchants.ts";
import { type QuestNames, sinceTalk, until } from "./conditions.ts";
import type { StandingChanges } from "./quest-results.ts";
import { isRole } from "./roles.ts";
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
  const found = merchants.flatMap(({ page, shopId }) => {
    const shop = rows.shop.get(shopId);
    if (shop === undefined || page === null) return [];
    if (item.illegal && !shop.buysIllegalItems) return [];
    return dealsIn(shop, item, (id) => rows.item.get(id)) ? [[page.address, page] as const] : [];
  });
  return [...new Map(found).values()].sort((a, b) => a.name.localeCompare(b.name, "en"));
}

/** Someone whose trade changes: the name, and how it stands in the middle of a sentence, such as `the Dock Hermit`. */
export interface Trader {
  readonly name: string;
  readonly called: string;
}
/** Of several with one name only the merchant has prices, so the article is always the same. */
export const traderOf = (name: string): Trader => ({
  name,
  called: isRole(name) ? `the ${name}` : name,
});

/** Whoever trades with the goods of a shop. */
export function tradersOf(loaded: LoadedSnapshot, cast: Cast, shopId: string): Trader[] {
  const names = loaded.snapshot.people
    .filter(({ facts }) => facts.shop?.id === shopId)
    .flatMap(({ id, facts }) => shownText(cast.people.get(id)?.name ?? facts.name) ?? []);
  return [...new Set(names)].map((name) => traderOf(name));
}

/**
 * What a discount does to the prices of whoever trades with a shop, such as `Bo's prices fall by 20%`.
 * `ShopInstance.IsDiscountValid` lets it count only in the shops that accept it, and some change nothing.
 */
export function priceChanges(
  { snapshot, rows }: LoadedSnapshot,
  discountId: string,
  merchantsOf: (shopId: string) => readonly Trader[],
): PriceChange[] {
  const row = rows.tradeDiscount.get(discountId);
  const percent = Math.round(((row?.valueMultiplier ?? 1) - 1) * 100);
  if (row === undefined || percent === 0) return [];
  return snapshot.shops
    .filter(({ discounts }) => discounts.some(({ id }) => id === discountId))
    .flatMap(({ id }) => merchantsOf(id))
    .flatMap((who): PriceChange[] => [
      ...(row.appliesToBuying ? [{ kind: "asks" as const, who, percent, isAbout: false }] : []),
      ...(row.appliesToSelling ? [{ kind: "pays" as const, who, percent, isAbout: false }] : []),
    ]);
}

/** What changes about the trade with someone. */
export type TradeChange =
  | PriceChange
  /** They sell more things. */
  | { readonly kind: "goods"; readonly who: Trader; readonly goods: string };

/** What someone asks for their goods, or what they pay for those of a player. */
interface PriceChange {
  readonly kind: "asks" | "pays";
  readonly who: Trader;
  readonly percent: number;
  /** Whether the number is rounded from what a player gets to see. */
  readonly isAbout: boolean;
}

export const wayOfPrices = ({ percent }: PriceChange) => (percent < 0 ? "fall" : "rise");

/**
 * `rise by up to 10%`, and `rise by another 10%` for what comes on top of an earlier change. What a loss of standing
 * costs depends on Charisma, and the number is that of someone whom merchants don't like for it.
 */
export function pricesMove(change: PriceChange, isMore = false): string {
  const way = wayOfPrices(change);
  const about = !change.isAbout ? "" : way === "rise" ? "up to " : "about ";
  return `${way} by ${about}${isMore ? "another " : ""}${Math.abs(change.percent)}%`;
}

/** A sentence without its end, such as `Bo's prices fall by 20%`. */
export function tradeText(change: TradeChange, isMore = false): string {
  const { kind } = change;
  const who = capitalized(change.who.called);
  if (kind === "goods") return `${who} also sells ${change.goods}`;
  if (kind === "asks") return `${who}'s prices ${pricesMove(change, isMore)}`;
  const { percent } = change;
  return `${who} pays you ${Math.abs(percent)}% ${percent < 0 ? "less" : "more"} for what you sell`;
}

/** From here on, a change of the prices is worth a sentence. */
const NOTICED = 5;

/**
 * What a change of a standing does to prices, such as `Bo's prices rise by up to 10%`. It counts from Neutral,
 * where a new character stands, because a point above it weighs less than one below.
 */
function pricesAfter({ snapshot }: LoadedSnapshot, by: number, who: Trader): PriceChange[] {
  const percent = Math.round((1 / tradeFactor(snapshot.balance, by) - 1) * 100);
  return Math.abs(percent) < NOTICED ? [] : [{ kind: "asks", who, percent, isAbout: true }];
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
): PriceChange[] {
  const changed = loaded.snapshot.people.flatMap(({ id, facts }) => {
    if (facts.shop === null) return [];
    const name = shownText(cast.people.get(id)?.name ?? facts.name);
    const by = facts.factions.reduce((sum, faction) => sum + (factions.get(faction.id) ?? 0), people.get(id) ?? 0); // prettier-ignore
    return name === null || by < least ? [] : [{ name, by }];
  });
  // What costs a player the most stands first.
  const changes = changed.toSorted((a, b) => Math.abs(b.by) - Math.abs(a.by)).flatMap(({ name, by }) => pricesAfter(loaded, by, traderOf(name))); // prettier-ignore
  return [...new Map(changes.map((change) => [tradeText(change), change])).values()];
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
  who: Trader,
  /** Whether they stop trading with the end of a quest, so that no price of theirs matters afterwards. */
  stopsAfter: (title: string) => boolean,
): LaterPrice[] {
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
    return pricesAfter(loaded, by, who).map((change) => ({
      change,
      when: `once the quest "${title}" is over`,
      quest: title,
      talk: null,
    }));
  });
}

/** A change of the prices with the moment from which it counts. */
interface LaterPrice {
  readonly change: PriceChange;
  readonly when: string;
  readonly quest: string | null;
  /** What a player does after the end of the quest, such as `you've talked to them again`. Null when the end is enough. */
  readonly talk: string | null;
}

/** Joins what one quest does to prices in two steps, so that nobody has to guess which of two sentences holds. */
export function inSteps(
  first: readonly LaterPrice[],
  then: readonly LaterPrice[],
): PersonDocument["priceChanges"] {
  const rest = [...then];
  const joined = first.map(({ change, when, quest }) => {
    const at = rest.findIndex(
      (other) =>
        other.talk !== null &&
        other.quest === quest &&
        other.change.kind === "asks" &&
        wayOfPrices(other.change) === wayOfPrices(change),
    );
    const [other] = at < 0 ? [] : rest.splice(at, 1);
    const more =
      other === undefined
        ? ""
        : `, and by another ${Math.abs(other.change.percent)}% once ${other.talk}`;
    return { text: `${tradeText(change)} ${when}${more}.`, quest };
  });
  return [
    ...joined,
    ...rest.map(({ change, when, quest }) => ({ text: `${tradeText(change)} ${when}.`, quest })),
  ];
}

/** What changes the prices of one shop during the game, each with the moment from which it counts. */
export function pricesOf(
  { loaded, world }: { readonly loaded: LoadedSnapshot; readonly world: World },
  steps: readonly Step[],
  shopId: string,
  trader: Trader,
  /** How a sentence goes on about them, such as `her`. */
  them: string,
): LaterPrice[] {
  const discounts = loaded.rows.shop.get(shopId)?.discounts ?? [];
  return discounts.flatMap(({ id }) => {
    const changes = priceChanges(loaded, id, (other) => (other === shopId ? [trader] : []));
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
      [...people].map((one) => (one === trader.name ? them : one)),
      "or",
    );
    const nameOf: QuestNames = (quest) => world.questName(quest);
    const during = nameOf(switching[0]!.story.quest);
    const about = during === null ? "" : ` in the quest "${during}"`;
    // Of several conversations, each leads there only with some of the answers.
    const [only, ...others] = switching;
    if (others.length > 0 || only === undefined)
      return changes.map((change) => ({
        change,
        when:
          during === null
            ? `after some of the conversations with ${who}`
            : `after some choices in the quest "${during}", once you've talked to ${who} about them`,
        quest: during,
        talk: null,
      }));
    const ways = world.moments.beforeTalk(only.story.graph, only.nodeId, only.action);
    const before = until(ways, nameOf, world.moments.wording);
    if (before === null)
      return changes.map((change) => ({
        change,
        when: `once you've talked to ${who}${about}`,
        quest: during,
        talk: null,
      }));
    const talk = `you've talked to ${who} again`;
    const isAtEnd = ways.length === 1 && ways[0]?.length === 1 && ways[0][0]?.kind === "end";
    return changes.map((change) => ({
      change,
      when: sinceTalk(before, who),
      quest: before.quests[0] ?? null,
      talk: isAtEnd ? talk : null,
    }));
  });
}
