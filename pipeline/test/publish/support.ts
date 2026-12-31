import { Wording } from "../../src/publish/wording.ts";
import type { GameRules } from "../../src/rules/game.ts";
import type {
  Action,
  Cell,
  Check,
  Container,
  Dialogue,
  Door,
  Edge,
  Effect,
  Encounter,
  EncounterCharacter,
  Equipment,
  Item,
  Lock,
  Node,
  Person,
  Place,
  PlacedItem,
  Portal,
  Position,
  Quest,
  QuestPart,
  Recipe,
  Ref,
  Reply,
  Snapshot,
  Spawner,
  Switch,
} from "../../../contract/generated/snapshot.ts";
import type { ItemDocument, PlaceDocument, Source } from "../../src/publish/document.ts";
import { publishItems, type PublishedItems } from "../../src/publish/items.ts";
import { publishPlaces, type PublishedPlaces } from "../../src/publish/places.ts";
import { publishSite, type Published } from "../../src/publish/site.ts";
import { NO_PLAYS } from "../../src/reach/plays.ts";
import { refusals } from "../../src/publish/refusals.ts";
import { indexSnapshot, type LoadedSnapshot } from "../../src/snapshot/load.ts";
import {
  answer,
  balance,
  character,
  dialogue,
  faction,
  facts,
  floors,
  item,
  quest,
  snapshotOf,
} from "../snapshot/support.ts";

// A world of its own: the village Westford around the origin, where a new character starts, the hut behind a
// door there, and a cellar that no door leads to. The ground outside is one wide field.

export const BALANCE = balance([
  // A new character barters with exactly 1, so a price is 2.5 times the value.
  { name: "RPGBalanceLegacy.autoSkillBase", values: [0] },
  { name: "RPGBalanceLegacy.autoSkillMult", values: [0] },
  { name: "RPGBalanceLegacy.charismaRelationshipModifier", values: [20] },
  { name: "RPGBalance.merchantSellValueMult", values: [2.5] },
  { name: "RPGBalance.merchantBuyValueMult", values: [0.25] },
  { name: "RPGBalance.merchantUnsupportedBuyMult", values: [0.5] },
  { name: "RPGBalance.barterAdd", values: [0.5] },
  { name: "RPGBalance.barterSkillMult", values: [0.25] },
  { name: "RPGBalance.barterSkillAttrScale", values: [0] },
  { name: "RPGBalance.barterAttrMult", values: [0.05] },
  { name: "RPGBalance.merchantReputationModifierPositive", values: [0.5] },
  { name: "RPGBalance.merchantReputationModifierNegative", values: [0.8] },
  { name: "RPGBalance.merchantReputationMin", values: [0.5] },
  { name: "RPGBalanceLegacy.killTimerAmountIdle", values: [-0.25] },
  { name: "RPGBalanceLegacy.killTimerAmountCombat", values: [-1] },
  { name: "RPGBalanceLegacy.killTimerAmountHit", values: [-2] },
  { name: "RPGBalance.merchantReputationMax", values: [1.5] },
  { name: "RPGBalance.levelCap", values: [30] },
  { name: "RPGBalance.skillLevelCap", values: [100] },
  { name: "RPGBalance.spellLevelAttrMult", values: [0.5, 1.5] },
  { name: "RPGBalance.spellLevelSkillMult", values: [0.5, 1.5] },
  { name: "RPGBalance.maxDamageThresholdMult", values: [0.2] },
  { name: "RPGBalance.simpleDamageNpcVsNpcMult", values: [3] },
  // A new character makes half of a potion and of an enchantment here.
  { name: "RPGBalance.potionLevelSkillMult", values: [0.495, 0.995] },
  { name: "RPGBalance.potionLevelMinimumSkillMultiplier", values: [0.5] },
  { name: "RPGBalance.enchantmentLevelAttrMult", values: [0, 0.4] },
  { name: "RPGBalance.enchantmentLevelSkillMult", values: [0.295, 0.795] },
  { name: "RPGBalance.itemEnchantmentMinimumSkillMultiplier", values: [0.1] },
  { name: "RPGBalance.meleeDurabilityRemoveVal", values: [-0.5] },
  { name: "RPGBalance.meleeDamageNoDurabilityMultiplier", values: [0.4] },
  { name: "RPGBalanceLegacy.headDamageMultiplier", values: [2] },
  { name: "RPGBalance.seeKillCrimeMod.bounty", values: [1200] },
]);

/** A skill or an attribute that the game's code asks for by its id, under a name of its own. */
export const stat = (gameId: string, name: string): Snapshot["stats"][number] => ({
  id: `stat ${gameId}`,
  gameId,
  used: true,
  isAttribute: false,
  name,
  shortName: null,
  description: null,
  longDescription: null,
  icon: null,
  affects: [],
  affectsSkills: [],
});
export const trait = (id: string, name: string): Snapshot["traits"][number] => ({
  id,
  name,
  description: null,
  longDescription: null,
  icon: null,
  requirement: null,
});
export const STATS = [
  stat("alchemy", "Potion Lore"),
  stat("intelligence", "Wits"),
  stat("marksman", "Aim"),
];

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

const GRID = {
  cellSize: 1,
  gridOffsetX: 0,
  gridOffsetY: 0,
  gridWidth: 1,
  gridHeight: 1,
  sightShare: 1,
  sightShareOnceAware: 1,
  hearingShare: 1,
  hearingShareUnseen: 0.5,
  opensInstead: null,
  pictures: [],
  distantPicture: null,
};

/** Every export has it, because the game asks who is an enemy of it. */
const PLAYERS = faction("Player", { shownToPlayer: false, hasReputation: false });

export const WORLD: Partial<Snapshot> = {
  balance: BALANCE,
  factions: [PLAYERS],
  characters: [character("someone")],
  stats: STATS,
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
  grounds: [floors("outside", [-200, -200, 1200, 5200]), floors("inside", [-10, -10, 100, 10])],
};

export const COIN = item("coin", { name: "Pennies", gameClass: "CurrencyItemData", value: 1 });

/** The world with these members. Whoever has a shop also needs the coin that names the money. */
function worldOf(members: Partial<Snapshot>): Snapshot {
  const { items = [], shops = [], factions = [] } = members;
  const needsCoin = shops.length > 0 && !items.includes(COIN);
  return snapshotOf({
    ...WORLD,
    ...members,
    items: needsCoin ? [...items, COIN] : items,
    factions: factions.some(({ name }) => name === "Player") ? factions : [PLAYERS, ...factions],
  });
}

export function publish(
  members: Partial<Snapshot>,
  rules: Partial<GameRules> = {},
): PublishedItems {
  return publishItems(loadedWorld(members, rules), NO_PLAYS, new Wording(new Map()));
}

/** What the pages of the Demo hold. */
export const AS_IN_DEMO: Partial<GameRules> = { onlyProven: true };

export const ruled = (loaded: LoadedSnapshot, rules: Partial<GameRules>): LoadedSnapshot => ({
  ...loaded,
  rules: { ...loaded.rules, ...rules },
});
const loadedWorld = (members: Partial<Snapshot>, rules: Partial<GameRules>) =>
  ruled(indexSnapshot(worldOf(members)), rules);

/** The documents of every kind. */
export function publishedSite(
  members: Partial<Snapshot>,
  rules: Partial<GameRules> = {},
): Published {
  return publishSite(loadedWorld(members, rules), NO_PLAYS, new Wording(new Map()));
}

export function publishedPlaces(
  members: Partial<Snapshot>,
  rules: Partial<GameRules> = {},
): PublishedPlaces {
  return publishPlaces(publish(members, rules));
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

/** Why the documents would not be written, after a change to them. */
export function problemsOf(
  members: Partial<Snapshot>,
  change: (documents: readonly ItemDocument[]) => readonly ItemDocument[] = (same) => same,
  rules: Partial<GameRules> = {},
): string[] {
  const site = publishedSite(members, rules);
  const items = { ...site.items, documents: change(site.items.documents) };
  return refusals({ ...site, items });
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
    isOwned: (members.owners ?? []).length > 0,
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
    isOwned: (members.owners ?? []).length > 0,
    ...members,
  };
}

export function part(questId: string): QuestPart {
  return {
    quest: { kind: "quest", id: questId },
    phase: null,
    objective: null,
    questObject: null,
    rewardSet: null,
    event: null,
  };
}

/** A quest that starts by a step of its own rules, so not with the game. */
export function startedQuest(id: string, members: Partial<Quest> = {}): Quest {
  const starting = action("setQuestState", { value: "started", questPart: part(id) });
  return quest(id, { graph: talk("rules", [{ actions: [starting] }]).graph, ...members });
}

/** The same, and it can end well. */
export function wholeQuest(id: string, members: Partial<Quest> = {}): Quest {
  const step = (value: string) => action("setQuestState", { value, questPart: part(id) });
  const actions = [step("started"), step("succeeded")];
  return quest(id, { graph: talk("rules", [{ actions }]).graph, ...members });
}

export function sceneSwitch(id: string, members: Partial<Switch>): Switch {
  return {
    id,
    hasSavedId: true,
    gameClass: "SomeSwitch",
    position: at(),
    presentAtStart: true,
    when: null,
    turnsOn: [],
    turnsOff: [],
    speakersOn: [],
    speakersOff: [],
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
    isOwned: (members.owners ?? []).length > 0,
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
    routines: [],
  };
}

export function spawner(id: string, members: Partial<Spawner>): Spawner {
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
    drawsItems: false,
    routines: null,
    ...members,
  };
}

/** One scene with one character, drawn against nothing at all, which has this weight. */
export function encounter(
  characterId: string,
  nothingWeight: number,
  conditions: readonly Check[] = [],
  members: Partial<EncounterCharacter> = {},
): Encounter {
  const someone: EncounterCharacter = {
    character: { kind: "character", id: characterId },
    drawsItems: true,
    followsLeader: false,
    shop: null,
    dialogues: [],
    routines: null,
    ...members,
  };
  return {
    id: "encounter",
    hasSavedId: true,
    position: at(),
    presentAtStart: true,
    level: { fromArea: true, offset: 0, fixed: null },
    nothingWeight,
    nothingDuration: 1,
    scenes: [{ name: null, weight: 1, duration: 1, conditions, characters: [someone] }],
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

/** The texts that the game writes for an effect or an enchantment at the levels 1 and 10. */
export const written = (kind: "effect" | "enchantment", id: string, low: string, high: string) =>
  [low, high].map((text, at) =>
    answer(
      { kind, id },
      "tooltip",
      [`${kind === "effect" ? "level" : "level1"}=${at === 0 ? 1 : 10}`],
      [text],
    ),
  );
export const effect = (id: string, negative = false, actionClasses: readonly string[] = []) =>
  ({ id, name: id, icon: null, hostile: false, negative, minLevel: null, tooltip: null, appliesTo: [], actionClasses, changes: [] }) as unknown as Effect; // prettier-ignore
export const applied = (id: string, level: number, lifetime = 9) => ({
  effect: { kind: "effect" as const, id },
  level,
  lifetime,
  stacking: null,
});

/** A potion that tells its strength in the tooltip. A number of it needs an effect behind it. */
export function potion(
  id: string,
  name: string,
  text: string,
  effects: readonly ReturnType<typeof applied>[] = [],
  drinkable = true,
) {
  return {
    row: item(id, {
      name,
      gameClass: "PotionItemData",
      potion: { drinkable, effects, radius: 0, element: null } as unknown as Item["potion"],
    }),
    tooltip: answer({ kind: "item", id }, "tooltip", [], [`<b>On Drink:</b> ${text}`]),
  };
}
