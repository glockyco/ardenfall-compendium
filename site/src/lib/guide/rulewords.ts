import { rulesRoute } from "../site.ts";

/**
 * What players type to find a rule of the full game, by the id of a topic, of a note or of an effect. The names and the
 * texts themselves are searched anyway.
 */
const words: Readonly<Record<string, string>> = {
  saving:
    "save saves saving savegame quicksave quickload autosave load die dies died dying death dead respawn lose penalty",
  "cannot-save": "disabled blocked greyed",
  dying: "die dies died dying death dead penalty respawn lose drop corpse",
  difficulty: "difficulty easy hard hardcore normal mode",
  saves: "demo progress progression transfer carry over keep folder file",
  healing: "heal health regeneration regenerate regen hp restore healer cure sleep bed",
  "two-potions": "stack stacking",
  resting: "rest wait waiting time pass sleep sleeping camp camping bedroll",
  "cannot-rest": "blocked disabled",
  "well-rested": "sleep sleeping bed inn rested",
  day: "day night hour hours clock morning length long",
  night: "night dark darkness torch lamp light lantern vision see",
  moon: "moon kissed night door hours",
  respawning: "respawn respawning reset refill restock regrow back corpse body loot",
  levels:
    "level up leveling xp experience exp skill point points attribute max maximum cap highest grind",
  respec: "respec reset skills attributes retrain change undo redo class build race traits",
  attributes: "stats cap maximum max",
  skills: "requirement requirements needed low",
  training: "trainer train teach teacher learn",
  "enemy-levels": "dangerous danger scale scaling strong hard enemy enemies level region area",
  replies: "reply dialogue dialog check checks choice speech fail",
  fighting: "fight combat battle damage formula calculation heavy attack hit chance miss",
  blocking: "block parry shield defend counter",
  dodging: "dodge evade roll",
  "damage-kinds":
    "weakness weak resistance resistant immune magic magical element elemental fire frost shock poison physical damage type",
  stagger: "stagger stun",
  stamina: "stamina tired empty refill",
  weapons:
    "weapon type types crit critical sword knife spear mace hammer dagger katana greatsword greataxe",
  bows: "bow aim arrow arrows ammo archery headshot longbow shortbow range",
  throwing: "throw star knife headshot",
  armor: "armour defense defence threshold reduction protection rating shield",
  "armor-kinds": "light heavy mage speed slow",
  durability:
    "repair broken break breaks wear worn fix blacksmith smith repairing degrade maintenance",
  enchantments: "enchant enchantment enchanting enchanted disenchant craft crafting upgrade",
  spells: "spell magic learn cast casting spellbook slate stave staff scroll mage",
  mana: "mana refill regen regenerate regeneration restore",
  effects: "status effect effects debuff debuffs buff buffs icon icons condition",
  moving: "move movement run sprint walk speed jump swim swimming climb",
  falling: "fall damage height drop levitation fly flying flight",
  breath: "drown drowning underwater water oxygen air dive diving swim",
  weight: "encumbered overweight carry capacity inventory heavy limit",
  storage: "storage stash bank chest home container store",
  sneaking: "sneak stealth crouch hide hidden detected detection noticed",
  unnoticed: "backstab assassinate surprise stealth sneak attack multiplier",
  noise: "footsteps sound loud hear hearing muffle",
  lockpicking: "lock locked lockpick lockpicks pick door chest key open unlock chance",
  "owned-locks": "key",
  bounty:
    "crime jail prison guard guards arrest arrested murder kill killing steal stealing stole thief theft pay fine witness wanted attack attacked hostile angry",
  stolen: "steal stealing stole fence sell confiscated confiscation illegal contraband back",
  pickpocketing: "pickpocket steal pocket",
  "crime-reputation": "faction standing",
  money:
    "money rich earn make trade trading price prices buy sell selling merchant merchants gold coin coins haggle vendor shop",
  selling: "sell merchant gold broke no",
  stock: "restock stock inventory refresh goods",
  brewing:
    "brew brewing cook cooking craft crafting alchemy bench table station pot recipe recipes where make",
  ingredients: "ingredient herb kind fail",
  "recipe-skill": "recipe requirement",
  anywhere: "portable backpack",
  potions: "potion food strength weak alchemy drink eat",
  stacking: "stack twice duration",
  reputation: "reputation faction factions standing opinion relationship guild join like",
  "first-impression": "charisma clothes disposition",
  "bad-opinion": "fail dislike hate hated despised angry forgive refuse",
  travel: "fast travel boat ferry ride mount horse carriage transport map caravan stranger",
  "mark-recall": "teleport teleportation fast travel portal",
  controls:
    "control keybind keybinds key keys binding bindings keyboard mouse controller gamepad button xbox steam deck",
  "third-person": "camera view",
  "map-markers": "marker markers mark pin waypoint note",
  "field-of-view": "fov brightness bright gamma dark settings options",
  quickslots: "quickslot quick slot hotbar hotkey assign equip",
  overburdened: "slow heavy encumbered",
  exhausted: "slow tired",
  dirty: "dirt clean wash soap",
  wet: "water rain",
  bleeding: "bleed",
  stunned: "stun",
  "on-fire": "burning burn",
  slowed: "slow ice cold freeze",
  shocked: "electric lightning",
  poison: "poisoned antidote cure",
};
/** The same by the address of the part. */
export const ruleWords: Readonly<Record<string, string>> = Object.fromEntries(
  Object.entries(words).map(([id, said]) => [`${rulesRoute}#${id}`, said]),
);
