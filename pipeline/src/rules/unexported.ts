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
 * `AIBalance` and a visibility of 0.2. Under the sky of the day a player is fully lit, at night to about 0.13 of that,
 * and a torch in the hand adds 0.47. Crouching and Stealth change each of these by less than a metre.
 */
export const SEEN = { ahead: 20, day: 17, night: 13, torch: 16 };

/** `AddEffectOnWeatherEffect`: the effect and its level that another one brings while it rains. */
export const IN_RAIN: Readonly<
  Record<string, { readonly effect: string; readonly level: number }>
> = {
  // Storm Cloak brings Enhance Stealth.
  "c480f46fa7122364696d483469c0e595.11400000": { effect: "b2934a06f4124a34a944338603c3d98c.11400000", level: 5 }, // prettier-ignore
};
