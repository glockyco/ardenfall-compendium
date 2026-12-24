import type {
  Balance,
  Character,
  CharacterFacts,
  Check,
  Dialogue,
  GameAnswer,
  Item,
  LootEntry,
  LootGroup,
  LootList,
  Node,
  Quest,
  QuestObject,
  Recipe,
  Ref,
  Shop,
  Snapshot,
} from "../../../contract/generated/snapshot.ts";

export function balance(values: Balance["values"]): Balance {
  return {
    values,
    trainingCosts: [],
    characterCreation: {
      attributeBase: 5,
      attributePoints: 10,
      majorSkills: 3,
      traits: 2,
      traitChoices: [],
      startingItems: [],
      demoRewardsEnabled: false,
      demoRewards: [],
    },
  };
}

const EMPTY: Snapshot = {
  build: {
    productName: "Ardenfall Alpha",
    gameVersion: "1.0",
    gameAssemblySha256: "aa",
    compiledAgainstSha256: "aa",
    modSha256: "bb",
    exportedAt: "2026-01-01T00:00:00Z",
  },
  problems: [],
  items: [],
  itemCategories: [],
  itemTags: [],
  lootLists: [],
  shops: [],
  tradeDiscounts: [],
  recipes: [],
  spells: [],
  effects: [],
  enchantments: [],
  characters: [],
  people: [],
  races: [],
  playableRaces: [],
  stats: [],
  perks: [],
  traits: [],
  factions: [],
  balance: balance([]),
  maps: [],
  cells: [],
  places: [],
  crimeRegions: [],
  regionAreas: [],
  doors: [],
  portals: [],
  containers: [],
  vines: [],
  placedItems: [],
  plants: [],
  spawners: [],
  encounters: [],
  quests: [],
  dialogues: [],
  knowledge: [],
  rumours: [],
  tutorials: [],
  loreTerms: [],
  textMarks: [],
  gameAnswers: [],
  images: [],
};

export function snapshotOf(members: Partial<Snapshot>): Snapshot {
  return { ...EMPTY, ...members };
}

export function itemRef(id: string): Ref {
  return { kind: "item", id };
}

export function listRef(id: string): Ref {
  return { kind: "lootList", id };
}

export function item(id: string, members: Partial<Item> = {}): Item {
  return {
    id,
    assetName: id,
    gameClass: "ItemData",
    parent: null,
    name: `Name of ${id}`,
    description: null,
    icon: null,
    category: null,
    tags: [],
    value: 1,
    weight: 1,
    stackable: true,
    hidden: false,
    questItem: false,
    illegal: false,
    notLootableChance: 0,
    equipment: null,
    weapon: null,
    armor: null,
    spell: null,
    potion: null,
    consumeEffects: [],
    book: null,
    repairKit: null,
    teachesRecipe: null,
    ...members,
  };
}

export function entry(members: Partial<LootEntry>): LootEntry {
  return {
    item: null,
    list: null,
    groups: [],
    minCount: 1,
    maxCount: 1,
    weight: 1,
    weightsByLevel: null,
    ...members,
  };
}

export function group(entries: LootEntry[], members: Partial<LootGroup> = {}): LootGroup {
  return { takesAll: false, minDraws: 1, maxDraws: 1, entries, ...members };
}

export function list(id: string, groups: LootGroup[]): LootList {
  return { id, assetName: id, durability: null, groups };
}

export function facts(members: Partial<CharacterFacts> = {}): CharacterFacts {
  return {
    name: null,
    randomName: false,
    race: null,
    gender: null,
    age: null,
    humanoid: false,
    boss: false,
    level: { fromArea: false, offset: 0, fixed: 1 },
    maxHealth: 1,
    attributes: [],
    experienceOnKill: 0,
    simpleDamage: 0,
    damageMultiplier: 1,
    damageMultiplierAgainstOthers: 1,
    physicalThreshold: 0,
    magicThreshold: 0,
    resistances: [],
    attacks: [],
    fists: null,
    effects: [],
    traits: [],
    factions: [],
    tags: [],
    crimeRole: "Lawful",
    canBePickpocketed: false,
    lootLists: [],
    items: [],
    shop: null,
    teachesStats: [],
    travelRoutes: [],
    dialogues: [],
    ...members,
  };
}

export function character(id: string, members: Partial<Character> = {}): Character {
  return { id, assetName: id, parent: null, facts: facts(), carries: [], ...members };
}

export function shop(id: string, stock: Partial<Shop["stock"][number]>): Shop {
  return {
    id,
    assetName: id,
    level: 1,
    gold: 0,
    buysIllegalItems: false,
    trades: [],
    stock: [{ switchId: null, enabledAtStart: true, lists: [], items: [], ...stock }],
    discounts: [],
  };
}

export function recipe(id: string, name: string | null): Recipe {
  return {
    id,
    assetName: id,
    name,
    description: null,
    tab: "Alchemy",
    minimumSkill: null,
    products: [],
    ingredients: [],
    knownAtStart: false,
  };
}

export function dialogue(id: string, role: Node["role"]): Dialogue {
  const node: Node = {
    id: 1,
    role,
    gameClass: "SomeNode",
    entry: true,
    priority: null,
    condition: null,
    startsByItself: false,
    speakers: [],
    lines: [],
    replies: [],
    branches: [],
    actions: [],
    trigger: null,
    closesConversation: false,
  };
  return { id, quest: null, speakers: [], graph: { nodes: [node], edges: [], variables: [] } };
}

export function answer(
  about: Ref,
  question: GameAnswer["question"],
  inputs: string[],
  lines: string[],
): GameAnswer {
  return { about, question, inputs, answer: lines };
}

export function quest(id: string, members: Partial<Quest> = {}): Quest {
  return {
    id,
    name: `Name of ${id}`,
    disabled: false,
    hiddenInJournal: false,
    startsByItself: false,
    journalOnStart: null,
    journalOnSuccess: null,
    journalOnFailure: null,
    requiredPeople: [],
    objects: [],
    phases: [],
    variables: [],
    events: [],
    rewardSets: [],
    graph: null,
    ...members,
  };
}

export function questObject(members: Partial<QuestObject>): QuestObject {
  return {
    number: 1,
    gameClass: "SomeObject",
    name: null,
    people: [],
    members: null,
    dialogues: [],
    dialogueForm: null,
    places: [],
    radius: null,
    journalEntry: null,
    during: null,
    schedule: null,
    ...members,
  };
}

export function check(members: Partial<Check>): Check {
  return {
    kind: "all",
    negated: false,
    comparison: null,
    who: null,
    towards: null,
    subjects: [],
    names: [],
    questPart: null,
    amount: null,
    value: null,
    name: null,
    during: null,
    comparedWith: null,
    checks: [],
    gameClass: "SomeCheck",
    ...members,
  };
}
