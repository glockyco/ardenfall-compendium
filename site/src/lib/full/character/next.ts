import type { Scale, Share } from "../../../../../pipeline/src/rules/scaling.ts";
import { reached } from "./steps.ts";
import { and } from "../words.ts";
import { type Change, examplesOf } from "./changes.ts";
import type { StatView } from "./stats.server.ts";

/** The items that such a step can name. */
export const gearIn = (followers: StatView["followers"]) =>
  followers.map(({ name, address }) => ({ name, href: `/items/${address}` }));

/** The next step that is worth something to the reader, such as "At 10, you do 33 damage with the Shell Katana instead of 16". */
export function nextOf(
  { stat, followers, locks }: Pick<StatView, "stat" | "followers" | "locks">,
  changes: readonly Change[],
  now: number,
  shareAt: (scale: Scale, points: number) => Share,
): string | null {
  if (now >= stat.most) return null;
  if (stat.isAttribute) {
    const point = now + 1;
    const more = changes.filter(({ says, at }) => says && at(point) !== at(now));
    // One weapon is enough, because the table has the others.
    const first = more.findIndex(({ isGear }) => isGear);
    const said = more.filter(({ isGear }, at) => !isGear || at === first);
    return said.length === 0
      ? null
      : `At ${point}, ${and(
          said.map(({ says, at }, place) => {
            const text = `${says!(at(point))} instead of ${at(now)}`;
            return place === 0 ? text : text.replace(/^you /, "");
          }),
        )}.`;
  }
  if (locks.length > 0) {
    // The nearest point where a kind of lock begins to open, or where it always does.
    const steps = locks.flatMap(({ name, from, to }) => [
      {
        points: from.skill,
        isFirst: true,
        text: (chance: string) => `you can pick ${name} locks with a ${chance} chance`,
        name,
      },
      {
        points: to.skill + 1,
        isFirst: false,
        text: () => `every ${name} lock opens on the first try`,
        name,
      },
    ]);
    const [step] = steps.filter(({ points, name, isFirst }) => points > now && points <= stat.most && !(isFirst && changes.find((each) => each.name === name)?.at(now) !== "0%")).toSorted((a, b) => a.points - b.points); // prettier-ignore
    if (!step) return null;
    const chance = changes.find(({ name }) => name === step.name)!.at(step.points);
    return `At ${step.points}, ${step.text(chance)}.`;
  }
  const higher = followers.filter(({ minimum }) => minimum > now);
  if (higher.length === 0) return null;
  const level = Math.min(...higher.map(({ minimum }) => minimum));
  const own = higher.filter(({ minimum }) => minimum === level);
  const [strongest] = examplesOf(stat, own);
  if (!strongest) {
    if (own.some(({ isRequired }) => isRequired)) {
      const names = own.length <= 3 ? and(own.map(({ name }) => name)) : `${own.length === higher.length ? "all" : "more"} ${own[0]!.kind}`; // prettier-ignore
      return `At ${level}, you can use ${names}.`;
    }
    const change = changes.find(({ says, at }) => says && at(level) !== at(now));
    return change ? `At ${level}, ${change.says!(change.at(level))} instead of ${change.at(now).replace(" s", "")}.` : null; // prettier-ignore
  }
  const at = (points: number) => reached(strongest.number!, strongest.scale, (one) => shareAt(one, points)); // prettier-ignore
  const does = strongest.isWeapon ? `do ${at(level)} damage with` : `get ${at(level)} armor from`;
  const others = own.filter((each) => each !== strongest);
  const also = others.length === 0 ? "" : ` You also need ${level} for ${others.length > 3 ? `${others.length} other ${strongest.kind}` : and(others.map(({ name }) => name))}.`; // prettier-ignore
  return `At ${level}, you ${does} the ${strongest.name} instead of ${at(now)}.${also}`;
}
