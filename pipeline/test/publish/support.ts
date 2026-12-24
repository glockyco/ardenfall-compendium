import type {
  Action,
  Cell,
  Container,
  Dialogue,
  Door,
  Edge,
  Equipment,
  Lock,
  Node,
  Person,
  Place,
  PlacedItem,
  Portal,
  Position,
  Recipe,
  Ref,
  Reply,
  Snapshot,
  Spawner,
} from "../../../contract/generated/snapshot.ts";
import type { ItemDocument, PlaceDocument, Source } from "../../src/publish/document.ts";
import { internalText } from "../../src/publish/internal.ts";
import { publishItems, type PublishedItems } from "../../src/publish/items.ts";
import { publishPlaces, type PublishedPlaces } from "../../src/publish/places.ts";
import { indexSnapshot } from "../../src/snapshot/load.ts";
import {
  answer,
  balance,
  character,
  dialogue,
  facts,
  item,
  snapshotOf,
} from "../snapshot/support.ts";

// A world of its own: the village Westford around the origin, the hut behind a door there, and a cellar that
// no door leads to.

export const BALANCE = balance([
  // A new character barters with exactly 1, so a price is 2.5 times the value.
  { name: "RPGBalanceLegacy.autoSkillBase", values: [0] },
  { name: "RPGBalanceLegacy.autoSkillMult", values: [0] },
  { name: "RPGBalance.merchantSellValueMult", values: [2.5] },
  { name: "RPGBalance.barterAdd", values: [0.5] },
  { name: "RPGBalance.barterSkillMult", values: [0.25] },
  { name: "RPGBalance.barterSkillAttrScale", values: [0] },
  { name: "RPGBalance.barterAttrMult", values: [0.05] },
  { name: "RPGBalance.levelCap", values: [30] },
]);

function cell(id: string, map: string, name: string | null): Cell {
  return {
    id,
    map: { kind: "map", id: map },
    gridX: 0,
    gridY: 0,
    name,
    level: 1,
    region: null,
    crimeRegion: null,
    inBuild: true,
  };
}

export function at(x = 0, z = 0, cellId: "field" | "hut" | "cellar" = "field"): Position {
  const map = cellId === "field" ? "outside" : "inside";
  return { map: { kind: "map", id: map }, cell: { kind: "cell", id: cellId }, x, y: 0, z };
}

const GRID = { cellSize: 1, gridOffsetX: 0, gridOffsetY: 0, gridWidth: 1, gridHeight: 1 };

const WORLD: Partial<Snapshot> = {
  balance: BALANCE,
  characters: [character("someone")],
  maps: [
    { id: "outside", doorName: "Outside", ...GRID },
    { id: "inside", doorName: null, ...GRID },
  ],
  cells: [
    cell("field", "outside", null),
    cell("hut", "inside", "Old Hut"),
    cell("cellar", "inside", "Lost Cellar"),
  ],
  doors: [
    door("gate", { portal: { kind: "portal", id: "in" } }),
    door("hatch", { portal: { kind: "portal", id: "out" } }),
  ],
  portals: [
    { id: "in", position: at(10, 0), leadsTo: { kind: "portal", id: "out" } },
    { id: "out", position: at(0, 0, "hut"), leadsTo: { kind: "portal", id: "in" } },
  ],
  places: [village("Westford")],
};

export function publish(members: Partial<Snapshot>): PublishedItems {
  return publishItems(indexSnapshot(snapshotOf({ ...WORLD, ...members })));
}

export function publishedPlaces(members: Partial<Snapshot>): PublishedPlaces {
  const { context, documents } = publish(members);
  return publishPlaces(context, documents);
}

export function placePage(members: Partial<Snapshot>, address: string): PlaceDocument {
  const { documents } = publishedPlaces(members);
  const found = documents.find((document) => document.address === address);
  if (found === undefined) {
    const known = documents.map((document) => document.address).join(", ");
    throw new Error(`No place has the address ${address}. There are ${known}.`);
  }
  return found;
}

/** The problems that would keep the documents from being written. */
export function problemsOf(
  members: Partial<Snapshot>,
  change: (documents: readonly ItemDocument[]) => readonly ItemDocument[] = (same) => same,
): string[] {
  const loaded = indexSnapshot(snapshotOf({ ...WORLD, ...members }));
  const { context, documents } = publishItems(loaded);
  const places = publishPlaces(context, documents);
  return internalText(loaded, change(documents), places.documents);
}

export function page({ documents }: PublishedItems, address: string): ItemDocument {
  const found = documents.find((document) => document.address === address);
  if (found === undefined) {
    const known = documents.map((document) => document.address).join(", ");
    throw new Error(`No page has the address ${address}. There are ${known}.`);
  }
  return found;
}

/** The sources of the only version of a page. */
export function sourcesOf(published: PublishedItems, address: string): readonly Source[] {
  const [version, ...others] = page(published, address).versions;
  if (version === undefined || others.length > 0) throw new Error(`${address} has versions.`);
  return version.sources;
}

export function texts({ conditions }: Source): string[] {
  return conditions.map(({ text }) => text);
}

export const count = (ref: Ref, times = 1) => ({ ref, count: times });

export function placed(itemId: string, members: Partial<PlacedItem> = {}): PlacedItem {
  return {
    id: `placed ${itemId} ${JSON.stringify(members)}`,
    hasSavedId: true,
    position: at(),
    presentAtStart: true,
    item: { kind: "item", id: itemId },
    droppedBy: null,
    count: 1,
    durability: null,
    owners: [],
    ...members,
  };
}

export function container(id: string, members: Partial<Container> = {}): Container {
  return {
    id,
    hasSavedId: true,
    gameClass: "SomeContainer",
    position: at(),
    presentAtStart: true,
    name: "Barrel",
    openText: null,
    level: { fromArea: true, offset: 0, fixed: null },
    lock: null,
    lootLists: [],
    items: [],
    body: null,
    shop: null,
    owners: [],
    ...members,
  };
}

/** A place on the map, 100 metres wide, that is named like its id. */
export function village(name: string, x = 0, members: Partial<Place> = {}): Place {
  return {
    id: name,
    name,
    placeType: "City",
    shownOnMap: true,
    announcedOnEntry: true,
    icon: null,
    position: { ...at(x), z: 0 },
    travelPosition: null,
    volumes: [{ centerX: x, centerY: 0, centerZ: 0, sizeX: 100, sizeY: 100, sizeZ: 100 }],
    ...members,
  };
}

export function door(id: string, members: Partial<Door> = {}): Door {
  return {
    id,
    hasSavedId: true,
    position: at(),
    presentAtStart: true,
    name: "Door",
    lock: lock({ state: "Unlocked" }),
    lockedDuring: null,
    opensFromInside: false,
    portal: null,
    owners: [],
    ...members,
  };
}

export function portal(id: string, position: Position, leadsTo: string | null): Portal {
  return { id, position, leadsTo: leadsTo === null ? null : { kind: "portal", id: leadsTo } };
}

export function lock(members: Partial<Lock> = {}): Lock {
  return {
    state: "PlayerLocked",
    level: "Hard",
    levelName: "Hard",
    canBePicked: true,
    label: null,
    keys: [],
    dialogue: null,
    ...members,
  };
}

export function person(id: string, name: string, members: Partial<Person["facts"]> = {}): Person {
  return {
    id,
    character: { kind: "character", id: "someone" },
    facts: facts({ name, humanoid: true, canBePickpocketed: true, ...members }),
    position: at(),
    outfit: null,
    carries: [],
  };
}

export function spawner(id: string, members: Partial<Spawner> = {}): Spawner {
  return {
    id,
    hasSavedId: true,
    gameClass: "SomeSpawner",
    position: at(),
    presentAtStart: true,
    level: { fromArea: true, offset: 0, fixed: null },
    stages: [],
    respawns: [],
    respawnTime: null,
    additions: null,
    carries: null,
    ...members,
  };
}

export function action(kind: Action["kind"], members: Partial<Action> = {}): Action {
  return {
    kind,
    who: null,
    towards: null,
    subjects: [],
    questPart: null,
    amount: null,
    value: null,
    name: null,
    operation: null,
    from: null,
    effect: null,
    gameClass: "SomeNode",
    ...members,
  };
}

export const PLAYER: Action["who"] = {
  role: "player",
  ref: null,
  quest: null,
  questObject: null,
  name: null,
};

export function reply(port: string, members: Partial<Reply> = {}): Reply {
  return {
    port,
    text: "Yes",
    condition: null,
    check: null,
    checkIsSilent: false,
    failurePort: null,
    failureText: null,
    reputationOnFailure: null,
    actions: [],
    ...members,
  };
}

/** A conversation of nodes that are numbered from 1. The first one starts it. */
export function talk(
  id: string,
  nodes: readonly Partial<Node>[],
  edges: readonly Edge[] = [],
  members: Partial<Dialogue> = {},
): Dialogue {
  const plain = dialogue(id, "choice");
  const [first] = plain.graph.nodes;
  if (first === undefined) throw new Error("A conversation needs a node.");
  return {
    ...plain,
    ...members,
    graph: {
      nodes: nodes.map((node, position) => ({
        ...first,
        id: position + 1,
        entry: position === 0,
        ...node,
      })),
      edges,
      variables: [],
    },
  };
}

export function equipment(members: Partial<Equipment> = {}): Equipment {
  return {
    slots: ["Weapon"],
    usesAllSlots: false,
    twoHanded: false,
    skill: null,
    minimumSkill: null,
    durability: null,
    enchantments: [],
    builtInEnchantments: [],
    enchantedCost: 0,
    ...members,
  };
}

export function recipeFor(
  id: string,
  name: string,
  productId: string,
  members: Partial<Recipe> = {},
): Recipe {
  return {
    id,
    assetName: id,
    name,
    description: null,
    tab: "Food",
    minimumSkill: null,
    products: [{ item: { kind: "item", id: productId }, minimumSkill: null }],
    ingredients: [],
    knownAtStart: false,
    ...members,
  };
}

/** A potion that drinks and tells its strength in the tooltip. */
export function potion(id: string, name: string, effect: string) {
  return {
    row: item(id, {
      name,
      gameClass: "PotionItemData",
      potion: { drinkable: true, effects: [], radius: 0, element: null },
    }),
    tooltip: answer({ kind: "item", id }, "tooltip", [], [`<b>On Drink:</b> ${effect}`]),
  };
}
