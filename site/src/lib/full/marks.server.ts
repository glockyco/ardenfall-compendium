import type {
  Chance,
  Condition,
  ItemDocument,
  PlaceFind,
  Range,
  Spot,
} from "../../../../pipeline/src/publish/document.ts";
import { placeDocuments, places } from "./documents.server.ts";
import type { MarkRow, Region } from "./marks.ts";
import { giver, goTo, money, odds, worth, type Source } from "./sources.ts";

const range = ({ from, to }: Range) => (from === to ? `${from}` : `${from} to ${to}`);
const chance = (share: Chance) =>
  share.kind === "certain" ? [] : [`There ${odds(share.any)} of the time`];

const outdoors = (spots: readonly Spot[]) =>
  spots.filter(({ map }) => map === "world").map(({ x, z }): [number, number] => [x, z]);
/** The conditions as lines, and the doubt among them apart. */
function split(conditions: readonly Condition[]) {
  const doubt = conditions.find(({ kind }) => kind === "unconfirmed");
  return {
    lines: conditions.filter((condition) => condition !== doubt).map(({ text }) => text),
    ...(doubt ? { unconfirmed: doubt.text } : {}),
  };
}

/** How a player gets something that is worth the way. */
function foundAt({ kind, from, chance: share, amount, count }: PlaceFind): string {
  const many =
    count * amount.to > 1 ? `, ${range({ from: count * amount.from, to: count * amount.to })}` : "";
  const how = {
    lying: "Lies there",
    container: `In: ${from}`,
    body: `On: ${from}`,
    shop: `Sold by ${from}`,
    person: `Carried by ${from}`,
    creature: `Dropped by ${from}`,
    minko: `From ${from}`,
    plant: "Grows there",
    gift: `Gift from ${from}`,
    reward: `Reward from ${from}`,
    recipe: `${from}`,
    start: "Starting item",
  }[kind];
  return `${how}${share.kind === "certain" ? many : `, ${odds(share.any)}`}`;
}

/** Everything that the map can show, the kinds together. */
export function markRows(): MarkRow[] {
  const rows: MarkRow[] = [];
  const add = (row: MarkRow) => {
    if (row.spots.length > 0) rows.push(row);
  };
  for (const { name, address, isRegion, region, centre, unconfirmed } of places.outdoors)
    if (!isRegion)
      add({
        kind: "places",
        id: address,
        name,
        where: region ?? "",
        lines: [],
        spots: outdoors([centre]),
        ...(placeDocuments.get(address)?.type === "Town" ? { isTown: true } : {}),
        ...(unconfirmed ? { unconfirmed } : {}),
      });
  for (const { name, entrances, unconfirmed, address } of places.interiors)
    add({
      kind: "interiors",
      id: address,
      name,
      where: entrances[0]?.place ?? "",
      lines: [placeDocuments.get(address)?.access ?? ""].filter(Boolean),
      spots: outdoors(entrances.map(({ spot }) => spot)),
      ...(unconfirmed ? { unconfirmed } : {}),
    });
  for (const place of placeDocuments.values()) {
    const at = (where: string | null) => where ?? place.name;
    for (const { quest, from, where, spots, conditions } of place.quests) {
      const { lines, ...doubt } = split(conditions);
      add({
        kind: "quests",
        name: quest,
        where: at(where),
        lines: [...(from ? [`Starts with ${from}`] : []), ...lines],
        spots: outdoors(spots),
        ...doubt,
      });
    }
    for (const { merchant, where, sells, spots, conditions } of place.shops) {
      const { lines, ...doubt } = split(conditions);
      add({
        kind: "shops",
        name: merchant,
        where: at(where),
        lines: [...(sells.length > 0 ? [sells.join(", ")] : []), ...lines],
        spots: outdoors(spots),
        ...doubt,
      });
    }
    // A ride stands on the pages of both ends.
    const leaving = place.rides.filter(({ from }) => from.address === place.address);
    for (const [, rides] of Map.groupBy(leaving, ({ who, spot }) => `${who} ${spot.x} ${spot.z}`)) {
      const [first] = rides;
      const doubts = rides.map(({ unconfirmed }) => unconfirmed);
      add({
        kind: "travel",
        name: first!.who,
        where: first!.from.name,
        lines: rides.map(({ to, price }) => `${to.name}: ${price} ${money}`),
        spots: outdoors([first!.spot]),
        ...(doubts.every(Boolean) ? { unconfirmed: doubts[0]! } : {}),
      });
    }
    for (const kind of ["people", "creatures"] as const)
      for (const { name, where, spots, conditions, count, most, level, chance: share } of place[
        kind
      ]) {
        const { lines, ...doubt } = split(conditions);
        const each = most > spots.length ? [`${range({ from: count, to: most })} in all`] : [];
        add({
          kind,
          name,
          where: at(where),
          lines: [`Level ${range(level)}`, ...each, ...chance(share), ...lines],
          spots: outdoors(spots),
          ...doubt,
        });
      }
    for (const kind of ["finds", "plants"] as const)
      for (const find of place[kind]) {
        const { lines, ...doubt } = split(find.conditions);
        add({
          kind,
          name: find.version ? `${find.item.name} (${find.version})` : find.item.name,
          where: at(find.where),
          lines: [
            ...(kind === "finds" ? [foundAt(find)] : []),
            ...find.reasons.map(({ text }) => text),
            ...lines,
          ],
          spots: outdoors(find.spots),
          ...(find.item.address ? { href: `/items/${find.item.address}` } : {}),
          ...doubt,
        });
      }
    for (const kind of ["containers", "doors"] as const)
      for (const { name, where, spots, conditions } of place[kind]) {
        const { lines, ...doubt } = split(conditions);
        add({ kind, name, where: at(where), lines, spots: outdoors(spots), ...doubt });
      }
  }
  return rows;
}

/** The kind of mark that stands for the way to get something. */
const markOf: Record<Source["kind"], string> = {
  lying: "finds",
  container: "containers",
  body: "containers",
  shop: "shops",
  person: "people",
  creature: "creatures",
  minko: "people",
  plant: "plants",
  gift: "people",
  reward: "quests",
  recipe: "finds",
  start: "finds",
};

/** Every way to get an item that has a spot on the map. The best ones come first, as in its document. */
export function itemRows({ versions }: ItemDocument): MarkRow[] {
  return versions.flatMap(({ name, sources }) =>
    sources.flatMap((source): MarkRow[] => {
      const spots = goTo(source).map(({ x, z }): [number, number] => [x, z]);
      if (spots.length === 0) return [];
      const { lines, ...doubt } = split(source.conditions);
      const { value, note } = worth(source);
      const isInside = source.spots.some(({ map }) => map !== "world");
      // One thing that lies there needs no number.
      const amount =
        source.chance.kind !== "certain" || source.kind === "shop"
          ? [value]
          : value === "1"
            ? []
            : [`You get ${value}`];
      return [
        {
          kind: markOf[source.kind],
          // The list counts the spots.
          name: giver({ ...source, count: 1 }),
          where: source.place?.name ?? "",
          lines: [
            ...(versions.length > 1 ? [name] : []),
            ...amount,
            ...(note?.split("\n") ?? []),
            ...(isInside && source.place ? [`Inside ${source.place.name}`] : []),
            ...lines,
          ],
          spots,
          ...doubt,
        },
      ];
    }),
  );
}

export const regions = (): Region[] =>
  places.outdoors
    .filter(({ isRegion, unconfirmed }) => isRegion && !unconfirmed)
    .map(({ name, centre }) => ({ name, x: centre.x, y: centre.z }));
