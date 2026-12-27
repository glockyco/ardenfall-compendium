/** What someone does for a player who talks to them. */
export type Service = "heal" | "bed" | "shop" | "repair" | "training" | "travel";

export interface ServiceWords {
  readonly free: string;
  readonly some: string;
  /** After "still" or "no longer". */
  readonly own: string;
}

/** What follows the name of the person. */
export const SERVICE_WORDS: Readonly<Record<Service, ServiceWords>> = {
  heal: { free: "heals you for free", some: "heals you for money", own: "heals you" },
  bed: { free: "lets you sleep for free", some: "rents you a bed", own: "has a bed for you" },
  shop: { free: "trades with you", some: "trades with you", own: "trades with you" },
  repair: { free: "repairs your things", some: "repairs your things", own: "repairs your things" },
  training: { free: "trains you", some: "trains you", own: "trains you" },
  travel: {
    free: "takes you to other places",
    some: "takes you to other places",
    own: "takes you to other places",
  },
};
