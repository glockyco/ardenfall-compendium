import { character } from "#lib/build.ts";
import { groupOf } from "./groups.ts";
import { statViewOf } from "./stats.server.ts";

/** Every attribute and skill with what its numbers follow. The rows need no pictures and no places. */
export const views = () =>
  character.stats.map((stat) => {
    const { followers, locks, opening, checks, ware, pocket } = statViewOf(stat);
    return {
      stat,
      locks,
      ware,
      pocket,
      group: groupOf({ followers }),
      checks: checks.map(({ points, thing, links }) => ({ points, thing, links })),
      opening: opening.replace(/ So does .*$/, ""),
      followers: followers.map((each) => ({ ...each, look: undefined, way: [] })),
    };
  });
export type StatRow = ReturnType<typeof views>[number];
