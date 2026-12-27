import { grouped } from "../../../../pipeline/src/publish/numbers.ts";
import { guidePath } from "#lib/site.ts";
import { endings } from "../guide/places.ts";
import { factions, people, standings } from "./documents.server.ts";
import { type Change, factionAt, factionList } from "./factions.server.ts";
import { namedPhoto } from "./photos.server.ts";
import { linked, type Piece, textOf } from "./links.ts";
import { quests } from "./documents.server.ts";
import { servicesOf } from "./services.server.ts";
import { and, lower } from "./words.ts";

/** The points of each ending, by its name. */
function byEnding(faction: string): { name: string; href: string; step: string; points: string }[] {
  const options = [...quests.values()].flatMap(({ steps }) => steps.flatMap(({ choice }) => choice?.options ?? [])); // prettier-ignore
  return endings.map(([deed, name, id]) => {
    const own = options.find(({ ways }) => ways.some(({ label }) => label.includes(deed)));
    const text = own?.rewards.find(({ text }) =>
      text.endsWith(` reputation with ${faction}`),
    )?.text;
    if (!text) throw new Error(`nobody knows what "${name}" does to the reputation`);
    const points = Number(text.split(" ")[0]!.replace(",", ""));
    const step = standings.steps.findLast(({ from }) => from === null || from <= points)!;
    return { name, href: `${guidePath}#${id}`, step: step.name, points: `${points > 0 ? "+" : "-"}${grouped(Math.abs(points))}` }; // prettier-ignore
  });
}

/** The list of endings below says which of them does what. */
const byItsEnding = (change: Change): Change => ({
  ...change,
  lines: change.lines.map((line) => (textOf(line).startsWith("Depends on") ? [{ text: "Depends on the ending." }] : line)), // prettier-ignore
});

/** The only faction of the game, for the page of all of them. Undefined when there are several. */
export function onlyFaction() {
  const [faction, ...others] = [...factions.values()];
  if (!faction || others.length > 0) return undefined;
  const { steps, start, clothes } = factionList();
  const { raises, lowers, icon, members: all, merchants } = factionAt(faction.address);
  const members = faction.members.flatMap(({ address }) => people.get(address) ?? []);
  /** What someone does from a step on, which the prices don't tell. */
  const does = (step: string): Piece[][] =>
    members.flatMap((person) =>
      person.services.flatMap(
        ({ from, price }, at) =>
        from === step ? [linked(`${person.name} ${lower(servicesOf(person)[at]!.title)} for ${price} Diyuul`, [{ name: person.name, href: `/people/${person.address}` }])] : [], // prettier-ignore
      ),
    );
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
    clothes,
    steps: steps.map((step) => ({
      ...step,
      texts: [...step.texts.map((pieces) => linked(textOf(pieces).replace(/ prices$/, ` prices from ${and(faction.traders.map(({ name }) => name))}`), merchants)), ...does(step.name)], // prettier-ignore
    })),
    raises: raises.map(byItsEnding),
    lowers: lowers.map(byItsEnding),
    endings: byEnding(faction.name),
  };
}
export type OneFaction = NonNullable<ReturnType<typeof onlyFaction>>;
