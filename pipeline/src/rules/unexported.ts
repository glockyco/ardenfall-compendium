/**
 * Values of the full game that the export doesn't hold yet. They were read from the files of the game with the class
 * and the member that each comment names. The code of the accepted build uses them in the same way, but the files were
 * those of 0.8.3.22, because Steam had replaced the accepted ones. Extend the mod for them and delete them here.
 */
export const UNEXPORTED = {
  saving: {
    /** `AutoSaver.autoSaveTime`, in minutes. */
    minutes: 5,
    /** The newest one and `GlobalSaveManager.backupCount` older ones, for each kind of save. */
    kept: 4,
  },
  /** `PlayerDifficultyController`, by the names in `OptionsGamePanel`. What a player does and takes, in percent. */
  difficulties: [
    { name: "Exploration", dealt: 150, taken: 75 },
    { name: "Balanced", dealt: 100, taken: 100 },
  ],
  /** `TimeManager`: the minutes that a day would take, the hours of the night and how much faster they go. */
  clock: { minutes: 36, nightFrom: 22, nightTo: 5, nightSpeed: 1.5 },
  /** `MeleeHandStateHandler.parryWindowTime`, the same for each kind of weapon. */
  parrySeconds: 0.3,
  /** `CharacterRace.staggerTime`, the same for every creature and person but the player. */
  staggerSeconds: 2,
  /**
   * `AIBalance.aiSound...`: how loud steps are, what Stealth and crouching make of it, and how loud a sound has to be.
   * The radius is missing, because `MapSettings` differed between two readings.
   */
  hearing: {
    base: 0.1,
    byStealth: 0.1,
    crouch: 0.5,
    crouchByStealth: 0.07,
    run: 2,
    threshold: 0.1,
  },
  /**
   * `MeleeItemData.quickAttackStaminaMultiplier`, `hardAttackStaminaMultiplier` and `aimMoveSpeedMult` of the items
   * from which every weapon of a kind derives. None of those has a value of its own.
   */
  weapons: {
    dagger: { attack: 0.6, heavy: 1, chargeSpeed: 80 },
    katana: { attack: 0.6, heavy: 1.2, chargeSpeed: 60 },
    greatsword: { attack: 1, heavy: 1.3, chargeSpeed: 100 },
    greataxe: { attack: 1, heavy: 1.4, chargeSpeed: 40 },
  },
} as const;
