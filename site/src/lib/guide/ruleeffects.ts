// The effects that a player can get without choosing them. rules-sources.md beside this file names the evidence. Potions, food and worn items explain their effects on their own pages.
import type { RulesDocument } from "../../../../pipeline/src/publish/document.ts";
import type { EffectGroup } from "./effects.ts";

/** The name of the soap that takes off dirt comes from its page. */
export const ruleEffects = (n: RulesDocument, soap: string): readonly EffectGroup[] => [
  {
    id: "on-you",
    title: "Only on you",
    effects: [
      {
        id: "overburdened",
        name: "Overburdened",
        text: `You are carrying too much, so you move at ${n.overburdened}% of your speed. Drop, sell or store something to get rid of it.`,
      },
      {
        id: "exhausted",
        name: "Exhausted",
        text: "You ran out of Stamina, so you move slowly for 4 seconds.",
      },
      {
        id: "well-rested-effect",
        name: "Well Rested",
        text: `You slept in a rented bed and get ${n.resting.rested.xp}% more XP for ${n.resting.rested.minutes} minutes.`,
      },
      {
        id: "bubble-dew",
        name: "Bubble Dew",
        text: "Bubble dew is a kind of weather. You take 1% less physical damage while it lasts.",
      },
      {
        id: "dirty",
        name: "Dirty",
        text: `You have 1 less Charisma until you get wet or use ${soap}. Every physical hit you take has a ${n.dirty}% chance to make you Dirty. A fall from more than ${n.moving.fall.free} m can do it too, even if it doesn't hurt you.`,
      },
    ],
  },
  {
    id: "on-all",
    title: "On you and your enemies",
    effects: [
      {
        id: "wet",
        name: "Wet",
        text: "Fire goes out and dirt washes off, but shock damage is doubled.",
      },
      {
        id: "bleeding",
        name: "Bleeding",
        text: "It does damage over time. Undead and lifeless enemies can't bleed.",
      },
      { id: "stunned", name: "Stun", text: "You can't move or attack while it lasts." },
      { id: "poison", name: "Poison", text: "It does damage over time." },
      { id: "on-fire", name: "Fire", text: "It does damage over time. Water puts it out." },
      { id: "slowed", name: "Frost", text: "It does damage over time and slows you down." },
      {
        id: "shocked",
        name: "Shock",
        text: "It does damage over time and takes Stamina from you.",
      },
      { id: "blind", name: "Blind", text: "You can't see far." },
      { id: "weakened", name: "Weakened", text: "Your attacks deal less damage." },
    ],
  },
];
