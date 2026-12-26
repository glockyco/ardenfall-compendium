import { character } from "#lib/build.ts";
import { statViewOf } from "#lib/full/character/stats.server.ts";

export const load = () => ({
  opening:
    "Set your attributes and skills, and every item and spell shows the numbers for your character.",
  views: character.stats.map((stat) => {
    const { followers, locks, opening } = statViewOf(stat);
    // The rows say what the next step brings, which takes no pictures and no places.
    return {
      stat,
      locks,
      opening: opening.replace(/ So does .*$/, ""),
      followers: followers.map((each) => ({ ...each, look: undefined, way: "" })),
    };
  }),
  credit: "Icons are from the game.",
});
