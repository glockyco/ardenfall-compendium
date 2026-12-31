// Generated from contract/src by contract/generate. Change the C# records, not this file.

export interface Action {
  kind: ActionKind;
  who: Participant | null;
  towards: Participant | null;
  subjects: readonly Ref[];
  questPart: QuestPart | null;
  amount: number | null;
  value: string | null;
  name: string | null;
  operation: string | null;
  from: Check | null;
  effect: AppliedEffect | null;
  gameClass: string;
}

export type ActionKind =
  | "setQuestState"
  | "setQuestPhase"
  | "setObjective"
  | "setQuestVariable"
  | "setGraphVariable"
  | "setGlobalVariable"
  | "triggerQuestEvent"
  | "scheduleQuestEvent"
  | "addJournalEntry"
  | "enableRewards"
  | "giveRewards"
  | "changeRelationship"
  | "changeFactionStanding"
  | "changeFactionStance"
  | "changeFactionEnemy"
  | "changeHostility"
  | "changeAlly"
  | "joinFaction"
  | "leaveFaction"
  | "giveItem"
  | "takeItem"
  | "changeContainer"
  | "changeMoney"
  | "giveExperience"
  | "changeHealth"
  | "applyEffect"
  | "removeEffect"
  | "openShop"
  | "switchShopStock"
  | "switchDiscount"
  | "openTraining"
  | "openTravel"
  | "openInventory"
  | "travel"
  | "startFight"
  | "kill"
  | "despawn"
  | "spawn"
  | "teleport"
  | "changeRoutine"
  | "changeDialogue"
  | "changeLock"
  | "changeAppearance"
  | "changeScene"
  | "changeWeather"
  | "addMapMarker"
  | "giveAchievement"
  | "repair"
  | "imprison"
  | "changeBounty"
  | "learnRecipe"
  | "unlockKnowledge"
  | "switchRumour"
  | "showMessage"
  | "showTutorial"
  | "passTime"
  | "startConversation"
  | "addConversationMember"
  | "tellRumour"
  | "storeValue"
  | "script"
  | "other";

export type ActionTarget =
  | "self"
  | "target";

export interface AppliedEffect {
  effect: Ref;
  level: number;
  lifetime: number;
  stacking: Stacking;
}

export interface AreaShape {
  kind: AreaShapeKind;
  position: Position;
  radius: number | null;
  width: Edge3 | null;
  height: Edge3 | null;
  depth: Edge3 | null;
  anyHeight: boolean;
}

export type AreaShapeKind =
  | "box"
  | "sphere"
  | "capsule"
  | "mesh";

export interface Armor {
  physicalRating: number;
  magicRating: number | null;
  addedMana: number | null;
  attribute: Ref | null;
}

export interface Attack {
  assetName: string;
  gameClass: string;
  chance: number | null;
  damageMultiplier: number | null;
  damageType: string | null;
  damageForm: string | null;
  pierceChance: number | null;
  piercePercent: number | null;
  stunChance: number | null;
  range: number | null;
  block: Blocking | null;
  canParry: boolean | null;
  hits: number | null;
  shots: Shots | null;
  effects: readonly AttackEffect[];
}

export interface AttackEffect {
  effect: Ref;
  level: ByLevel;
  lifetime: ByLevel;
  stacking: Stacking;
}

export interface Balance {
  values: readonly BalanceValue[];
  trainingCosts: readonly TrainingCost[];
  characterCreation: CharacterCreation;
}

export interface BalanceValue {
  name: string;
  values: readonly number[];
}

export interface Barrier {
  id: string;
  hasSavedId: boolean;
  position: Position;
  presentAtStart: boolean;
  width: Edge3;
  height: Edge3;
  depth: Edge3;
}

export type Blocking =
  | "nobody"
  | "withPerk"
  | "everybody";

export interface Body {
  character: Ref;
  keepsArmor: boolean;
  keepsOtherItems: boolean;
}

export interface Book {
  text: string | null;
  imageSha256: string | null;
  gainedStat: Ref | null;
  gainedStatAmount: number | null;
}

export interface Box {
  centerX: number;
  centerY: number;
  centerZ: number;
  sizeX: number;
  sizeY: number;
  sizeZ: number;
}

export interface Branch {
  port: string;
  condition: Check | null;
}

export interface BubbleLift {
  id: string;
  hasSavedId: boolean;
  position: Position;
  presentAtStart: boolean;
  top: Position;
}

export interface Build {
  productName: string;
  gameVersion: string;
  buildProfile: string | null;
  gameAssemblySha256: string;
  compiledAgainstSha256: string;
  modSha256: string;
  exportedAt: string;
}

export interface ByLevel {
  base: number;
  perLevel: number;
}

export interface CarriedItem {
  item: Ref;
  count: number;
  durability: number | null;
}

export interface Cell {
  id: string;
  map: Ref;
  gridX: number;
  gridY: number;
  name: string | null;
  level: number;
  region: string | null;
  crimeRegion: Ref | null;
  inBuild: boolean;
}

export interface Character {
  id: string;
  assetName: string;
  parent: Ref | null;
  facts: CharacterFacts;
  carries: readonly CarriedItem[];
  routines: readonly Routine[];
}

export interface CharacterCreation {
  startPosition: Position;
  attributeBase: number;
  attributePoints: number;
  majorSkills: number;
  traits: number;
  traitChoices: readonly Ref[];
  startingItems: readonly CountedRef[] | null;
  demoRewardsEnabled: boolean | null;
  demoRewards: readonly DemoReward[] | null;
}

export interface CharacterFacts {
  name: string | null;
  randomName: boolean;
  race: Ref | null;
  gender: string | null;
  age: string | null;
  humanoid: boolean;
  boss: boolean;
  level: LevelRule;
  maxHealth: number | null;
  attributes: readonly StatValue[];
  experienceOnKill: number;
  simpleDamage: number | null;
  damageMultiplier: number;
  damageMultiplierAgainstOthers: number | null;
  physicalThreshold: number | null;
  magicThreshold: number | null;
  resistances: readonly Resistance[];
  attacks: readonly Attack[];
  wakingBlow: WakingBlow | null;
  fists: Ref | null;
  effects: readonly AppliedEffect[];
  traits: readonly Ref[];
  factions: readonly Ref[];
  tags: readonly string[] | null;
  crimeRole: string | null;
  canBePickpocketed: boolean;
  lootLists: readonly CountedRef[];
  items: readonly CountedRef[];
  shop: Ref | null;
  teachesStats: readonly Ref[];
  travelRoutes: readonly TravelRoute[];
  dialogues: readonly Ref[];
}

export interface Check {
  kind: CheckKind;
  negated: boolean;
  comparison: string | null;
  who: Participant | null;
  towards: Participant | null;
  subjects: readonly Ref[];
  names: readonly string[];
  questPart: QuestPart | null;
  amount: number | null;
  value: string | null;
  name: string | null;
  during: TimeRange | null;
  comparedWith: Check | null;
  checks: readonly Check[];
  gameClass: string;
}

export type CheckKind =
  | "any"
  | "all"
  | "never"
  | "constant"
  | "stat"
  | "statPercentage"
  | "race"
  | "trait"
  | "faction"
  | "factionStanding"
  | "factionStance"
  | "relationship"
  | "hostility"
  | "enemy"
  | "questState"
  | "questPhase"
  | "questObjective"
  | "questVariable"
  | "questEvent"
  | "rewardsEnabled"
  | "graphVariable"
  | "globalVariable"
  | "item"
  | "equipped"
  | "money"
  | "dead"
  | "areaCleared"
  | "alreadySpoken"
  | "once"
  | "chance"
  | "time"
  | "weather"
  | "effect"
  | "bookRead"
  | "tutorialSeen"
  | "recipeLearned"
  | "achievement"
  | "placeDiscovered"
  | "atPlace"
  | "inCell"
  | "inRegion"
  | "atQuestLocation"
  | "withinDistance"
  | "atHome"
  | "detected"
  | "inCombat"
  | "sneaking"
  | "swimming"
  | "weaponDrawn"
  | "packageFlag"
  | "character"
  | "characterTag"
  | "characterGroup"
  | "bounty"
  | "guardReaction"
  | "level"
  | "rumour"
  | "shop"
  | "discount"
  | "lock"
  | "damaged"
  | "pickpocketed"
  | "spawned"
  | "conversation"
  | "started"
  | "questCreated"
  | "message"
  | "program"
  | "script"
  | "other"
  | "unread";

export interface Container {
  id: string;
  hasSavedId: boolean;
  gameClass: string;
  position: Position;
  presentAtStart: boolean;
  name: string | null;
  openText: string | null;
  level: LevelRule;
  lock: Lock | null;
  lootLists: readonly CountedRef[];
  items: readonly CountedRef[];
  body: Body | null;
  shop: ShopDisplay | null;
  owners: readonly Ref[];
  isOwned: boolean;
}

export interface CountedRef {
  ref: Ref;
  count: number;
}

export type Craft =
  | "alchemy"
  | "cooking";

export interface CraftingStation {
  id: string;
  hasSavedId: boolean;
  position: Position;
  presentAtStart: boolean;
  name: string | null;
  craft: Craft;
}

export interface CrimeRegion {
  id: string;
  name: string | null;
  subtext: string | null;
  prisons: readonly Prison[];
}

export interface Crossing {
  map: Ref;
  from: GroundPoint;
  to: GroundPoint;
  rise: number;
  distance: number;
  result: CrossingResult;
  move: CrossingMove;
  by: string | null;
}

export type CrossingMove =
  | "walk"
  | "jump"
  | "sprintJump";

export type CrossingResult =
  | "clear"
  | "blocked"
  | "untested";

export interface DemoReward {
  mark: string;
  item: CountedRef;
}

export interface Dialogue {
  id: string;
  speakers: readonly Speaker[];
  quest: Ref | null;
  graph: Graph;
}

export interface Door {
  id: string;
  hasSavedId: boolean;
  position: Position;
  presentAtStart: boolean;
  name: string | null;
  lock: Lock;
  lockedDuring: TimeRange | null;
  opensFromInside: boolean;
  portal: Ref | null;
  owners: readonly Ref[];
  isOwned: boolean;
}

export interface DurabilityRange {
  min: number;
  max: number;
}

export interface Edge {
  from: number;
  to: number;
  port: string | null;
}

export interface Edge3 {
  x: number;
  y: number;
  z: number;
}

export interface Effect {
  id: string;
  name: string | null;
  icon: Icon | null;
  hostile: boolean;
  negative: boolean;
  minLevel: number;
  tooltip: Tooltip;
  appliesTo: readonly string[];
  actionClasses: readonly string[];
  changes: readonly EffectChange[];
  statChanges: readonly StatChange[];
  touches: readonly Touch[];
}

export interface EffectChange {
  effect: Ref;
  added: LeveledValue;
  multiplier: LeveledValue;
  minLevel: number;
}

export interface Enchantment {
  id: string;
  name: string | null;
  itemNamePattern: string | null;
  icon: Icon | null;
  tooltip: Tooltip;
  slots: readonly LevelSlot[];
  actions: readonly SpellAction[];
}

export interface Encounter {
  id: string;
  hasSavedId: boolean;
  position: Position;
  presentAtStart: boolean;
  level: LevelRule;
  nothingWeight: number;
  nothingDuration: number;
  scenes: readonly EncounterScene[];
}

export interface EncounterCharacter {
  character: Ref;
  drawsItems: boolean;
  shop: Ref | null;
  dialogues: readonly Ref[];
  followsLeader: boolean;
  routines: readonly Routine[] | null;
}

export interface EncounterScene {
  name: string | null;
  weight: number;
  duration: number;
  conditions: readonly Check[];
  characters: readonly EncounterCharacter[];
}

export interface EntryArea {
  id: string;
  hasSavedId: boolean;
  gameClass: string;
  position: Position;
  presentAtStart: boolean;
  shapes: readonly AreaShape[];
  graph: Ref | null;
  node: number | null;
  effects: readonly EntryEffect[];
}

export interface EntryEffect {
  kind: EntryEffectKind;
  on: EntryMoment;
  when: Check | null;
  after: string | null;
  targets: readonly Position[];
  subjects: readonly Ref[];
  text: string | null;
  node: number | null;
  gameClass: string;
}

export type EntryEffectKind =
  | "endsGame"
  | "movesPlayer"
  | "showsMessage"
  | "launches"
  | "harms"
  | "appliesEffect"
  | "swims"
  | "savesGame"
  | "startsRumour"
  | "runsStep"
  | "unread";

export type EntryMoment =
  | "enter"
  | "firstEnter"
  | "leave"
  | "stay";

export interface Equipment {
  slots: readonly string[];
  usesAllSlots: boolean;
  twoHanded: boolean;
  skill: Ref | null;
  minimumSkill: number | null;
  durability: number | null;
  enchantments: readonly ItemEnchantment[];
  builtInEnchantments: readonly ItemEnchantment[];
  enchantedCost: number | null;
}

export interface Faction {
  id: string;
  name: string | null;
  description: string | null;
  icon: Icon | null;
  membersAreAllies: boolean;
  hasReputation: boolean;
  shownToPlayer: boolean;
  stances: readonly FactionStance[];
}

export interface FactionStance {
  faction: Ref;
  standing: number;
  enemy: boolean;
}

export interface FloatingIsland {
  position: Position;
  size: Edge3;
}

export interface GameAnswer {
  about: Ref;
  question: GameQuestion;
  inputs: readonly string[];
  answer: readonly string[];
}

export type GameQuestion =
  | "tooltip"
  | "name"
  | "shopStock"
  | "lootRolls"
  | "checkThreshold"
  | "bookPages";

export interface Gap {
  record: string;
  member: string;
  reason: GapReason;
}

export type GapReason =
  | "notInGame"
  | "worksDifferently";

export interface Graph {
  nodes: readonly Node[];
  edges: readonly Edge[];
  variables: readonly StoredVariable[];
}

export interface Ground {
  map: Ref;
  vertices: readonly number[];
  triangles: readonly number[];
  links: readonly number[];
}

export interface GroundPoint {
  triangle: number;
  x: number;
  y: number;
  z: number;
}

export interface GroupSize {
  min: number;
  max: number;
}

export interface Icon {
  sha256: string;
  tint: string | null;
}

export interface Image {
  sha256: string;
  path: string;
  width: number;
  height: number;
}

export interface Item {
  id: string;
  assetName: string;
  gameClass: string;
  parent: Ref | null;
  name: string | null;
  description: string | null;
  icon: Icon | null;
  category: Ref | null;
  tags: readonly Ref[];
  value: number;
  weight: number;
  stackable: boolean;
  hidden: boolean;
  questItem: boolean;
  illegal: boolean;
  notLootableChance: number;
  equipment: Equipment | null;
  weapon: Weapon | null;
  armor: Armor | null;
  spell: SpellItem | null;
  potion: Potion | null;
  consumeEffects: readonly AppliedEffect[];
  book: Book | null;
  repairKit: RepairKit | null;
  teachesRecipe: Ref | null;
}

export interface ItemCategory {
  id: string;
  name: string | null;
  icon: Icon | null;
}

export interface ItemEnchantment {
  enchantment: LeveledRef;
  hidden: boolean;
  changesName: boolean | null;
}

export interface ItemFilter {
  only: readonly Ref[] | null;
}

export interface ItemTag {
  id: string;
  name: string | null;
  tagType: string | null;
  reputation: readonly TagReputation[];
}

export type Kind =
  | "item"
  | "itemCategory"
  | "itemTag"
  | "lootList"
  | "shop"
  | "tradeDiscount"
  | "recipe"
  | "spell"
  | "effect"
  | "enchantment"
  | "character"
  | "person"
  | "race"
  | "playableRace"
  | "stat"
  | "perk"
  | "trait"
  | "faction"
  | "map"
  | "cell"
  | "regionArea"
  | "barrier"
  | "bubbleLift"
  | "entryArea"
  | "switch"
  | "place"
  | "crimeRegion"
  | "door"
  | "portal"
  | "container"
  | "vines"
  | "placedItem"
  | "plant"
  | "craftingStation"
  | "usableObject"
  | "spawner"
  | "encounter"
  | "quest"
  | "dialogue"
  | "knowledge"
  | "rumour"
  | "tutorial";

export interface KnowledgeEntry {
  id: string;
  name: string | null;
  category: string | null;
  entries: readonly string[];
  unlockedByDefeating: readonly Ref[];
  exceptDefeating: readonly Ref[];
  defeatsNeeded: number | null;
}

export interface LevelPoints {
  isAttribute: boolean;
  points: number;
}

export interface LevelRule {
  fromArea: boolean;
  offset: number;
  fixed: number | null;
}

export interface LevelSlot {
  slot: number;
  name: string | null;
  scalesWithSkill: boolean;
}

export interface LeveledEffect {
  effect: Ref;
  level: LeveledValue;
  lifetime: LeveledValue;
  stacking: Stacking;
}

export interface LeveledRef {
  ref: Ref;
  levels: readonly number[];
}

export interface LeveledValue {
  slot: number | null;
  base: number;
  perLevel: number;
  rounded: boolean;
}

export interface Lock {
  state: string | null;
  level: string;
  levelName: string | null;
  canBePicked: boolean;
  label: string | null;
  keys: readonly Ref[];
  dialogue: Ref | null;
}

export interface LootEntry {
  item: Ref | null;
  list: Ref | null;
  groups: readonly LootGroup[];
  minCount: number;
  maxCount: number;
  weight: number;
  weightsByLevel: readonly WeightRange[] | null;
}

export interface LootGroup {
  takesAll: boolean;
  minDraws: number;
  maxDraws: number;
  entries: readonly LootEntry[];
}

export interface LootList {
  id: string;
  assetName: string;
  durability: DurabilityRange | null;
  groups: readonly LootGroup[];
}

export interface LoreTerm {
  spellings: readonly string[];
  definition: string | null;
  category: string;
  quest: Ref | null;
}

export interface Map {
  id: string;
  doorName: string | null;
  cellSize: number;
  gridOffsetX: number;
  gridOffsetY: number;
  gridWidth: number;
  gridHeight: number;
  sightShare: number;
  sightShareOnceAware: number;
  hearingShare: number;
  hearingShareUnseen: number;
  opensInstead: Ref | null;
  pictures: readonly MapPicture[];
  distantPicture: MapPicture | null;
}

export interface MapPicture {
  imageSha256: string;
  minX: number;
  minZ: number;
  maxX: number;
  maxZ: number;
}

export interface Node {
  id: number;
  role: NodeRole;
  gameClass: string;
  entry: boolean;
  priority: number | null;
  condition: Check | null;
  startsByItself: boolean;
  speakers: readonly Participant[];
  lines: readonly string[];
  replies: readonly Reply[];
  branches: readonly Branch[];
  actions: readonly Action[];
  trigger: Check | null;
  closesConversation: boolean;
}

export type NodeRole =
  | "speech"
  | "choice"
  | "branch"
  | "action"
  | "trigger"
  | "end"
  | "unread";

export interface Participant {
  role: ParticipantRole;
  ref: Ref | null;
  quest: Ref | null;
  questObject: number | null;
  name: string | null;
}

export type ParticipantRole =
  | "player"
  | "speaker"
  | "named"
  | "questObject"
  | "variable"
  | "computed";

export interface Perk {
  id: string;
  name: string | null;
  description: string | null;
  icon: Icon | null;
  requirements: readonly Requirement[];
  effects: readonly AppliedEffect[];
}

export interface Person {
  id: string;
  character: Ref;
  facts: CharacterFacts;
  position: Position;
  outfit: readonly Ref[] | null;
  carries: readonly CarriedItem[];
  routines: readonly Routine[];
}

export interface Place {
  id: string;
  name: string | null;
  placeType: string | null;
  shownOnMap: boolean;
  announcedOnEntry: boolean;
  icon: Icon | null;
  position: Position | null;
  travelPosition: Position | null;
  volumes: readonly Box[];
}

export interface PlacedItem {
  id: string;
  hasSavedId: boolean;
  position: Position;
  presentAtStart: boolean;
  item: Ref;
  droppedBy: string | null;
  count: number;
  durability: number | null;
  owners: readonly Ref[];
  isOwned: boolean;
}

export interface Plant {
  id: string;
  hasSavedId: boolean;
  position: Position;
  presentAtStart: boolean;
  item: Ref | null;
  count: number;
  regrowDays: number | null;
  experience: number;
}

export interface PlayableRace {
  id: string;
  name: string | null;
  description: string | null;
  character: Ref | null;
  races: readonly Ref[];
  skillModifiers: readonly StatValue[];
}

export interface Portal {
  id: string;
  position: Position;
  leadsTo: Ref | null;
}

export interface Position {
  map: Ref;
  cell: Ref | null;
  x: number;
  y: number;
  z: number;
}

export interface Potion {
  drinkable: boolean;
  effects: readonly AppliedEffect[];
  radius: number;
  element: string | null;
}

export interface Prison {
  position: Position | null;
  stolenGoods: Ref | null;
}

export interface Problem {
  kind: ProblemKind;
  owner: Ref | null;
  member: string;
  detail: string;
}

export type ProblemKind =
  | "unresolvedReference"
  | "unreadNode"
  | "unreadComponent"
  | "unreadMember"
  | "duplicateIdentity"
  | "readFailed";

export interface Quest {
  id: string;
  name: string | null;
  disabled: boolean;
  hiddenInJournal: boolean;
  startsByItself: boolean;
  journalOnStart: string | null;
  journalOnSuccess: string | null;
  journalOnFailure: string | null;
  requiredPeople: readonly RequiredPerson[];
  objects: readonly QuestObject[];
  phases: readonly QuestPhase[];
  variables: readonly StoredVariable[];
  events: readonly QuestEvent[];
  rewardSets: readonly RewardSet[];
  graph: Graph | null;
}

export interface QuestEvent {
  number: number;
  name: string | null;
}

export interface QuestMarker {
  questObject: number;
  onMap: boolean;
  inWorld: boolean;
}

export interface QuestObject {
  number: number;
  gameClass: string;
  name: string | null;
  people: readonly Ref[];
  members: Check | null;
  dialogues: readonly Ref[];
  dialogueForm: string | null;
  places: readonly QuestPlace[];
  radius: number | null;
  anyHeight: boolean | null;
  journalEntry: string | null;
  during: TimeRange | null;
  schedule: Schedule | null;
}

export interface QuestObjective {
  number: number;
  name: string | null;
  info: string | null;
  journalEntry: string | null;
  successJournalEntry: string | null;
  failureJournalEntry: string | null;
  optional: boolean;
  hidden: boolean;
  markers: readonly QuestMarker[];
}

export interface QuestPart {
  quest: Ref;
  phase: number | null;
  objective: number | null;
  questObject: number | null;
  rewardSet: number | null;
  event: number | null;
}

export interface QuestPhase {
  number: number;
  name: string | null;
  journalEntry: string | null;
  completedJournalEntry: string | null;
  objectives: readonly QuestObjective[];
}

export interface QuestPlace {
  objectId: string | null;
  objectName: string | null;
  who: Participant | null;
  position: Position | null;
}

export interface Race {
  id: string;
  assetName: string;
  parent: Ref | null;
  name: string | null;
  shortName: string | null;
  groups: readonly string[];
  lifeMode: string;
  sight: Sight;
  staggerSeconds: number | null;
}

export interface Recipe {
  id: string;
  assetName: string;
  name: string | null;
  description: string | null;
  tab: string;
  minimumSkill: number | null;
  products: readonly RecipeProduct[];
  ingredients: readonly RecipeIngredient[];
  knownAtStart: boolean;
}

export interface RecipeIngredient {
  item: Ref | null;
  tag: Ref | null;
  count: number;
}

export interface RecipeProduct {
  item: Ref;
  minimumSkill: number | null;
}

export interface Ref {
  kind: Kind;
  id: string;
}

export interface RegionArea {
  id: string;
  hasSavedId: boolean;
  position: Position;
  presentAtStart: boolean;
  region: string;
  importance: number;
  width: Edge3;
  height: Edge3;
  depth: Edge3;
  anyHeight: boolean;
}

export interface RepairKit {
  addedDurability: number;
  addedShare: number;
  baseMultiplier: number;
  skillMultiplier: number;
  uses: number | null;
}

export interface Reply {
  port: string;
  text: string;
  condition: Check | null;
  check: Check | null;
  checkIsSilent: boolean;
  failurePort: string | null;
  failureText: string | null;
  reputationOnFailure: number | null;
  actions: readonly Action[];
}

export interface RequiredPerson {
  who: Participant;
  failsOnDeath: boolean;
  alwaysTalks: boolean;
  needed: readonly string[];
}

export interface Requirement {
  stat: Ref | null;
  minimum: number;
}

export interface Resistance {
  damageType: string | null;
  damageForm: string | null;
  origin: string | null;
  onlyAgainst: ItemFilter | null;
  amount: number;
}

export interface Reward {
  gameClass: string;
  amount: number | null;
  amountName: string | null;
  faction: Ref | null;
  questObject: number | null;
  items: readonly CountedRef[];
}

export interface RewardSet {
  number: number;
  name: string | null;
  given: string;
  enabledAtStart: boolean;
  rewards: readonly Reward[];
}

export interface Routine {
  assetName: string;
  gameClass: string;
  name: string | null;
  onAtStart: boolean;
  during: TimeRange | null;
  exactHours: boolean;
  activity: string | null;
  uses: readonly string[];
  needsObject: boolean;
  place: RoutinePlace | null;
  waypoints: RoutineWaypoints | null;
}

export type RoutineAnchor =
  | "fixed"
  | "start"
  | "home";

export interface RoutinePlace {
  anchor: RoutineAnchor;
  shape: AreaShape | null;
  radius: number | null;
}

export interface RoutineWaypoints {
  objectId: string;
  order: string;
  points: readonly Position[];
  spread: number | null;
}

export interface Rumour {
  id: string;
  alwaysActive: boolean;
  startedBy: readonly Check[];
  duration: number | null;
  firstMatchOnly: boolean;
  lines: readonly RumourLine[];
}

export interface RumourLine {
  texts: readonly string[];
  conditions: readonly Check[];
}

export interface Schedule {
  hours: number;
  isDate: boolean;
  repeats: boolean;
}

export interface Shop {
  id: string;
  assetName: string;
  level: number;
  gold: number;
  buysIllegalItems: boolean;
  trades: readonly ItemFilter[];
  stock: readonly ShopStock[];
  discounts: readonly Ref[];
}

export interface ShopDisplay {
  shop: Ref;
  itemCount: number;
  maxValue: number;
}

export interface ShopStock {
  switchId: string | null;
  enabledAtStart: boolean;
  lists: readonly CountedRef[];
  items: readonly CountedRef[];
}

export interface Shots {
  volley: number;
  apart: number;
  volleys: number;
  delay: number;
  eachHurts: boolean;
}

export interface Sight {
  distance: number;
  distanceOnceAware: number;
  angle: number;
  nearAngle: number;
  nearDistance: number;
}

export interface Snapshot {
  build: Build;
  problems: readonly Problem[];
  gaps: readonly Gap[];
  items: readonly Item[];
  itemCategories: readonly ItemCategory[];
  itemTags: readonly ItemTag[];
  lootLists: readonly LootList[];
  shops: readonly Shop[];
  tradeDiscounts: readonly TradeDiscount[];
  recipes: readonly Recipe[];
  spells: readonly Spell[];
  effects: readonly Effect[];
  enchantments: readonly Enchantment[];
  characters: readonly Character[];
  people: readonly Person[];
  races: readonly Race[];
  playableRaces: readonly PlayableRace[];
  stats: readonly Stat[];
  perks: readonly Perk[];
  traits: readonly Trait[];
  factions: readonly Faction[];
  balance: Balance;
  levelPoints: readonly LevelPoints[];
  worldNumbers: readonly BalanceValue[];
  maps: readonly Map[];
  cells: readonly Cell[];
  regionAreas: readonly RegionArea[];
  grounds: readonly Ground[];
  crossings: readonly Crossing[];
  barriers: readonly Barrier[];
  floatingIslands: readonly FloatingIsland[];
  bubbleLifts: readonly BubbleLift[];
  touchAreas: readonly TouchArea[];
  entryAreas: readonly EntryArea[];
  switches: readonly Switch[];
  places: readonly Place[];
  crimeRegions: readonly CrimeRegion[];
  doors: readonly Door[];
  portals: readonly Portal[];
  containers: readonly Container[];
  vines: readonly Vines[];
  placedItems: readonly PlacedItem[];
  plants: readonly Plant[];
  craftingStations: readonly CraftingStation[];
  usableObjects: readonly UsableObject[];
  things: readonly Thing[];
  spawners: readonly Spawner[];
  encounters: readonly Encounter[];
  quests: readonly Quest[];
  dialogues: readonly Dialogue[];
  knowledge: readonly KnowledgeEntry[];
  rumours: readonly Rumour[];
  tutorials: readonly Tutorial[];
  loreTerms: readonly LoreTerm[];
  textMarks: readonly TextMark[];
  gameAnswers: readonly GameAnswer[];
  images: readonly Image[];
}

export interface Spawn {
  character: Ref | null;
  rule: SpawnRule | null;
}

export interface SpawnAdditions {
  outfit: readonly Ref[] | null;
  lootLists: readonly CountedRef[];
  items: readonly CountedRef[];
  effects: readonly AppliedEffect[];
  joinsFactions: readonly Ref[];
  dialogues: readonly Ref[] | null;
}

export interface SpawnGroup {
  weight: number | null;
  during: TimeRange | null;
  size: GroupSize | null;
  spawns: readonly Spawn[];
}

export interface SpawnRule {
  weight: number;
  minCount: number;
  maxCount: number | null;
}

export interface Spawner {
  id: string;
  hasSavedId: boolean;
  gameClass: string;
  position: Position;
  presentAtStart: boolean;
  level: LevelRule;
  stages: readonly SpawnGroup[];
  respawns: readonly SpawnGroup[];
  respawnTime: number | null;
  additions: SpawnAdditions | null;
  carries: readonly CarriedItem[] | null;
  drawsItems: boolean;
  routines: readonly Routine[] | null;
}

export interface Speaker {
  objectId: string;
  objectName: string | null;
  position: Position;
  presentAtStart: boolean;
}

export interface Spell {
  id: string;
  assetName: string;
  name: string | null;
  icon: Icon | null;
  skill: Ref | null;
  illegal: boolean;
  tooltip: Tooltip;
  slots: readonly LevelSlot[];
  casts: readonly SpellCast[];
}

export interface SpellAction {
  gameClass: string;
  trigger: string | null;
  target: ActionTarget | null;
  chance: LeveledValue | null;
  projectileChance: LeveledValue | null;
  damage: LeveledValue | null;
  damageShare: LeveledValue | null;
  maxDamage: LeveledValue | null;
  heavyDamageMultiplier: number | null;
  damageType: string | null;
  damageForm: string | null;
  projectiles: LeveledValue | null;
  eachProjectile: boolean | null;
  radius: LeveledValue | null;
  range: LeveledValue | null;
  maxTargetLevel: LeveledValue | null;
  lifetime: LeveledValue | null;
  lifetimeMultiplier: LeveledValue | null;
  addedLifetime: LeveledValue | null;
  addedLifetimePerTargetLevel: LeveledValue | null;
  crafts: readonly Craft[];
  knockback: LeveledValue | null;
  effects: readonly LeveledEffect[];
  summons: readonly Summon[];
  summonCount: LeveledValue | null;
  companionLimit: number | null;
  tooltip: Tooltip | null;
}

export interface SpellCast {
  whenEquipped: boolean;
  whenQuickCast: boolean;
  action: SpellAction;
}

export interface SpellItem {
  kind: SpellItemKind;
  primary: LeveledRef | null;
  secondary: LeveledRef | null;
  manaCost: number;
  cooldown: number;
  slateType: string | null;
  minimumSkill: number | null;
}

export type SpellItemKind =
  | "slate"
  | "stave";

export interface Stacking {
  type: string;
  factor: number | null;
  addedLevel: number | null;
  maxLevel: number | null;
}

export interface Stat {
  id: string;
  gameId: string;
  used: boolean;
  isAttribute: boolean;
  name: string | null;
  shortName: string | null;
  description: string | null;
  longDescription: string | null;
  icon: Icon | null;
  affects: readonly string[];
  affectsSkills: readonly string[];
}

export interface StatChange {
  stat: Ref;
  isFactor: boolean;
  amount: LeveledValue;
}

export interface StatValue {
  stat: Ref;
  value: number;
}

export interface StoredVariable {
  name: string;
  valueType: string;
  startValue: string | null;
}

export interface Summon {
  fromLevel: number | null;
  character: Ref | null;
  level: LeveledValue;
  health: LeveledValue | null;
}

export interface Switch {
  id: string;
  hasSavedId: boolean;
  gameClass: string;
  position: Position;
  presentAtStart: boolean;
  when: Check | null;
  turnsOn: readonly Ref[];
  turnsOff: readonly Ref[];
  speakersOn: readonly string[];
  speakersOff: readonly string[];
}

export interface TagReputation {
  factions: readonly Ref[];
  amount: number;
}

export interface TextMark {
  opening: string;
  closing: string;
  category: string;
  style: TextStyle;
  journalStyle: TextStyle | null;
}

export interface TextStyle {
  color: string | null;
  before: string;
  after: string;
}

export interface Thing {
  id: string;
  hasSavedId: boolean;
  gameClass: string;
  objectName: string;
  name: string | null;
  position: Position;
  presentAtStart: boolean;
  rows: readonly Ref[];
  effects: readonly AppliedEffect[];
  leftOut: string | null;
}

export interface TimeRange {
  from: number;
  to: number;
}

export interface Tooltip {
  text: string | null;
  values: readonly TooltipValue[] | null;
}

export interface TooltipValue {
  index: number;
  member: string;
  value: LeveledValue | null;
  conversion: string;
  rounding: string;
}

export interface Touch {
  damage: LeveledValue;
  damageForm: string;
  damageType: string | null;
  pause: number | null;
  chance: LeveledValue;
  effects: readonly LeveledEffect[];
}

export interface TouchArea {
  id: string;
  shapes: readonly AreaShape[];
}

export interface TradeDiscount {
  id: string;
  name: string | null;
  tradeMenuName: string | null;
  valueMultiplier: number;
  appliesToBuying: boolean;
  appliesToSelling: boolean;
}

export interface TrainingCost {
  isAttribute: boolean;
  level: number;
  cost: number;
}

export interface Trait {
  id: string;
  name: string | null;
  description: string | null;
  longDescription: string | null;
  icon: Icon | null;
  requirement: Requirement | null;
}

export interface TravelRoute {
  place: Ref;
  cost: number;
}

export interface Tutorial {
  id: string;
  title: string | null;
  text: string | null;
  imageSha256: string | null;
}

export interface UsableObject {
  id: string;
  hasSavedId: boolean;
  position: Position;
  presentAtStart: boolean;
  objectName: string;
  uses: readonly string[];
  prompt: string | null;
}

export interface Vines {
  id: string;
  hasSavedId: boolean;
  position: Position;
  presentAtStart: boolean;
  weakTo: string | null;
  harmedBy: string | null;
  health: number;
  experience: number;
}

export interface WakingBlow {
  radius: number;
  wakesWithin: number | null;
  damageMultiplier: number;
  damageForm: string;
  effects: readonly AttackEffect[];
}

export interface Weapon {
  kind: WeaponKind;
  damage: number;
  attribute: Ref | null;
  heavyAttackMultiplier: number | null;
  criticalChance: number | null;
  criticalMultiplier: number | null;
  stunChance: number | null;
  stealthMultiplier: number | null;
  bleedChance: number | null;
  bleedMultiplier: number | null;
  bleedEffect: AppliedEffect | null;
  pierceChance: number | null;
  piercePercent: number | null;
  staggerMultiplier: number | null;
  knockback: number | null;
  heavyKnockback: number | null;
  speedMultiplier: number | null;
  canBlock: boolean | null;
  canParry: boolean | null;
  blockStaminaMultiplier: number | null;
  quickAttackStaminaMultiplier: number | null;
  heavyAttackStaminaMultiplier: number | null;
  aimingSpeedMultiplier: number | null;
  parrySeconds: number | null;
  falloffDistance: number | null;
  falloff: number | null;
  recoverChance: number | null;
  staysInTargetChance: number | null;
}

export type WeaponKind =
  | "melee"
  | "bow"
  | "arrow"
  | "thrown";

export interface WeightRange {
  from: number;
  to: number;
  weight: number;
}
