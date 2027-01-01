import type {
  Action,
  Balance,
  Item,
  Map as MapRow,
  Snapshot,
} from "../../../contract/generated/snapshot.ts";
import { balanceNumber } from "../rules/checks.ts";
import { newCharacter } from "../rules/prices.ts";
import { FULL, type Learned, shareOf as shareAt, skillForFull } from "../rules/scaling.ts";
import { FAILED_CHECK } from "../rules/standings.ts";
import { DARK, DASHES, NIGHT_EYE, ON_STUNNED, SEEN, secondsFor, SHOTS, SLAM, TORCH } from "../rules/unexported.ts"; // prettier-ignore
import type { Link, RulesDocument } from "./document.ts";
import type { Published } from "./site.ts";
import { shownText, unique } from "./text.ts";

/** Hits and armor as a player meets them: a whole set gives up to about 20 at the start. */
const RATINGS = [5, 10, 20];
const HITS = [10, 20, 40, 80];
/** How much of a stealthy walk the page compares. */
const STEALTH = [3, 10, 25];

/** The item from which the clubs derive. */
const CLUB = "1ff928684cab44544b7c51a1d7076fc3.11400000";
/** The items from which every weapon of a kind derives. The game has no name for a kind that a player reads. */
const KINDS = [
  ["Dagger", "dagger", "881c2d82a6a69c94cbfdfd9511a1c649.11400000"],
  ["Katana", "katana", "aa6d0f3ffd50ae2439bbf38619d3b548.11400000"],
  ["Greatsword", "greatsword", "0921d365b43aac34cb396121ae56c7a7.11400000"],
  ["Greataxe", "greataxe", "c1ce3ed3f09f1b543aef923d28e8cb21.11400000"],
  ["Club", "club", CLUB],
] as const;
/** What the code of the game names itself: `ClockUI.campingSuppliesItem`, and the effects that it puts on a player. */
const SUPPLIES = "b65a6fa6f53a1474e83f202c0a8cd6dd.11400000";
const WELL_RESTED = "785d912034ad5a7418f958d6b2d559b8.11400000";
const OVERBURDENED = "df51e587cf5149a47b8a6f93314a8c3c.11400000";

const whole = (share: number) => Math.round(share * 100);
const tenths = (value: number) => Math.round(value * 10) / 10;
const hundredths = (value: number) => Math.round(value * 100) / 100;
const DAY = 24 * 60 * 60;

function given<T>(value: T | null | undefined, what: string): T {
  if (value === null || value === undefined) throw new Error(`The export doesn't say ${what}.`);
  return value;
}
/** The one value of several, because the page has one sentence for all of them. */
function same<T>(values: readonly T[], what: string): T {
  const [first, ...others] = new Set(values.map((value) => JSON.stringify(value)));
  if (first === undefined || others.length > 0)
    throw new Error(`The page has one value for ${what}, and the game has ${others.length + Number(first !== undefined)}.`); // prettier-ignore
  return JSON.parse(first) as T;
}

const pagedLink = (found: Link | null): Link | null => (found?.address == null ? null : found);

function movingOf(
  number: (name: string) => number,
  old: (name: string) => number,
): RulesDocument["moving"] {
  // `PlayerCharacterInput` lets a player run who presses no key, and calls the faster way a sprint.
  const ofUsual = (name: string) =>
    whole(number(`${name}SpeedMultiplier`) / number("runSpeedMultiplier"));
  /** `CalculateStaminaGrowth` at level 1: the share of the bar that comes back each second. */
  const growth = (agility: number) => {
    const level = number("staminaGrowthAddPerLvl");
    const scaled = level + (level * (agility / FULL.attribute) - level) * number("staminaGrowthAttrScale"); // prettier-ignore
    return number("staminaGrowthAdd") + scaled + number("staminaGrowthAttrMult") * agility;
  };
  // `UpdateBreath`
  const used = number("breathReductionPerSecond");
  return {
    runSpeed: ofUsual("sprint"),
    crouchSpeed: ofUsual("crouch"),
    // `GetBaseSpeed` asks only whether there is a piece.
    heavyArmorSpeed: whole(old("heavyArmorMovementSpeedModifier")),
    jumpStamina: number("staminaJumpCostBase"),
    // Each level adds a tenth of a point.
    dodgeStamina: number("staminaDodgeCostBase"),
    refill: { from: tenths(1 / growth(FULL.attribute)), to: tenths(1 / growth(1)) },
    // `CharacterStatsController.FallDamage`
    fall: {
      free: number("fallDamageDistance"),
      least: number("fallDamageAdder"),
      eachMeter: number("fallDamageMultiplier"),
    },
    // `CalculateRangeStats` and `UpdateBreath`
    breath: {
      seconds: tenths(number("maxBreathAdd") / used),
      eachEndurance: tenths(number("maxBreathAddPerAttr") / used),
      damage: tenths(number("breathDamagePerSecond")),
    },
  };
}

/** `TimeManager`: how many minutes a day of the game takes. The code cuts two numbers to whole ones on the way. */
function minutesOfDay(world: (name: string) => number): number {
  const minutes = world("TimeManager.minutesToOneWorldDay");
  const nightSpeed = world("TimeManager.nightTimeSpeed");
  const night =
    (DAY - world("TimeManager.nightTimeStart") + world("TimeManager.nightTimeEnd")) / DAY;
  const planned = Math.trunc(minutes * (1 - night) + (minutes * night) / nightSpeed);
  const perSecond = Math.trunc(DAY / (planned * 60));
  return Math.round((DAY * (1 - night + night / nightSpeed)) / perSecond / 60);
}

/** Where the map of the game world differs from the one of all interiors. */
function mapsOf({ maps }: Snapshot): { outside: MapRow; inside: MapRow } {
  const outside = maps.filter(({ doorName }) => doorName !== null);
  const inside = maps.filter(({ doorName }) => doorName === null);
  if (outside.length !== 1 || inside.length !== 1) throw new Error("The pages know one map for the world and one for its interiors."); // prettier-ignore
  return { outside: outside[0]!, inside: inside[0]! };
}

/** `CharacterStatsController.GetMoveSoundIntensity` and `NPCSensors.OnAISoundDetect`. */
function hearing(snapshot: Snapshot): RulesDocument["hearing"] {
  const [base, byStealth, crouch, crouchByStealth, usual, run, radius, threshold] = [
    "MoveBaseMult",
    "MoveStealthMult",
    "MoveCrouchMult",
    "MoveCrouchStealthMult",
    "MoveRunMult",
    "MoveSprintMult",
    "MoveRadius",
    "StrengthThreshold",
  ].map((name) => balanceNumber(snapshot.balance, `AIBalance.aiSound${name}`)) as [number, number, number, number, number, number, number, number]; // prettier-ignore
  const { outside, inside } = mapsOf(snapshot);
  const reach = radius * outside.hearingShare;
  const heard = (pace: number, stealth: number) => {
    const quiet = stealth * byStealth * (pace === crouch ? 1 + crouchByStealth * stealth : 1);
    const strength = (pace * base) / Math.max(1, quiet);
    // A sound gets weaker with the root of the distance and ends at its radius.
    return reach * Math.min(1, (strength / threshold) ** 2);
  };
  // The sound comes from a metre above the ground, so nobody hears one that carries less far.
  const shown = (metres: number) => (metres < 1 ? 0 : Math.round(metres));
  const all = Array.from({ length: FULL.skill }, (_, at) => at + 1);
  return {
    steps: STEALTH.map((stealth) => ({
      stealth,
      crouched: shown(heard(crouch, stealth)),
      usual: shown(heard(usual, stealth)),
      running: shown(heard(run, stealth)),
    })),
    silentFrom: given(
      all.find((stealth) => heard(crouch, stealth) < 1),
      "with which Stealth nobody hears a player",
    ),
    inside: whole(inside.hearingShare / outside.hearingShare),
    hidden: whole(Math.max(inside.hearingShareUnseen, outside.hearingShareUnseen)),
  };
}

/** `NPCSensors.IsInViewAngle`, and the distances of `SEEN`. Most races see the same, and the pages of creatures tell of the others. */
function sight(snapshot: Snapshot): RulesDocument["sight"] {
  const kinds = Map.groupBy(
    snapshot.races.flatMap(({ sight: one }) => one ?? []),
    (one) => JSON.stringify(one),
  );
  const [[usual] = []] = [...kinds.values()].toSorted((a, b) => b.length - a.length);
  const { distance, angle, nearAngle, nearDistance } = given(usual, "how far enemies see");
  const { sightShare } = mapsOf(snapshot).outside;
  if (Math.round(distance * sightShare) !== SEEN.ahead) throw new Error("Enemies see another distance than the one for which unexported.ts has its numbers."); // prettier-ignore
  const { day, night } = SEEN;
  return { day, night, angle, near: { angle: nearAngle, metres: nearDistance } };
}

/** What a player does and takes in each difficulty of `OptionsGamePanel`, in percent. */
const DIFFICULTIES = [
  ["Exploration", "easy"],
  ["Balanced", "normal"],
] as const;

/** The numbers and names on the page about the rules of the game. */
export function publishRules({ items }: Published): RulesDocument {
  const { loaded, world, link } = items.context;
  const { snapshot, rows, rules } = loaded;
  const { balance } = snapshot;
  const number = (name: string) => balanceNumber(balance, `RPGBalance.${name}`);
  const old = (name: string) => balanceNumber(balance, `RPGBalanceLegacy.${name}`);
  const one = (...names: string[]) => same(names.map(number), names.join(", "));
  const ofWorld = (name: string) => balanceNumber({ values: snapshot.worldNumbers }, name);
  const paged = (id: string) => pagedLink(link(id));
  /** The one item with a page that fits. */
  const itemWith = (fits: (item: Item) => boolean, what: string): Link =>
    same(
      snapshot.items.flatMap((item) => (fits(item) ? (paged(item.id) ?? []) : [])),
      what,
    );

  const kit = same(
    snapshot.items.flatMap(({ repairKit }) => repairKit ?? []),
    "repair kits",
  );
  // `RepairUILayer.KitCalculateNewDurability`
  if (kit.baseMultiplier !== 1) throw new Error("A repair kit restores another share than the page says."); // prettier-ignore
  const nights = snapshot.dialogues
    .flatMap(({ graph }) => graph.nodes.flatMap(({ actions }) => actions))
    .filter(
      ({ kind, who, effect }: Action) =>
        kind === "applyEffect" && who?.role === "player" && effect?.effect.id === WELL_RESTED,
    ) // prettier-ignore
    .map(({ effect }) => ({ level: effect!.level, seconds: effect!.lifetime }));
  const night = same(nights, "a night in a bed");
  /** The number in the tooltip of an effect at a level. */
  const strengthOf = (id: string, level: number) => {
    const effect = given(rows.effect.get(id), `what the effect ${id} does`);
    const [{ value } = { value: null }, ...others] = effect.tooltip?.values ?? [];
    if (value === null || others.length > 0) throw new Error(`The effect ${effect.name} has another number than the page says.`); // prettier-ignore
    return value.base + value.perLevel * level;
  };

  const [quick, hard, block] = ["QuickAttack", "HardAttack", "Block"].map((what) =>
    number(`staminaMelee${what}Cost`),
  ) as [number, number, number];
  const { strength } = rules;
  const enchantmentsOn = ({ equipment }: Item) => [...(equipment?.enchantments ?? []), ...(equipment?.builtInEnchantments ?? [])]; // prettier-ignore
  const has = (item: Item, id: string) => enchantmentsOn(item).some(({ enchantment }) => enchantment.ref.id === id); // prettier-ignore
  const stunned = snapshot.items.flatMap(
    (item) =>
    paged(item.id) === null ? [] : enchantmentsOn(item).flatMap(({ enchantment: { ref, levels } }) => (ref.id === ON_STUNNED ? (levels[0] ?? []) : [])), // prettier-ignore
  );
  if (stunned.length === 0) throw new Error("No dagger does more damage to someone stunned.");
  // Like every enchantment whose level follows the skill, this one is weaker for a new character.
  const beginner: Learned = {
    attribute: newCharacter(balance).charisma,
    skill: newCharacter(balance).speech,
  };
  const grown = (learned: Learned) => shareAt(strength.curve("enchantment"), { attribute: "", skill: "", minimum: 0 }, learned); // prettier-ignore
  const blockStamina = (id: string, what: string) =>
    Math.round(block * given(rows.item.get(id)?.weapon?.blockStaminaMultiplier, `what a block with ${what} costs`)); // prettier-ignore
  const shareOf = (id: string) => {
    const [first] = rows.enchantment.get(id)?.tooltip?.values ?? [];
    return whole(given(first?.value?.base, "the damage around the blow of a greataxe"));
  };
  const [dagger, katana] = Object.values(DASHES) as [number, number];
  return {
    headshot: old("headDamageMultiplier"),
    bounties: {
      theftTimes: one("stealItemCrimeMod.bounty.multiplier", "ownedStealItemCrimeMod.bounty.multiplier"), // prettier-ignore
      theftLeast: one("stealItemCrimeMod.bounty.minimum", "ownedStealItemCrimeMod.bounty.minimum"),
      lock: one("lockpickOwnedCrimeMod.bounty", "lockpickNotOwnedCrimeMod.bounty"),
      assault: one("damageCrimeMod.bounty", "weakDamageCrimeMod.bounty", "seeDamageCrimeMod.bounty"), // prettier-ignore
      kill: number("seeKillCrimeMod.bounty"),
    },
    guards: {
      stopAt: number("guardApprehendBounty"),
      // `SendToPrisonNode`
      bountyForDay: old("bountyMinPrisonTime") / old("bountyPrisonTime"),
    },
    fullAlchemy: given(skillForFull(strength.curve("potion"), FULL.attribute), "with which Alchemy a potion has its full strength"), // prettier-ignore
    belowSkill: {
      item: whole(one("meleeDamageMinimumSkillMultiplier", "bowDamageMinimumSkillMultiplier", "throwingDamageMinimumSkillMultiplier", "armorRatingMinimumSkillMultiplier", "spellLevelMinimumSkillMultiplier")), // prettier-ignore
      enchantments: whole(number("itemEnchantmentMinimumSkillMultiplier")),
    },
    broken: {
      item: whole(one("meleeDamageNoDurabilityMultiplier", "bowDamageNoDurabilityMultiplier", "armorRatingNoDurabilityMultiplier", "spellLevelNoDurabilityMultiplier")), // prettier-ignore
      enchantments: whole(number("itemEnchantmentNoDurabilityMultiplier")),
    },
    levels: Array.from({ length: number("levelCap") - 1 }, (_, at) => at + 1).map((level) => ({
      level,
      xp: rules.experienceAfter(level),
    })),
    moving: movingOf(number, old),
    saving: {
      minutes: ofWorld("AutoSaver.autoSaveTime") / 60,
      // The newest one and the older ones, for each kind of save.
      kept: 1 + balanceNumber(balance, "GlobalSaveManager.backupCount"),
      enemies: old("restEnemyDistance"),
    },
    difficulties: DIFFICULTIES.map(([name, own]) => ({
      name,
      dealt: whole(ofWorld(`PlayerDifficultyController.${own}DamageOutMultiplier`)),
      taken: whole(ofWorld(`PlayerDifficultyController.${own}DamageInMultiplier`)),
    })),
    resting: {
      supplies: given(paged(SUPPLIES), "what heals someone who rests"),
      day: minutesOfDay(ofWorld),
      rested: {
        xp: whole(strengthOf(WELL_RESTED, night.level) - 1),
        minutes: night.seconds / 60,
      },
    },
    growth: {
      lastLevel: number("levelCap"),
      attribute: { start: number("attributeLevelCapCreation"), most: number("attributeLevelCap") },
      majorSkill: old("levelUpMajorSkillBonus"),
    },
    blocking: {
      damage: whole(old("blockDamageMult")),
      parrySeconds: tenths(
        same(
          KINDS.map(([, kind, id]) => given(rows.item.get(id)?.weapon?.parrySeconds, `how long a parry with a ${kind} takes`)), // prettier-ignore
          "the time of a parry",
        ),
      ),
      parryStuns: old("parryStunTime"),
      above: number("skullEnemyLvlDifference"),
      chance: whole(number("skullEnemyParryChanceMult")),
      club: blockStamina(CLUB, "a club"),
    },
    // `CharacterStatsController.DamagePoint`
    stagger: {
      health: whole(number("staggerHealthPerc")),
      seconds: tenths(same(snapshot.races.map(({ staggerSeconds }) => given(staggerSeconds, "how long a race staggers")), "the time of a stagger")), // prettier-ignore
    },
    armor: {
      least: whole(strength.leastDamage()),
      ratings: RATINGS,
      hits: HITS.map((hit) => ({
        hit,
        left: RATINGS.map((rating) => Math.round(strength.damageAfterArmor(hit, rating))),
      })),
    },
    weapons: KINDS.map(([name, kind, id]) => {
      const weapon = given(rows.item.get(id)?.weapon, `what a ${kind} does`);
      const of = (value: number | null) => given(value, `every number of a ${kind}`);
      return {
        name,
        speed: whole(of(weapon.speedMultiplier)),
        seconds: hundredths(given(secondsFor(id, weapon.speedMultiplier), `how long an attack with a ${kind} takes`)), // prettier-ignore
        heavy: tenths(of(weapon.heavyAttackMultiplier)),
        critical: {
          chance: whole(of(weapon.criticalChance)),
          times: tenths(of(weapon.criticalMultiplier)),
        },
        stealth: tenths(of(weapon.stealthMultiplier)),
        bleeds: whole(of(weapon.bleedChance)),
        stuns: whole(of(weapon.stunChance)),
        stamina: {
          attack: Math.round(quick * of(weapon.quickAttackStaminaMultiplier)),
          heavy: Math.round(hard * of(weapon.heavyAttackStaminaMultiplier)),
          block: Math.round(block * of(weapon.blockStaminaMultiplier)),
        },
        chargeSpeed: whole(of(weapon.aimingSpeedMultiplier)),
      };
    }),
    running: {
      light: number("lightArmorStaminaSprintCost"),
      heavy: number("heavyArmorStaminaSprintCost"),
      pause: number("staminaPauseOnUseTime"),
      emptyPause: number("staminaPauseOnEmptyTime"),
    },
    overburdened: whole(1 - strengthOf(OVERBURDENED, 1)),
    dirty: whole(Number(given(
      snapshot.quests.flatMap(({ variables }) => variables).find(({ name }) => name === "DirtyChance")?.startValue,
      "how likely a hit makes a player Dirty",
    ))), // prettier-ignore
    // `KnowledgeManager.OnCharacterKill`
    journal: [...Map.groupBy(snapshot.knowledge.filter(({ defeatsNeeded }) => defeatsNeeded !== null), ({ defeatsNeeded }) => defeatsNeeded!)]
      .map(([kills, creatures]) => ({ kills, names: creatures.map(({ name }) => given(name, "what the journal calls a creature")).toSorted() }))
      .toSorted((a, b) => a.kills - b.kills), // prettier-ignore
    heavyAttacks: {
      dash: { dagger, katana },
      slam: { metres: SLAM.metres, share: shareOf(SLAM.enchantment) },
    },
    onStunned: {
      from: Math.round(Math.min(...stunned) * grown(beginner)),
      to: Math.round(Math.max(...stunned) * grown(FULL)),
    },
    shots: SHOTS.map(({ name, id, times }) => {
      if (!rows.item.has(id)) throw new Error(`The export has no ${name} any more.`);
      return { name, stamina: Math.round(number("staminaBowCost") * times) };
    }),
    hearing: hearing(snapshot),
    sight: sight(snapshot),
    night: {
      from: Math.round(DARK.from * 24),
      to: Math.round(DARK.to * 24),
      torch: { item: given(paged(TORCH.item), "where a torch is"), metres: TORCH.metres },
      eyes: unique(snapshot.items.flatMap((item) => (has(item, NIGHT_EYE) ? (paged(item.id) ?? []) : [])), ({ address }) => `${address}`), // prettier-ignore
    },
    crime: {
      refusal: number("refuseJailBounty"),
      attackAt: number("guardAttackOnSightBounty"),
      keeps: snapshot.crimeRegions.flatMap(({ prisons }) =>
        prisons.flatMap(({ stolenGoods }) => {
          const chest = stolenGoods === null ? undefined : rows.container.get(stolenGoods.id);
          return chest === undefined ? [] : [world.link(chest.position)];
        }),
      ),
    },
    offences: offencesIn(balance),
    lockpick: itemWith(({ gameClass }) => gameClass === "LockpickItemData", "lockpicks"),
    repair: {
      cost: old("repairDurabilityCost"),
      kit: itemWith(({ repairKit }) => repairKit !== null, "repair kits"),
      uses: given(kit.uses, "how often a repair kit works"),
      points: kit.addedDurability,
      share: whole(kit.addedShare),
    },
    merchants: {
      goods: 1,
      money: number("defaultShopGoldRefreshTime") / DAY,
    },
    brewing: brewingOf(items),
  };
}

/**
 * What `CharacterAIUtility.ApplyCrimeModifier` takes from an opinion where crimes count. The part with `Temp` ends in
 * `OnBountyClear`, and the one with `Perm` stays.
 */
function offencesIn(balance: Balance): RulesDocument["offences"] {
  const lost = (name: string) => -balanceNumber(balance, `RPGBalance.${name}`);
  const sum = (crime: string) => lost(`${crime}.bountyTempRelationship`) + lost(`${crime}.bountyPermRelationship`); // prettier-ignore
  // It follows the value between two ends, and the maximum of a negative number is the smaller loss.
  const theft = (end: "minimum" | "maximum") => ["Temp", "Perm"].reduce((all, part) => all + lost(`ownedStealItemCrimeMod.bounty${part}Relationship.${end}`), 0); // prettier-ignore
  return {
    failedCheck: -FAILED_CHECK,
    kill: sum("seeKillCrimeMod"),
    hit: sum("damageCrimeMod"),
    hitForGood: lost("damageCrimeMod.bountyPermRelationship"),
    theft: { least: theft("maximum"), most: theft("minimum") },
    theftForGood: lost("ownedStealItemCrimeMod.bountyPermRelationship.minimum"),
  };
}

/** Where and with what a player brews and cooks. */
export function brewingOf({
  context,
}: Pick<Published["items"], "context">): RulesDocument["brewing"] {
  const { loaded, world, link } = context;
  const { snapshot, rows } = loaded;
  return {
    stations: snapshot.craftingStations.flatMap(({ craft, name, position, presentAtStart }) => {
      // The calculation of what can be reached follows no place for brewing, only the ground at it.
      const isThere = presentAtStart && world.isReached(position);
      return !isThere ? [] : [{ craft, name: given(shownText(name), "the name of a place for brewing"), place: world.link(position), spot: world.spot(position) }]; // prettier-ignore
    }),
    carried: snapshot.items.flatMap(({ id, equipment }) => {
      const item = pagedLink(link(id));
      if (equipment === null || item === null) return [];
      // `CanAlchemyEnchantmentEffect` and `CanCookEnchantmentEffect` open the same windows as a bench and a pot.
      const own = [...equipment.enchantments, ...equipment.builtInEnchantments];
      const crafts = own.flatMap(({ enchantment }) => (rows.enchantment.get(enchantment.ref.id)?.actions ?? []).flatMap((action) => action.crafts)); // prettier-ignore
      return [...new Set(crafts)].map((craft) => ({ craft, item }));
    }),
    known: snapshot.recipes.flatMap(({ knownAtStart, tab, products }) =>
      (knownAtStart ? products : []).flatMap(({ item: { id } }) => {
        const item = pagedLink(link(id));
        return item === null ? [] : [{ craft: craftOf(tab), item }];
      }),
    ),
  };
}

/** `PotionCraftLayerUI.SelectedPotionTab` */
const craftOf = (tab: string) => {
  if (tab === "Food" || tab === "Drinks") return "cooking" as const;
  if (tab === "DrinkablePotion" || tab === "ThrowingPotion") return "alchemy" as const;
  throw new Error(`Nobody has read where a recipe of the kind "${tab}" is made.`);
};
