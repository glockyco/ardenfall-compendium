import type { CurveName } from "../../../../../pipeline/src/rules/scaling.ts";
import type { StatView } from "./stats.server.ts";

const GROUPS: readonly { title: string; curves: readonly CurveName[] }[] = [
  { title: "Weapons", curves: ["melee", "bow", "thrown"] },
  { title: "Armor", curves: ["armor", "magicArmor"] },
  { title: "Magic", curves: ["slate", "spell"] },
];
/** What most of the things ask for that follow a skill. Potions, prices and locks have one skill each. */
export function groupOf({ followers }: Pick<StatView, "followers">): string {
  const counted = GROUPS.map(({ title, curves }) => ({
    title,
    count: followers.filter(({ scale: { curve } }) => curves.includes(curve)).length,
  }));
  const most = counted.reduce((best, each) => (each.count > best.count ? each : best));
  return most.count > followers.length / 2 ? most.title : OTHERS;
}
const OTHERS = "Other skills";
export const groupTitles: readonly string[] = [...GROUPS.map(({ title }) => title), OTHERS];
