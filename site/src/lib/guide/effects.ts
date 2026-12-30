// The effects that a player can have without choosing them or put on an enemy, for Demo 0.0.10.91. sources.md beside
// this file names the evidence. Potions, food and worn items explain their effects on their own pages.

import type { NotePicture } from "./topics.ts";

export interface Effect {
  /** Pages and the search lead to it. */
  id: string;
  /** As the game calls it on the screen, and in `effects.json`, which holds its icon. */
  name: string;
  text: string;
  /** A potion with the same effect, whose icon stands for it. Only for one that `effects.json` lacks. */
  iconOf?: string;
}
export interface EffectGroup {
  id: string;
  title: string;
  effects: readonly Effect[];
}
export const effectGroups: readonly EffectGroup[] = [
  {
    id: "on-you",
    title: "On you",
    effects: [
      {
        id: "overburdened",
        name: "Overburdened",
        text: "You're carrying too much, so you move at half speed. Drop, sell or store something to get rid of it.",
      },
      {
        id: "exhausted",
        name: "Exhausted",
        text: "You ran out of Stamina, so you move at half speed for 2 seconds.",
      },
      {
        id: "dirty",
        name: "Dirty",
        text: "You have 1 less Charisma until you get wet. Every physical hit you take has a 10% chance to make you dirty. A loading screen recommends soap, but there is none in the Demo. You only see this icon in your inventory.",
      },
      {
        id: "wet",
        name: "Wet",
        text: "Fire goes out and dirt washes off. You get wet in water, in the rain and when a Red Ogobi or Treasured Ogobi shoots you.",
      },
      {
        id: "bubble-dew",
        name: "Bubble Dew",
        text: "Bubble dew is a kind of weather on the coast. You take 1% less physical damage while it lasts.",
      },
      {
        id: "on-fire",
        name: "Fire",
        text: "You catch fire if you walk into a campfire. You take 5 damage per second and keep burning for 4 seconds after you leave it. Water puts the fire out.",
      },
      {
        id: "slowed",
        name: "Frost",
        text: "Sacks hang from the ceiling in some spots of the Katsowa Coastal Cavern. If one bursts within 3 m of you, you move at half speed for 6 seconds.",
      },
      {
        id: "speed-effect",
        name: "Speed",
        iconOf: "potion-of-speed",
        text: "Step into the glowing sparks next to the Ogobi statue in the Katsowa Coastal Cavern to move faster for 12 seconds.",
      },
      {
        id: "jump-effect",
        name: "Jump",
        iconOf: "potion-of-jump",
        text: "Step into the glowing sparks in the Bubbledew Cavern to jump higher for 10 seconds.",
      },
      {
        id: "well-rested",
        name: "Well Rested",
        text: "You get it when you sleep in Chasa's house. The effect should give you more XP, but in the Demo it does the opposite. For 36 minutes you only get 1% of the usual XP, for example 1 XP instead of 10 for a Hollow Horn.",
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
        text: "The enemy takes damage over time. You can cause it with a heavy attack from a dagger or katana, or with any shot from a bow. The Shell Throwing Blade always causes it.",
      },
      {
        id: "stunned",
        name: "Stunned",
        text: "The enemy can't move or attack. If you parry its hit, you stun it for 1.5 seconds. You can also stun it with a heavy attack from a greataxe or with a Throwing Potion of Stun.",
      },
      {
        id: "frost",
        name: "Frost",
        text: "The enemy moves at half speed and takes damage over time. You cause it with Frost Shot, Ice Spike and weapons with Frost.",
      },
      {
        id: "fire",
        name: "Fire",
        text: "The enemy takes damage over time, but water puts the fire out. You cause it with Firebolt, Fireball and weapons with Burning.",
      },
      {
        id: "shock",
        name: "Shock",
        text: "The enemy takes damage over time, and more if it's wet. You cause it with Shock Bolt, Shock Wave and weapons with Shock.",
      },
      {
        id: "poison",
        name: "Poison",
        text: "The enemy takes damage over time. You cause it with Throwing Potions of Poison. If you're poisoned yourself, you can go to Zoa. A loading screen recommends a Poison Antidote, but there is none in the Demo.",
      },
      {
        id: "blind",
        name: "Blind",
        text: "The enemy can't see as far for 10 seconds. You cause it with Throwing Potions of Blind.",
      },
    ],
  },
];

/** What their texts name, by the page that it leads to. */
export const effectLinks: Readonly<Record<string, string>> = {
  "Katsowa Coastal Cavern": "/places/katsowa-coastal-cavern",
  "Bubbledew Cavern": "/places/bubbledew-cavern",
  Chasa: "/people/chasa",
  Zoa: "/people/zoa",
  "Hollow Horn": "/creatures/hollow-horn",
  "Red Ogobi": "/creatures/red-ogobi",
  "Treasured Ogobi": "/creatures/treasured-ogobi",
  "Shell Throwing Blade": "/items/shell-throwing-blade",
  parry: "/game-mechanics#blocking",
  "Throwing Potion of Stun": "/items/throwing-potion-of-stun-i",
  "Throwing Potions of Poison": "/items/throwing-potion-of-poison",
  "Throwing Potions of Blind": "/items/throwing-potion-of-blind",
  "Frost Shot": "/spells/frost-shot",
  "Ice Spike": "/spells/ice-spike",
  Firebolt: "/spells/firebolt",
  Fireball: "/spells/fireball",
  "Shock Bolt": "/spells/shock-bolt",
  "Shock Wave": "/spells/shock-wave",
};
/** Where the icons of the effects stand. */
export const effectShots: readonly NotePicture[] = [
  {
    name: "effects-play",
    caption: "While you play",
    alt: "The icons of Bubble Dew, Wet and Speed to the left of the small map",
  },
  {
    name: "effects-inventory",
    caption: "In your inventory",
    alt: "The name, the remaining time and the description of Wet above its icon",
  },
  {
    name: "effects-enemy",
    caption: "On an enemy",
    alt: "The icons of Frost and Bleeding below the health bar of a Hollow Horn",
  },
];
