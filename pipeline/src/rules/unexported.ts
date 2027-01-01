// What the pages say although the export lacks it, each from the files of the game and by the class that uses it. The
// keys are the ids of the rows that the values belong to. Read them again before `strength.ts` accepts a new build.

/** `BowItemData.shootStaminaMultiplier` of the items from which the bows derive. */
export const SHOTS: readonly {
  readonly name: string;
  readonly id: string;
  readonly times: number;
}[] = [
  { name: "shortbow", id: "81bdd08b48e4af64697e2771d68e0632.11400000", times: 0.4 },
  { name: "longbow", id: "908c43a8dc7cb8d4b85c393ec1a5f27b.11400000", times: 0.5 },
];

/** What the events in the animations of a weapon say about its quick attacks. All times are seconds at a speed of 1. */
interface Swing {
  /** When each part ends and the next one can begin: the attacks of a group, or the aiming and the shot of a bow. */
  readonly parts: readonly number[];
  /** How many attacks these parts make. */
  readonly attacks: number;
  /** Whether the player has to click again after them, because only clicks within a group wait for their turn. */
  readonly isGroup: boolean;
  /**
   * How much longer an attack takes that hits, whatever the speed, as measured in 0.8.3.22. `hitStopTime` is only 0.1 and
   * 0.15, but the blade can still be in the target when the animation goes on, and then the game stops it again.
   */
  readonly pause: number;
}
const LONG = { parts: [0.873, 0.937], attacks: 2, isGroup: false } as const;
const BOW: Swing = { parts: [0.761, 0.538], attacks: 1, isGroup: false, pause: 0 };
/**
 * The quick attacks in first person by the item from which a weapon derives, from `MeleeHandStateHandler` and
 * `AimingHandStateHandler`. `combo` ends each attack but the last one of `maxCombos`, which goes on until
 * `attackcomplete`. The speed of a bow never counts.
 */
export const SWINGS: Readonly<Record<string, Swing>> = {
  // Dagger
  "881c2d82a6a69c94cbfdfd9511a1c649.11400000": { parts: [0.45, 0.407, 0.45, 0.85], attacks: 4, isGroup: true, pause: 0 }, // prettier-ignore
  // Katana
  "aa6d0f3ffd50ae2439bbf38619d3b548.11400000": { parts: [0.518, 0.503, 1.033], attacks: 3, isGroup: true, pause: 0 }, // prettier-ignore
  // Greatsword
  "0921d365b43aac34cb396121ae56c7a7.11400000": { ...LONG, pause: 0.11 },
  // Greataxe
  "c1ce3ed3f09f1b543aef923d28e8cb21.11400000": { parts: [1.114, 1.239], attacks: 2, isGroup: false, pause: 0.24 }, // prettier-ignore
  // Club, with the animations of the greatsword
  "1ff928684cab44544b7c51a1d7076fc3.11400000": { ...LONG, pause: 0 },
  // Shortbow and longbow
  "81bdd08b48e4af64697e2771d68e0632.11400000": BOW,
  "908c43a8dc7cb8d4b85c393ec1a5f27b.11400000": BOW,
};
/**
 * The item from which the clubs derive, whose quick attacks hardly ever hit, and the version in which they were tried.
 * `damagePositioning` is a line along the weapon that hits. For a club both of its ends are in the hand.
 */
export const REACHLESS = { id: "1ff928684cab44544b7c51a1d7076fc3.11400000", version: "0.8.3.22" };
/** The game notices the end of a part in the next frame, and the next part begins one frame later. */
const FRAME = 1 / 60;
/** How long it takes on average until someone who clicks ten times a second clicks again. */
const CLICK = 0.05;
/** The seconds that one attack takes with a weapon that hits, at 60 frames a second. `speed` is null for a bow. */
export function secondsFor(base: string, speed: number | null): number | null {
  const swing = SWINGS[base];
  if (swing === undefined) return null;
  const { parts, attacks, isGroup, pause } = swing;
  const frames = parts.reduce((sum, part) => sum + Math.ceil(part / (speed || 1) / FRAME) + 1, 0);
  return (frames * FRAME + (isGroup ? CLICK : 0)) / attacks + pause;
}

/** `KatanaAttackEnchantmentEffect`: how far a heavy attack carries its bearer, in metres for each of the enchantments. */
export const DASHES = {
  /** 10 m per second for 0.2 seconds. */
  "12a3589ca0f27384cbbfec195207c865.11400000": 2,
  /** 20 m per second for 0.2 seconds. */
  "5c7a3f824b1469643bb027c262a5d016.11400000": 4,
} as const;
/** `GreatswordAttackEnchantmentEffect.aoeRange` of the greataxes, in metres. The export has its share of the damage. */
export const SLAM = { enchantment: "fb029aee799e87446bf05f2c73ad4458.11400000", metres: 2 };
/** `WeaponDamageModifyEnchantmentEffect` with `stunnedHitRequired`, which adds a point of damage for each level. */
export const ON_STUNNED = "14cbc65944491c84982f64d50683a3ea.11400000";

/** The `range` of the light in the prefab of a torch, in metres. */
export const TORCH = { item: "1f63f4b22c5358d4e822ed134b67bf87.11400000", metres: 15 };
/** The effect that lets its bearer see in the dark, and nothing else. */
export const NIGHT_EYE = "0682d82672b39f344b65e3bb06e4d87c.11400000";
/** The times of the skies of each `Weather`, as shares of a day: the one of the night begins and ends there. */
export const DARK = { from: 0.8, to: 0.2 };

/**
 * From how far someone who sees `ahead` metres notices a player in front of them, by `NPCSensors` with the curves of
 * `AIBalance` and a visibility of 0.2. Under the sky of the day a player is fully lit, and at night to about 0.13 of
 * that. Crouching and Stealth change each of these by less than a metre.
 */
export const SEEN = { ahead: 20, day: 17, night: 13 };

/**
 * Sparks that help whoever steps into them, by the effect of their `DamageTrigger`, whose strength stands only in its
 * `leveledStatusEffects`. Each was seen to work in 0.8.3.22. The export has others, which wait for that.
 */
export const SPARKS: Readonly<Record<string, { readonly name: string; readonly does: string }>> = {
  "831e97d9199a1e449bb0e716350edcad.11400000": { name: "Healing sparks", does: "restore about 50 health" }, // prettier-ignore
  "ce52b0594cf64394a8ca65d5b06a7614.11400000": { name: "Jump sparks", does: "jump much higher for 10 seconds" }, // prettier-ignore
  "5bb842e83d3c35444b57304de6b7f05c.11400000": { name: "Speed sparks", does: "move faster for 12 seconds" }, // prettier-ignore
  "f914292b27b03e1498d8bfe85d2372c4.11400000": { name: "Intellect sparks", does: "get +5 Intellect for 20 seconds" }, // prettier-ignore
};
/** Those that did nothing when somebody stepped into them, although others with the same effect work. */
export const DEAD_SPARKS: readonly string[] = [
  // In the Waterlogged Cavern.
  "interior_4.0/DamageTrigger/246187_1341_2413",
];
/** What those with another strength do, by the id of their area. */
export const STRONGER_SPARKS: Readonly<Record<string, string>> = {
  // In the Wazumo Ruin.
  "interior_-5.5/DamageTrigger/-291873_3117_319720": "restore about 140 health",
};

/** `AddEffectOnWeatherEffect`: the effect and its level that another one brings while it rains. */
export const IN_RAIN: Readonly<
  Record<string, { readonly effect: string; readonly level: number }>
> = {
  // Storm Cloak brings Enhance Stealth.
  "c480f46fa7122364696d483469c0e595.11400000": { effect: "b2934a06f4124a34a944338603c3d98c.11400000", level: 5 }, // prettier-ignore
};

/** `AlarmBell`, which the game calls Gong: how many metres its sound reaches, and how many are at which place. */
export const GONGS = { metres: 50, at: [["Ishgana", 3], ["Beast Breaker Camp", 1]] } as const; // prettier-ignore

/**
 * `SpawningWhirlpool` in the sea and the `DamageTrigger` in each: from how many metres beside it a player makes it
 * appear, the health that a hit takes at every level, and where each one is, as x and z on the world map.
 */
export const WHIRLPOOLS = {
  within: 12,
  damage: 20,
  // prettier-ignore
  at: [
    [-301.8, -1221.2], [-410.5, -1230], [-353.3, -1244.1], [-335.8, -1279],
    [-381.5, -1217.5], [-300.6, -1321.2], [-298.7, -1263.5], [-181.2, -1266],
    [-33.5, -1200.6], [-18.4, -1221.6], [-74.7, -1285.5], [-22.2, -1135],
    [-66.3, -1186.8], [-62.9, -1149.1], [-18.3, -1166.9], [33.3, -1187.2],
  ] satisfies readonly [x: number, z: number][],
};
