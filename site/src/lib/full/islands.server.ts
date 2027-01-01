// The page of all floating islands: how to get up to each and what is there.
import { itemUrl } from "./itemlinks.server.ts";
import { lookOf } from "./cast.server.ts";
import { names, obtainable, placeDocuments } from "./documents.server.ts";
import { piecesOf } from "./guidetext.server.ts";
import { islandNames, islandsOf, islandsText } from "./islandnames.server.ts";
import { linked, type Piece } from "./links.ts";
import { islandId, islandsPath, islandTitle } from "./placelinks.ts";
import { rowsOnIsland } from "./places.server.ts";
import { photoAt } from "./questguides.server.ts";
import type { Row } from "./rows.ts";
import { range } from "./sources.ts";
import { and, lower } from "./words.ts";

/** What surely is on an island: what lies there, and what each container holds. */
const certain = new Map<
  string,
  { name: string; address: string; type: string; href: string; kind: string; amount: string; spots: Row["spots"] }[] // prettier-ignore
>();
const wanted = new Set(islandNames);
for (const { address, type, versions } of obtainable.items)
  for (const { name, sources } of versions)
    for (const { kind, place, chance, amount, spots } of sources) {
      if (!place || !wanted.has(place.name) || chance.kind !== "certain") continue;
      const own = certain.get(place.name) ?? [];
      own.push({ name, address, type, href: itemUrl({ name, address }), kind, amount: amount.to > 1 ? ` (${range(amount)})` : "", spots: [...spots] }); // prettier-ignore
      certain.set(place.name, own);
    }

/** Names the sure contents of a chest, because they are why a player goes there. Not every chest of a row holds the same. */
function withContents(row: Row, island: string): Row {
  if (row.kind !== "containers") return row;
  const held = (certain.get(island) ?? []).flatMap((one) => {
    const many = row.spots.filter((at) => one.spots.some(({ x, y, z }) => x === at.x && y === at.y && z === at.z)).length; // prettier-ignore
    return /^(?:container|body)$/.test(one.kind) && many > 0 ? [{ ...one, many }] : [];
  });
  const lines = [...Map.groupBy(held, ({ many }) => many)]
    .toSorted(([a], [b]) => b - a)
    .map(([many, own]) => {
      const who = many === row.spots.length ? "Contains" : many === 1 ? "One contains" : `${many} contain`; // prettier-ignore
      return linked(
        `${who} ${and(own.map(({ name, amount }) => `${name}${amount}`))}.`,
        own.map(({ name, href }) => ({ name, href })),
      );
    });
  return { ...row, lines: [...lines, ...row.lines] };
}

function rowsOf(island: string): Row[] {
  const place = [...placeDocuments.values()].find((each) => islandsOf(each).includes(island))!;
  const rows = rowsOnIsland(place, island).map((row) => withContents(row, island));
  const said = new Set(rows.map(({ href }) => href));
  const lying = (certain.get(island) ?? [])
    .filter(({ kind, href }) => kind === "lying" && !said.has(href))
    .map(({ name, address, type, href, spots }, at): Row => {
      const look = lookOf(address);
      return { id: `${islandId(island)}-lying-${at}`, kind: "finds", name, href, ...(look ? { look } : {}), lines: [[{ text: type }]], spots }; // prettier-ignore
    });
  return [...lying, ...rows];
}

const middleOf = (rows: readonly Row[]) => {
  const spots = rows.flatMap((row) => row.spots);
  const mean = (all: number[]) => all.reduce((sum, one) => sum + one, 0) / all.length;
  return { x: mean(spots.map(({ x }) => x)), y: mean(spots.map(({ y }) => y)), z: mean(spots.map(({ z }) => z)) }; // prettier-ignore
};

export function islandsPage() {
  if (!islandsText) throw new Error("the documents hold no text about the floating islands");
  const { name, guide } = islandsText;
  const [intro, ...down] = guide.intro.map(piecesOf);
  const islands = islandNames.map((island) => {
    const step = guide.steps.find(({ title }) => title?.text === island);
    const rows = rowsOf(island);
    return {
      id: islandId(island),
      title: islandTitle(island),
      at: step ? guide.steps.indexOf(step) : guide.steps.length,
      way: step ? step.texts.map(piecesOf) : undefined,
      starts: step ? [...step.spots] : [],
      middle: middleOf(rows),
      rows,
    };
  });
  const [first] = islands.toSorted((a, b) => a.at - b.at);
  const away = ({ middle }: (typeof islands)[number]) =>
    Math.hypot(middle.x - first!.middle.x, middle.z - first!.middle.z);
  const sorted = islands.toSorted((a, b) => a.at - b.at || away(a) - away(b));
  const isKnown = ({ way }: (typeof islands)[number]) => way !== undefined;
  return {
    name,
    picture: guide.banner ? photoAt("floating-islands", guide.banner) : undefined,
    intro: intro ?? [],
    down,
    ways: sorted.filter(isKnown).map(({ id, title, starts }): Row => ({
      id: `way-${id}`,
      kind: "travel",
      name: title,
      href: `#${id}`,
      label: `Way to the island ${lower(title)}`,
      lines: [],
      spots: starts,
    })),
    /** The marks that name the islands on the map. */
    marks: sorted.map(({ id, title, middle }): Row => ({
      id: `island-${id}`,
      kind: "places",
      name: title,
      href: `#${id}`,
      label: title,
      lines: [],
      spots: [middle],
    })),
    known: sorted.filter(isKnown),
    unknown: sorted.filter((each) => !isKnown(each)),
    names,
  };
}
export type IslandsPage = ReturnType<typeof islandsPage>;

/** The floating islands around a place, for a sentence on its page with a link to each. */
export function islandsNear(address: string): Piece[] {
  const own = islandsOf(placeDocuments.get(address)!);
  if (own.length === 0) return [];
  const sides = own.map((island) => ({ name: lower(islandTitle(island)).split(" of ")[0]!, href: `${islandsPath}#${islandId(island)}` })); // prettier-ignore
  const around = islandTitle(own[0]!).split(" of ").slice(1).join(" of ");
  return linked(
    `${own.length === 1 ? "There is a floating island" : "There are floating islands"} ${and(sides.map(({ name }) => name))} of ${around}.`, // prettier-ignore
    sides,
  );
}
