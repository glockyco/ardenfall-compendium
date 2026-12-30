import { game } from "#lib/build.ts";
import { grouped } from "../../../../pipeline/src/publish/numbers.ts";
import { guidePath } from "#lib/site.ts";
import { endings } from "../guide/places.ts";
import { factions, people, quests, standings } from "./documents.server.ts";
import { factionAt, factionList, reachOf } from "./factions.server.ts";
import { opinions } from "./opinion.server.ts";
import { namedPhoto } from "./photos.server.ts";
import { linked, type Piece } from "./links.ts";
import { servicesOf } from "./services.server.ts";
import { standingReach } from "./standingreach.ts";
import { lower } from "./words.ts";

/** Every choice in a quest with what comes of it. */
const options = [...quests.values()].flatMap(({ steps }) => steps.flatMap(({ choice }) => choice?.options ?? [])); // prettier-ignore
/** The points of each ending, by its name. */
function byEnding(faction: string): { name: string; href: string; points: string }[] {
  return endings.map(([deed, name, id]) => {
    const own = options.find(({ ways }) => ways.some(({ label }) => label.includes(deed)));
    const points = own?.rewards.flatMap(({ standing }) => (standing?.faction === faction ? standing.by : []))[0]; // prettier-ignore
    if (points === undefined) throw new Error(`nobody knows what "${name}" does to the reputation`);
    return { name, href: `${guidePath}#${id}`, points: `${points > 0 ? "+" : "-"}${grouped(Math.abs(points))}` }; // prettier-ignore
  });
}

/** The only faction of the game, for the page of all of them. Undefined when there are several. */
export function onlyFaction() {
  const [faction, ...others] = [...factions.values()];
  if (!faction || others.length > 0) return undefined;
  const { raises, lowers, icon, members: all, merchants } = factionAt(faction.address, "Depends on the ending."); // prettier-ignore
  const { steps, start } = factionList(merchants);
  const members = faction.members.flatMap(({ address }) => people.get(address) ?? []);
  /** What someone does from a step on, which the prices don't tell. */
  const does = (step: string): Piece[][] =>
    members.flatMap((person) =>
      person.services.flatMap(
        ({ from, price }, at) =>
        from === step ? [linked(`${person.name} ${lower(servicesOf(person)[at]!.title)} for ${price} Diyuul`, [{ name: person.name, href: `/people/${person.address}` }])] : [], // prettier-ignore
      ),
    );
  const { best, worst } = standingReach(faction, options);
  /** What a step does, as long as a player can get there and still meets someone. */
  const texts = ({ name, texts: own }: (typeof steps)[number], at: number): Piece[][] => {
    const { edge } = standings.steps[at]!;
    if (edge > best) return [[{ text: `You can't reach this in ${game}.` }]];
    return edge < worst ? [] : [...own, ...does(name)];
  };
  const quest = [...quests.values()].find(({ address }) => guidePath.endsWith(`/${address}`))!;
  return {
    name: faction.name,
    home: faction.home && { name: faction.home.name, href: `/places/${faction.home.address}` },
    icon,
    members: all,
    // The page of the village shows it by day, and the page of Iago the campfire.
    scene: {
      picture: namedPhoto("places/bisawa/dusk"),
      place: "Bisawa at dusk, seen from the water",
    },
    start,
    opinions: opinions(),
    steps: steps.map((step, at) => ({ ...step, texts: texts(step, at) })),
    /** The endings of one quest stand one by one, and every other change is a row. */
    quest: { name: quest.name, href: guidePath, endings: byEnding(faction.name) },
    changes: [...raises, ...lowers].filter(({ name }) => name !== quest.name),
    /** How far all quests together bring a player. */
    reach: reachOf(faction),
  };
}
export type OneFaction = NonNullable<ReturnType<typeof onlyFaction>>;
