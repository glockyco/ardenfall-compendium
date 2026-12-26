/** What someone does for a player who talks to them. */
export type Service = "heal" | "bed" | "shop" | "repair" | "training" | "travel";

export interface ServiceWords {
  readonly free: (name: string) => string;
  readonly some: (name: string) => string;
  readonly none: (name: string) => string;
}

/** The page of a person looks for these sentences among the changes of a quest, so word them only here. */
export const SERVICE_WORDS: Readonly<Record<Service, ServiceWords>> = {
  heal: {
    free: (name) => `${name} heals you for free.`,
    some: (name) => `${name} heals you for money.`,
    none: (name) => `${name} no longer heals you.`,
  },
  bed: {
    free: (name) => `${name} lets you sleep for free.`,
    some: (name) => `${name} rents you a bed.`,
    none: (name) => `${name} no longer has a bed for you.`,
  },
  shop: {
    free: (name) => `${name} trades with you.`,
    some: (name) => `${name} trades with you.`,
    none: (name) => `${name} no longer trades with you.`,
  },
  repair: {
    free: (name) => `${name} repairs your things.`,
    some: (name) => `${name} repairs your things.`,
    none: (name) => `${name} no longer repairs your things.`,
  },
  training: {
    free: (name) => `${name} trains you.`,
    some: (name) => `${name} trains you.`,
    none: (name) => `${name} no longer trains you.`,
  },
  travel: {
    free: (name) => `${name} takes you to other places.`,
    some: (name) => `${name} takes you to other places.`,
    none: (name) => `${name} no longer takes you anywhere.`,
  },
};
