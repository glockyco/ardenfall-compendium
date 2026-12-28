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
        text: "You have 1 less Charisma until you get wet. Every physical hit you take has a 10% chance to make you dirty. You only see this icon in your inventory.",
      },
      {
        id: "wet",
        name: "Wet",
        text: "Fire goes out and dirt washes off. You get wet in water, in the rain and when a Red Ogobi or Treasured Ogobi shoots you.",
      },
      {
        id: "bubble-dew",
        name: "Bubble Dew",
        text: "You get it from the weather. You take 1% less physical damage.",
      },
      {
        id: "on-fire",
        name: "Fire",
        text: "You catch fire if you walk into a campfire. You take 5 damage per second and keep burning for 4 seconds after you leave it. Water puts the fire out.",
      },
      {
        id: "slowed",
        name: "Frost",
        text: "Some sacks hang from the ceiling in the Katsowa Coastal Cavern. If one bursts within 3 m of you, you move at half speed for 6 seconds.",
      },
      {
        id: "speed-effect",
        name: "Speed",
        iconOf: "potion-of-speed",
        text: "You get it from the glowing sparks next to the Ogobi statue in the Katsowa Coastal Cavern. You move faster for 12 seconds.",
      },
      {
        id: "jump-effect",
        name: "Jump",
        iconOf: "potion-of-jump",
        text: "You get it from the glowing sparks in the Bubbledew Cavern. You jump higher for 10 seconds.",
      },
      {
        id: "well-rested",
        name: "Well Rested",
        text: "You get it when you sleep in Chasa's house. For 36 minutes you only get 1% of the usual XP, for example 1 XP instead of 10 for a Hollow Horn.",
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
        text: "Deals damage over time. You can cause it with a heavy attack from a dagger or katana, or with any shot from a bow. The Shell Throwing Blade always causes it.",
      },
      {
        id: "stunned",
        name: "Stunned",
        text: "The enemy can't move or attack. If you parry its hit, you stun it for 1.5 seconds. You can also stun it with a heavy attack from a greataxe or with a Throwing Potion of Stun.",
      },
      {
        id: "frost",
        name: "Frost",
        text: "The enemy moves at half speed and takes damage over time. Frost Shot, Ice Spike and weapons with Frost cause it.",
      },
      {
        id: "fire",
        name: "Fire",
        text: "Deals damage over time. Water puts the fire out. Firebolt, Fireball and weapons with Burning cause it.",
      },
      {
        id: "shock",
        name: "Shock",
        text: "Deals damage over time. Wet enemies take more. Shock Bolt, Shock Wave and weapons with Shock cause it.",
      },
      {
        id: "poison",
        name: "Poison",
        text: "Deals damage over time. Throwing Potions of Poison cause it.",
      },
      {
        id: "blind",
        name: "Blind",
        text: "The enemy can't see as far for 10 seconds. Throwing Potions of Blind cause it.",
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
