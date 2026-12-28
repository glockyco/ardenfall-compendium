import { MERCHANT } from "./nameless.ts";
import type { Action, Position } from "../../../contract/generated/snapshot.ts";
import type { LoadedSnapshot } from "../snapshot/load.ts";
import { type Appearance, type Cast, kindOf } from "./cast.ts";
import { offerConditions } from "./conditions.ts";
import type { CastLink, Condition, Link } from "./document.ts";
import { together } from "./gate.ts";
import type { Step } from "./stories.ts";
import type { World } from "./world.ts";

export interface Merchant {
  readonly merchant: string;
  readonly page: CastLink | null;
  readonly position: Position;
  /** How often they are there, and the draw that brings them. */
  readonly chance: number;
  readonly drawn: Appearance["drawn"];
  readonly shopId: string;
  readonly conditions: readonly Condition[];
}

export interface OfferContext {
  readonly loaded: LoadedSnapshot;
  readonly cast: Cast;
  readonly world: World;
  readonly link: (itemId: string) => Link | null;
}

/**
 * What someone needs before they do something in a conversation at one spot, such as opening their shop.
 * Null when they never do it there. The easiest of several conversations counts.
 */
export function offersOf(
  { loaded, world, link }: OfferContext,
  steps: readonly Step[],
  { figure, isElsewhere }: Pick<Appearance, "figure" | "isElsewhere">,
  kind: Action["kind"],
): readonly Condition[] | null {
  const offers = steps
    .filter(
      ({ action, speakers }) =>
        action.kind === kind &&
        action.subjects.length === 0 &&
        speakers?.some((speaker) => speaker.figure === figure) === true,
    )
    .flatMap((step) => {
      const offer = offerConditions(loaded, link, world, step);
      if (offer === null) return [];
      // Whoever was moved here says so already, and that is what came before.
      const when = isElsewhere ? offer.when.filter(({ kind }) => kind !== "later") : offer.when;
      return [together(offer.asks, when, step.marks)];
    });
  const isDoubted = (one: readonly Condition[]) =>
    one.some((condition) => condition.kind === "unconfirmed") ? 1 : 0;
  return offers.sort((a, b) => isDoubted(a) - isDoubted(b) || a.length - b.length).at(0) ?? null;
}

/** Everyone whose conversation opens a shop. Two merchants of the game have a shop and never offer it. */
export function merchantsOf(context: OfferContext, steps: readonly Step[]): Merchant[] {
  const { cast, world } = context;
  const merchants = cast.appearances.flatMap((appearance): Merchant[] => {
    const { shop, name, position, chance, drawn, conditions, figure } = appearance;
    const marks = shop === null ? null : world.marksOf(world.chain.merchant(figure));
    const offer = offersOf(context, steps, appearance, "openShop");
    if (shop === null || marks === null || offer === null) return [];
    const isRandom = appearance.facts.randomName;
    return [
      {
        merchant: isRandom ? MERCHANT : name,
        page: isRandom ? null : cast.linkOf(name, kindOf(appearance.facts)),
        position,
        chance,
        drawn,
        shopId: shop.id,
        conditions: together(conditions, offer, marks),
      },
    ];
  });
  const opening = steps.filter(({ action }) => action.kind === "openShop");
  const named = opening.flatMap((step) => {
    const { action, speakers, marks: doubts } = step;
    const offer = offerConditions(context.loaded, context.link, world, step);
    if (offer === null) return [];
    return action.subjects.flatMap(({ id }) =>
      (speakers ?? [])
        .filter(
          ({ position }) =>
            !merchants.some((known) => known.shopId === id && known.position === position),
        )
        .map(({ name, position, marks }) => ({
          merchant: name ?? MERCHANT,
          page: cast.linkOf(name),
          position,
          chance: 1,
          drawn: null,
          shopId: id,
          conditions: together(offer.asks, offer.when, doubts, marks),
        })),
    );
  });
  return [...merchants, ...named];
}
