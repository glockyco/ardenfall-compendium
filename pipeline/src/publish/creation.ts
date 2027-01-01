import type { CreationDocument, Reward } from "./document.ts";
import { ORDER, rewardsOf } from "./rewards.ts";
import { lastingIn } from "./lasting.ts";
import { risesOf, turnsOf } from "../rules/levels.ts";
import { otherNamesOf } from "./races.ts";
import type { Published } from "./site.ts";
import { shownText, slug } from "./text.ts";

export function publishCreation(site: Published): CreationDocument {
  const { snapshot, rows } = site.items.context.loaded;
  const { characterCreation: creation } = snapshot.balance;
  const text = (value: string | null, what: string): string => {
    const shown = shownText(value);
    if (shown === null) throw new Error(`The export has no name for ${what}.`);
    return shown;
  };
  const rewards = rewardsOf(site);
  const statOf = (id: string) => rows.stat.get(id)?.gameId ?? id;
  return {
    picks: creation.traits,
    majorSkills: creation.majorSkills,
    attributeBase: creation.attributeBase,
    attributePoints: creation.attributePoints,
    traits: creation.traitChoices
      .map(({ id }) => {
        const trait = rows.trait.get(id);
        if (trait === undefined) throw new Error(`The export has no trait ${id}.`);
        const name = text(trait.name, `the trait ${id}`);
        return {
          name,
          address: slug(name),
          description: ended(text(trait.description, `the description of ${name}`)),
          icon: trait.icon,
          needs: trait.requirement?.stat
            ? { stat: statOf(trait.requirement.stat.id), points: trait.requirement.minimum }
            : null,
          rewards: rewards.of([name]),
        };
      })
      .toSorted((a, b) => rank(a.rewards) - rank(b.rewards) || a.name.localeCompare(b.name, "en")),
    races: snapshot.playableRaces.map((race) => {
      const name = text(race.name, `the race ${race.id}`);
      const called = otherNamesOf(site.items.context.loaded, race);
      return {
        name,
        called,
        address: slug(name),
        description: ended(
          text(race.description, `the description of ${name}`).replace(/[{}]/g, ""),
        ),
        skills: race.skillModifiers.map(({ stat, value }) => ({
          stat: statOf(stat.id),
          points: value,
        })),
        rewards: rewards.of([name, ...called]),
      };
    }),
    levelPoints: snapshot.levelPoints.map(({ isAttribute, points }) => ({
      isAttribute,
      ...turnsOf(isAttribute),
      points,
      most: isAttribute ? null : risesOf(snapshot.balance),
    })),
    openings: rewards.openings,
    lasting: lastingIn(site.items.context),
  };
}
const ended = (said: string) => (/[.!?]$/.test(said) ? said : `${said}.`);
const rank = ([best]: readonly Reward[]) => (best ? ORDER.indexOf(best.kind) : ORDER.length);
