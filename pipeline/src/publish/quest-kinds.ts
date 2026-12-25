import type {
  Action,
  ActionKind,
  Check,
  CheckKind,
  Graph,
} from "../../../contract/generated/snapshot.ts";

/**
 * What the pages of quests do with everything that a quest or a conversation can do or ask for: `told` says
 * where a reader finds it, `left` why nobody does, and `missing` what the pages still have to tell.
 */
type Handling =
  { readonly told: string } | { readonly left: string } | { readonly missing: string };

const told = (where: string): Handling => ({ told: where });
const left = (why: string): Handling => ({ left: why });

const ACTIONS: Record<ActionKind, Handling> = {
  setQuestState: told("the steps, the ends and the quests that one closes"),
  setQuestPhase: told("the steps"),
  setObjective: told("the steps"),
  setQuestVariable: told("what later replies and ends ask for"),
  setGraphVariable: told("what later replies ask for"),
  setGlobalVariable: left("only a meeting on the road and two sights set one"),
  triggerQuestEvent: told("the rules of the quest that wait for it"),
  scheduleQuestEvent: left("only a quest that is switched off does"),
  addJournalEntry: told("the steps and the ends"),
  enableRewards: told("the rewards"),
  giveRewards: told("the rewards"),
  changeRelationship: left(
    "an opinion alone makes nobody attack, and a reply that asks for one says so",
  ),
  changeFactionStanding: told("the rewards, for factions that the game shows"),
  changeFactionStance: left("no quest does"),
  changeFactionEnemy: told("a warning at the step"),
  changeHostility: told("a warning at the step, or what is different after an end"),
  changeAlly: left("only a quest that is switched off does"),
  joinFaction: left("only people join, and the hostility beside it says what that means"),
  leaveFaction: left("only an animal leaves, and the step says that it is calm"),
  giveItem: told("the rewards, and the gifts at a step"),
  takeItem: told("the items of a step"),
  changeContainer: told("the place of an item"),
  changeMoney: told("the rewards"),
  giveExperience: told("the rewards"),
  changeHealth: told("who heals a player or gives them a bed after an end"),
  applyEffect: left("a scene, such as falling asleep"),
  removeEffect: left("ends the effect of a scene"),
  openShop: told("who trades with a player after an end"),
  switchShopStock: told("what a merchant sells after the end"),
  switchDiscount: told("how the prices of a merchant change"),
  openTraining: left("no quest decides about it"),
  openTravel: left("no quest decides about it"),
  openInventory: left("no quest decides about it"),
  travel: left("no quest decides about it"),
  startFight: told("the choices"),
  kill: told("the choices"),
  despawn: told("who is gone after an end"),
  spawn: left("a scene, and an item of a quest that is switched off"),
  teleport: left("a scene, and whoever stays there stays in the same town"),
  changeRoutine: told("who works somewhere else after an end"),
  changeDialogue: left("only a quest that is switched off does"),
  changeLock: told("the choice that opens it"),
  changeAppearance: left("only a quest that is switched off does"),
  changeScene: left("lights and sounds"),
  changeWeather: left("the weather changes back by itself"),
  addMapMarker: left("the page has a map of its own"),
  giveAchievement: told("the choices and the rewards"),
  repair: left("a service that no quest decides about"),
  imprison: left("only guards do, for a crime"),
  changeBounty: left("only guards do, for a crime"),
  learnRecipe: left("no quest does"),
  unlockKnowledge: left("no quest does"),
  switchRumour: left("no quest does"),
  showMessage: left("the game shows it on the screen at that moment"),
  showTutorial: left("the game shows it on the screen at that moment"),
  passTime: left("a pause in a scene"),
  startConversation: left("the conversation itself is told"),
  addConversationMember: left("the conversation itself is told"),
  tellRumour: left("small talk"),
  storeValue: left("words that a reply repeats"),
  script: left("only for achievements and for villagers who saw a murder"),
  other: told("by its own name, see KNOWN_OTHERS"),
};

const need = told("what a step or a reply needs");
const rule = told("the ways through the quest");
const moment = left("a moment in a scene, which comes to every player");

const CHECKS: Record<CheckKind, Handling> = {
  any: rule,
  all: rule,
  never: rule,
  constant: rule,
  questState: rule,
  questPhase: rule,
  questObjective: rule,
  questVariable: rule,
  questEvent: rule,
  rewardsEnabled: rule,
  graphVariable: rule,
  once: rule,
  alreadySpoken: rule,
  dead: rule,
  atQuestLocation: rule,
  started: rule,
  questCreated: rule,
  conversation: rule,
  stat: need,
  statPercentage: need,
  trait: need,
  race: told("who can't start a quest, and what a reply needs"),
  faction: need,
  factionStanding: need,
  relationship: need,
  item: need,
  equipped: need,
  money: need,
  bookRead: need,
  effect: need,
  time: need,
  level: need,
  recipeLearned: need,
  detected: need,
  areaCleared: need,
  factionStance: left("no quest asks"),
  enemy: left("no quest asks"),
  character: left("no quest asks"),
  characterTag: left("no quest asks"),
  sneaking: left("no quest asks"),
  swimming: left("no quest asks"),
  inRegion: left("no quest asks"),
  shop: left("no quest asks"),
  discount: left("no quest asks"),
  hostility: told("the fight that sets it off"),
  damaged: told("the fight that sets it off"),
  inCombat: told("the fight that sets it off"),
  packageFlag: left("whether a person is at work changes a greeting"),
  atHome: left("whether a person is at home changes a greeting"),
  chance: left("which of some lines a person says"),
  weather: left("which of some lines a person says"),
  characterGroup: left("who says a line of a group"),
  globalVariable: left("only meetings on the road and sights ask"),
  rumour: left("small talk"),
  guardReaction: left("only guards ask, about a crime"),
  bounty: left("only guards ask, about a crime"),
  pickpocketed: left("only for lines about a theft"),
  tutorialSeen: left("only the hints of the game ask"),
  achievement: left("only the rules of the achievements ask"),
  placeDiscovered: told("the place of a step"),
  atPlace: told("the place of a step"),
  inCell: told("the place of a step"),
  withinDistance: told("the place of a step"),
  lock: told("the door of a step"),
  weaponDrawn: left("a remark about a drawn weapon"),
  spawned: moment,
  message: moment,
  program: moment,
  script: left("only for achievements and for villagers who saw a murder"),
  other: told("by its own name, see KNOWN_OTHERS"),
  unread: told("the build stops, because nobody can read it"),
};

/** The steps and checks without a kind of their own that somebody has read in the rules of the game. */
const KNOWN_OTHERS = new Set([
  // Ends the released demo, and takes a thing out of the world.
  "Ardenfall.UI.DemoTriggerEndMessage",
  "Destroy",
  // Whether a pause of a scene is longer than nothing, and whether its people and things are there yet.
  "GreaterThan",
  "IsInvalid",
  "IsNull",
  "isloaded",
  "GameObject",
  // The door of the step, the strength of a hit and the people of a list.
  "IsLocked",
  "get_IsOpen",
  "Attack",
  "Percentage",
  "Current",
]);

/** What a graph does or asks for that nobody has read in the rules of the game yet. */
export function unknownIn({ nodes }: Graph): string[] {
  const found = new Set<string>();
  const read = (entry: Action | Check | null): void => {
    if (entry === null) return;
    const { kind, name, gameClass } = entry;
    const what = name ?? gameClass;
    if (kind === "unread" || (kind === "other" && !KNOWN_OTHERS.has(what)))
      found.add(`${kind} ${what}`);
    else if ((kind === "all" || kind === "any") && "checks" in entry) entry.checks.forEach(read);
    if (!(kind in ACTIONS) && !(kind in CHECKS)) found.add(kind);
  };
  for (const { condition, trigger, branches, replies, actions } of nodes) {
    for (const one of [condition, trigger, ...actions]) read(one);
    for (const branch of branches) read(branch.condition);
    for (const reply of replies) for (const one of [reply.condition, reply.check, ...reply.actions]) read(one); // prettier-ignore
  }
  return [...found];
}
