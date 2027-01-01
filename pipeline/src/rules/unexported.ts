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
