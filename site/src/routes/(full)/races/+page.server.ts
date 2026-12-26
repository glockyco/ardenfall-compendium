import { creation, rowOf } from "#lib/full/character/creation.server.ts";
import type { Photo } from "#lib/full/photos.ts";
import { photosOf } from "#lib/full/photos.server.ts";

/** A woman and a man as the character creation makes them. */
function figuresOf(address: string): Photo[] {
  return ["woman", "man"].map((who) => {
    const { cutout } = photosOf("race", `${address}-${who}`);
    if (!cutout) throw new Error(`there is no picture of a ${who} of the race ${address}`);
    return cutout;
  });
}

export const load = () => ({
  races: creation.races.map(({ rewards, ...race }) => ({
    ...race,
    figures: figuresOf(race.address),
    rewards: rewards.map(rowOf),
  })),
});
