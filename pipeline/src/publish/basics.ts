import type { Action, Balance, Item } from "../../../contract/generated/snapshot.ts";
import { balanceNumber } from "../rules/checks.ts";
import { FULL, skillForFull } from "../rules/scaling.ts";
import { FAILED_CHECK } from "../rules/standings.ts";
import type { LoadedSnapshot } from "../snapshot/load.ts";
import type { Link, RulesDocument } from "./document.ts";
import type { Published } from "./site.ts";
import { shownText } from "./text.ts";

/** Hits and armor as a player meets them: a whole set gives up to about 20 at the start. */
const RATINGS = [5, 10, 20];
const HITS = [10, 20, 40, 80];
/** How much of a stealthy walk the page compares. */
const STEALTH = [3, 10, 25];

/** The items from which every weapon of a kind derives. The game has no name for a kind that a player reads. */
const KINDS = [
  ["Dagger", "dagger", "881c2d82a6a69c94cbfdfd9511a1c649.11400000"],
  ["Katana", "katana", "aa6d0f3ffd50ae2439bbf38619d3b548.11400000"],
  ["Greatsword", "greatsword", "0921d365b43aac34cb396121ae56c7a7.11400000"],
  ["Greataxe", "greataxe", "c1ce3ed3f09f1b543aef923d28e8cb21.11400000"],
] as const;
/** What the code of the game names itself: `ClockUI.campingSuppliesItem`, and the effects that it puts on a player. */
const SUPPLIES = "b65a6fa6f53a1474e83f202c0a8cd6dd.11400000";
const WELL_RESTED = "785d912034ad5a7418f958d6b2d559b8.11400000";
const OVERBURDENED = "df51e587cf5149a47b8a6f93314a8c3c.11400000";

const whole = (share: number) => Math.round(share * 100);
const tenths = (value: number) => Math.round(value * 10) / 10;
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

/** The rules that both games have, for the levels that a player reaches. */
export function sharedRules(
  { snapshot: { balance }, rules }: LoadedSnapshot,
  levels: readonly number[],
) {
  const number = (name: string) => balanceNumber(balance, `RPGBalance.${name}`);
  const old = (name: string) => balanceNumber(balance, `RPGBalanceLegacy.${name}`);
  const one = (...names: string[]) => same(names.map(number), names.join(", "));
  const potion = rules.strength.curve("potion");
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
    fullAlchemy: given(potion && skillForFull(potion, FULL.attribute), "with which Alchemy a potion has its full strength"), // prettier-ignore
    belowSkill: {
      item: whole(one("meleeDamageMinimumSkillMultiplier", "bowDamageMinimumSkillMultiplier", "throwingDamageMinimumSkillMultiplier", "armorRatingMinimumSkillMultiplier", "spellLevelMinimumSkillMultiplier")), // prettier-ignore
      enchantments: whole(number("itemEnchantmentMinimumSkillMultiplier")),
    },
    broken: {
      item: whole(one("meleeDamageNoDurabilityMultiplier", "bowDamageNoDurabilityMultiplier", "armorRatingNoDurabilityMultiplier", "spellLevelNoDurabilityMultiplier")), // prettier-ignore
      enchantments: whole(number("itemEnchantmentNoDurabilityMultiplier")),
    },
    levels: levels.map((level) => ({ level, xp: rules.experienceAfter(level) })),
    moving: movingOf(number, old),
  };
}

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

/** `CharacterStatsController.GetMoveSoundIntensity` and `NPCSensors.OnAISoundDetect`. */
function hearing(balance: Balance): RulesDocument["hearing"] {
  const [base, byStealth, crouch, crouchByStealth, run, threshold] = [
    "MoveBaseMult",
    "MoveStealthMult",
    "MoveCrouchMult",
    "MoveCrouchStealthMult",
    "MoveRunMult",
    "StrengthThreshold",
  ].map((name) => balanceNumber(balance, `AIBalance.aiSound${name}`)) as [number, number, number, number, number, number]; // prettier-ignore
  const share = (isCrouched: boolean, stealth: number) => {
    const quiet = stealth * byStealth * (isCrouched ? 1 + crouchByStealth * stealth : 1);
    const strength = ((isCrouched ? crouch : run) * base) / Math.max(1, quiet);
    // A sound gets weaker with the root of the distance and ends at its radius.
    return Math.min(1, (strength / threshold) ** 2);
  };
  return [false, true].flatMap((isCrouched) =>
    STEALTH.map((stealth) => ({ isCrouched, stealth, share: whole(share(isCrouched, stealth)) })),
  );
}

/** What a player does and takes in each difficulty of `OptionsGamePanel`, in percent. */
const DIFFICULTIES = [
  ["Exploration", "easy"],
  ["Balanced", "normal"],
] as const;

/** The numbers and names on the page about the rules of the full game. */
export function publishRules({ items }: Published): RulesDocument {
  const { loaded, world, link } = items.context;
  const { snapshot, rows, rules } = loaded;
  const { balance } = snapshot;
  const number = (name: string) => balanceNumber(balance, `RPGBalance.${name}`);
  const old = (name: string) => balanceNumber(balance, `RPGBalanceLegacy.${name}`);
  const ofWorld = (name: string) => balanceNumber({ values: snapshot.worldNumbers }, name);
  const shared = sharedRules(
    loaded,
    Array.from({ length: number("levelCap") - 1 }, (_, index) => index + 1),
  );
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
  const stockDays = new Set(snapshot.shops.map(({ id }) => rules.stockDays(id)));
  return {
    ...shared,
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
    hearing: hearing(balance),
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
      goods: same([...stockDays], "new goods"),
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
      const conditions = presentAtStart ? world.marksAt(position) : null;
      return conditions === null ? [] : [{ craft, name: given(shownText(name), "the name of a place for brewing"), place: world.link(position), spot: world.spot(position), conditions }]; // prettier-ignore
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
