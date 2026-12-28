// What each kind of weapon does in Demo 0.0.10.91 beside the numbers that the documents hold. sources.md in this
// folder names the evidence. `weapons.server.ts` stops the build when a weapon of the documents stands in no kind.

/** What the documents say of the weapons, for the texts. */
export interface WeaponNumbers {
  /** The chance of a heavy attack to make someone bleed, such as `50%`. */
  daggerBleeds: string;
  katanaBleeds: string;
  greataxeStuns: string;
  /** How many times the damage every melee weapon does from hiding. */
  stealth: string;
}

export interface WeaponKind {
  /** The part of the page with its text. Two kinds of bows share one. */
  part: string;
  name: string;
  /** The addresses of the weapons. */
  weapons: readonly string[];
  /** What a melee weapon costs and how fast a player is with it. Null for one that shoots or flies. */
  melee: {
    /** Normal attacks without a break and without a hit, in first person. */
    attacks: number;
    stamina: { attack: number; heavy: number };
    /** In percent of the usual speed, while a player charges a heavy attack. */
    chargeSpeed: number;
  } | null;
  /** What sets the kind apart, on the pages of its weapons. */
  brief: string;
}

export const weaponKinds: readonly WeaponKind[] = [
  {
    part: "daggers",
    name: "Dagger",
    weapons: ["rusted-dagger", "shell-dagger", "wintertide"],
    melee: { attacks: 1.8, stamina: { attack: 7, heavy: 20 }, chargeSpeed: 80 },
    brief: "You dash up to 2 m forward with a heavy attack.",
  },
  {
    part: "katanas",
    name: "Katana",
    weapons: ["rusted-katana", "shell-katana"],
    melee: { attacks: 1.5, stamina: { attack: 7, heavy: 24 }, chargeSpeed: 60 },
    brief: "You dash up to 4 m forward with a heavy attack.",
  },
  {
    part: "greatswords",
    name: "Greatsword",
    weapons: ["rusted-greatsword", "oceanfrost-greatsword"],
    melee: { attacks: 1.4, stamina: { attack: 12, heavy: 26 }, chargeSpeed: 50 },
    brief: "One hit in ten ignores armor.",
  },
  {
    part: "greataxes",
    name: "Greataxe",
    weapons: ["rusted-greataxe", "shell-greataxe"],
    melee: { attacks: 1.1, stamina: { attack: 12, heavy: 30 }, chargeSpeed: 40 },
    brief: "A heavy attack also hits everyone within 2 m of the spot where the axe lands.",
  },
  {
    part: "bows",
    name: "Shortbow",
    weapons: ["old-shortbow", "tsaru-root-shortbow"],
    melee: null,
    brief: "It doesn't slow you down while you aim, and each shot costs 10 Stamina.",
  },
  {
    part: "bows",
    name: "Longbow",
    weapons: ["tsaru-root-longbow"],
    melee: null,
    brief: "You move at half speed while you aim, and each shot costs 50 Stamina.",
  },
  {
    part: "throwing",
    name: "Throwing weapon",
    weapons: ["shell-throwing-blade", "shell-throwing-star"],
    melee: null,
    brief: "You throw it from a quickslot, even with another weapon in your hands.",
  },
];

export const weaponTexts = (n: WeaponNumbers) => [
  {
    id: "daggers",
    title: "Daggers",
    text: `You dash up to 2 m forward with a heavy attack, and the enemy bleeds with a chance of ${n.daggerBleeds}. The game says that daggers are best for attacks from hiding and stun the enemy. In the Demo, they never stun, and like every melee weapon they deal ${n.stealth} times the damage from hiding.`,
  },
  {
    id: "katanas",
    title: "Katanas",
    text: `You dash up to 4 m forward with a heavy attack, even if there is no enemy, and stop in front of the first one. The enemy bleeds with a chance of ${n.katanaBleeds}.`,
  },
  {
    id: "greatswords",
    title: "Greatswords",
    text: "One hit in ten ignores armor. This only helps against people in armor, such as the Wounded Looter, because the creatures in the Demo have almost none.",
  },
  {
    id: "greataxes",
    title: "Greataxes",
    text: `A heavy attack also hits everyone within 2 m of the spot where the axe lands, even if the swing missed them. They take the full damage, and each of them is stunned with a chance of ${n.greataxeStuns}.`,
  },
  {
    id: "bows",
    title: "Bows",
    text: "A shot costs 10 Stamina with a shortbow and 50 with a longbow. Both can shoot 0.8 seconds after you start to aim. You can still shoot when you have no Stamina left. While you aim a longbow, you move at half speed. A shortbow doesn't slow you down.",
  },
  {
    id: "throwing",
    title: "Throwing weapons",
    text: "Put them on a quickslot and press its number to throw one. You can do this once per second, even while you hold another weapon, and it costs no Stamina.",
  },
];
