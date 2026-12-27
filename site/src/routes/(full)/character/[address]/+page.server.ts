import { error } from "@sveltejs/kit";
import { character } from "#lib/build.ts";
import { linked } from "#lib/full/links.ts";
import { and } from "#lib/full/words.ts";
import { derivedOf, movementOf } from "#lib/full/character/changes.ts";
import { lockChance } from "../../../../../../pipeline/src/rules/scaling.ts";
import { beginOf, riseOf } from "#lib/full/character/creation.server.ts";
import { statViewOf } from "#lib/full/character/stats.server.ts";

export const entries = () => character.stats.map(({ address }) => ({ address }));

export const load = ({ params: { address } }: { params: { address: string } }) => {
  const stat = character.stats.find((each) => each.address === address);
  if (!stat) error(404, `there is no attribute or skill "${address}"`);
  const view = statViewOf(stat);
  const own = derivedOf(stat, character);
  const { locks } = view;
  const { start } = character.stats.find(({ id }) => id === character.locks.skill) ?? stat;
  const [first] = locks.flatMap((level) => {
    const { shown, real } = lockChance(character.locks, level, Math.max(start, level.from.skill), 0); // prettier-ignore
    return shown < real ? [[shown, real].map((chance) => `${Math.round(chance * 100)}%`)] : [];
  });
  const moves = movementOf(stat, character).map(({ name }, at) =>
    at === 0 ? name : name.toLowerCase(),
  );
  const notes = [
    ...(own.length > 0 ? [`${and(own.map(({ name }) => name))} at level 1.`] : []),
    ...(first
      ? [
          `The chance that the game shows you is too low. It says ${first[0]} where the real one is ${first[1]}.`,
        ]
      : []),
    ...(locks.length > 0 ? ["Every failed attempt breaks a lockpick."] : []),
    ...(view.pocket
      ? [
          `The last column is your chance to pickpocket ${view.pocket.name} from ${view.pocket.from}.`,
        ]
      : []),
    ...(view.ware
      ? [
          `Prices in Diyuul for the ${view.ware.name}, which ${view.ware.from} always sells. Your reputation changes them too.`,
        ]
      : []),
    ...(moves.length > 0 ? [`${and(moves)} compared to a new character.`] : []),
  ];
  return {
    ...view,
    note:
      notes.length > 0
        ? linked(
            notes.join(" "),
            [view.pocket, view.ware]
              .flatMap(
                (each) =>
              each ? [{ name: each.name, href: each.href ?? "" }, { name: each.from, href: each.owner }] : [], // prettier-ignore
              )
              .filter(({ href }) => href),
          )
        : null,
    rises: stat.isAttribute ? [riseOf(stat)] : [beginOf(stat), riseOf(stat)],
    credit: "Icons are from the game.",
  };
};
