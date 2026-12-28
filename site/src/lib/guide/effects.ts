// The effects that a player can have without choosing them or put on an enemy, for Demo 0.0.10.91. sources.md beside
// this file names the evidence. Potions, food and worn items explain their effects on their own pages.

export interface Effect {
  /** Pages and the search lead to it. */
  id: string;
  /** As the game calls it on the screen, and in `effects.json`, which holds its icon. */
  name: string;
  text: string;
  /** A potion with the same effect, whose icon stands for it. Only for one that `effects.json` lacks. */
  iconOf?: string;
}
export const effectGroups: readonly { id: string; title: string; effects: readonly Effect[] }[] = [
  {
    id: "on-you",
    title: "On you",
    effects: [
      {
        id: "overburdened",
        name: "Overburdened",
        text: "You carry too much and move at half speed until you drop, sell or store something.",
      },
      {
        id: "exhausted",
        name: "Exhausted",
        text: "Your Stamina ran out, so you move at half speed for 2 seconds.",
      },
      {
        id: "dirty",
        name: "Dirty",
        text: "You have 1 less Charisma until you get wet. Every physical hit you take has a 10% chance to make you dirty.",
      },
      {
        id: "wet",
        name: "Wet",
        text: "Puts out fire and washes off dirt. You get wet in water, in the rain and from the shots of Red Ogobis and Treasured Ogobis.",
      },
      {
        id: "bubble-dew",
        name: "Bubble Dew",
        text: "A weather that makes you take 1% less physical damage.",
      },
      {
        id: "on-fire",
        name: "Fire",
        text: "A campfire sets you on fire. You take 5 damage per second until 4 seconds after you leave it, or until you get wet.",
      },
      {
        id: "slowed",
        name: "Frost",
        text: "Sacks hang from the ceiling of the Katsowa Coastal Cavern. If one bursts within 3 m of you, you move at half speed for 6 seconds.",
      },
      {
        id: "speed-effect",
        name: "Speed",
        iconOf: "potion-of-speed",
        text: "You move faster for 12 seconds after you step into the glowing sparks beside the Ogobi statue in the Katsowa Coastal Cavern.",
      },
      {
        id: "jump-effect",
        name: "Jump",
        iconOf: "potion-of-jump",
        text: "You jump higher for 10 seconds after you step into the glowing sparks in the Bubbledew Cavern.",
      },
      {
        id: "well-rested",
        name: "Well Rested",
        text: "You slept in Chasa's house. For 36 minutes, you get only 1% of all XP, so a Hollow Horn gives 1 XP instead of 10.",
      },
    ],
  },
  {
    id: "on-enemies",
    title: "On enemies",
    effects: [
      {
        id: "bleeding",
        name: "Bleeding",
        text: "Deals damage over time. Daggers and katanas can cause it with heavy attacks and bows with any shot. The Shell Throwing Blade always does.",
      },
      {
        id: "stunned",
        name: "Stunned",
        text: "The enemy can't move or attack. A parry stuns it for 1.5 seconds. Heavy attacks with greataxes and Throwing Potions of Stun can do it too.",
      },
      {
        id: "frost",
        name: "Frost",
        text: "Halves the enemy's speed and deals damage over time. Frost Shot, Ice Spike and weapons with Frost cause it.",
      },
      {
        id: "fire",
        name: "Fire",
        text: "Deals damage over time until the enemy gets wet. Firebolt, Fireball and weapons with Burning cause it.",
      },
      {
        id: "shock",
        name: "Shock",
        text: "Deals damage over time, and more of it if the enemy is wet. Shock Bolt, Shock Wave and weapons with Shock cause it.",
      },
      {
        id: "poison",
        name: "Poison",
        text: "Deals damage over time. Throwing Potions of Poison cause it.",
      },
      {
        id: "blind",
        name: "Blind",
        text: "The enemy sees less far for 10 seconds. Throwing Potions of Blind cause it.",
      },
    ],
  },
];

/** What their texts name, by the page that it leads to. */
export const effectLinks: Readonly<Record<string, string>> = {
  "Katsowa Coastal Cavern": "/places/katsowa-coastal-cavern",
  "Bubbledew Cavern": "/places/bubbledew-cavern",
  Chasa: "/people/chasa",
  "Hollow Horn": "/creatures/hollow-horn",
  "Red Ogobis": "/creatures/red-ogobi",
  "Treasured Ogobis": "/creatures/treasured-ogobi",
  "Shell Throwing Blade": "/items/shell-throwing-blade",
  parry: "/game-mechanics#blocking",
  "Throwing Potions of Stun": "/items/throwing-potion-of-stun-i",
  "Throwing Potions of Poison": "/items/throwing-potion-of-poison",
  "Throwing Potions of Blind": "/items/throwing-potion-of-blind",
  "Frost Shot": "/spells/frost-shot",
  "Ice Spike": "/spells/ice-spike",
  Firebolt: "/spells/firebolt",
  Fireball: "/spells/fireball",
  "Shock Bolt": "/spells/shock-bolt",
  "Shock Wave": "/spells/shock-wave",
};
