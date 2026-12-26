import { creation, rowOf } from "#lib/full/character/creation.server.ts";

export const load = () => ({
  picks: creation.picks,
  traits: creation.traits.map(({ rewards, ...trait }) => ({
    ...trait,
    rewards: rewards.map(rowOf),
  })),
  credit: "Icons are from the game.",
});
