import { said } from "./effects.ts";
import { capitalized } from "./words.ts";

// What the effects of an item do, in as few words as a row has room for. The game writes "On Kill:" and "Increases Attack
// Speed by 15%", and a player asks when and how much: "When you kill someone" and "+15% attack speed". A sentence that
// nobody has reworded stays as the game has it.

/** What sets an effect off. What the game says behind the comma is part of the effect. */
const triggers: [RegExp, string][] = [
  [/^On Kill$/, "When you kill someone"],
  [/^On Hit$/, "On a hit"],
  [/^On Hit \((\S+) chance\)$/, "On a hit, $1 chance"],
  [/^(?:On )?Heavy Attack$/, "On a heavy attack"],
  [/^When Hit by Magic\b.*$/, "When magic hits you"],
  [/^When Hit\b.*$/, "When you are hit"],
];
/** Such as `When you kill someone`. */
export function whenText(when: string): string {
  const during = /^While \p{Lu}\p{Ll}+$/u.exec(when);
  if (during) return capitalized(when.toLowerCase());
  const [form, say] = triggers.find(([one]) => one.test(when)) ?? [];
  return form && say ? when.replace(form, say) : when;
}

/** A number, or the lowest and the highest one of several items. */
const NUMBER = String.raw`[+-]?\d+(?:\.\d+)?%?`;
const N = `(${NUMBER}(?: to ${NUMBER})?)`;
/** How long it lasts, where the game says it. */
const T = `(?: (?:for|over) ${N} seconds?)?`;
const pattern = (source: string) => new RegExp(`^${source.replaceAll("#", N).replaceAll("@", T)}\\.?$`, "iu"); // prettier-ignore

const plus = (number: string) => `+${number.replace(/^\+/, "").replace(/ to \+/, " to ")}`;
const minus = (number: string) => `-${number.replace(/^-/, "").replace(/ to -/, " to ")}`;
const bare = (number: string) => number.replace(/[+-]/g, "");
/** What the game spreads over one second happens at once for a player. */
const over = (seconds: string | undefined, word = "for") => seconds === undefined || (word === "over" && seconds === "1") ? "" : ` ${word} ${seconds} s`; // prettier-ignore

/** What a number of the game's sentences is about. Names of attributes keep their capital. */
const things: Readonly<Record<string, string>> = {
  "crit chance": "critical chance",
  "critical hit chance": "critical chance",
  "bleed chance": "chance to cause bleeding",
  "sneak attack damage": "damage with sneak attacks",
  "experience gained": "XP",
  health: "maximum Health",
  "maximum health": "maximum Health",
  mana: "maximum Mana",
  "maximum stamina": "maximum Stamina",
  stealth: "Stealth",
  stamina: "maximum Stamina",
  "mana regeneration": "Mana regeneration",
  "spell cooldowns": "spell cooldown",
  "physical damage threshold": "physical armor",
  "magic resistance": "magic armor",
  "the strength of your other enchantments": "strength of your other enchantments",
  "max carry weight": "carry weight",
};
const thing = (words: string) =>
  things[words.toLowerCase()] ??
  words.toLowerCase().replace(/^\p{L}+(?= spell power$)/u, capitalized);
const weather = (name: string | undefined) => {
  if (name === undefined) return "";
  const known: Record<string, string> = { rainy: "in the rain", windy: "in strong wind", thunderstorms: "in a thunderstorm" }; // prettier-ignore
  return ` ${known[name.toLowerCase()] ?? `during ${name}`}`;
};
const DURING = String.raw`(?: during (\p{L}+?)(?: weather)?)?`;

type Found = (string | undefined)[];
const sentences: [RegExp, (...found: Found) => string][] = [
  // The same number twice, or a chance and what then happens, are two sentences of the game.
  [/^Restores? (.+?) (\p{L}+)( over 1 second)?\. Restores? \1 (\p{L}+)\3\.?$/u, (by, one, _, other) => `Restores ${by} ${one} and ${other}`], // prettier-ignore
  [/^\+(.+?) (\p{L}+) Damage Protection\. \+\1 (\p{L}+) Damage Protection\.?$/u, (by, one, other) => `${bare(by!)} less ${one!.toLowerCase()} and ${other!.toLowerCase()} damage from each hit`], // prettier-ignore
  [pattern("# chance to stun. Stuns the target@"), (chance, time) => `${chance} chance to stun${over(time)}`], // prettier-ignore
  [pattern("# chance to terrify(?: the attacker)?. Makes the target run away@"), (chance, time) => `${chance} chance to scare them away${over(time)}`], // prettier-ignore
  [pattern("# chance to calm the attacker. Forces the target to leave combat@"), (chance, time) => `${chance} chance that they stop fighting${over(time)}`], // prettier-ignore
  [pattern("# chance to vanish like a mirage. Makes you completely undetectable@. Effect will dissipate upon interacting with the physical plane"), (chance, time) => `${chance} chance that nobody notices you${over(time)}`], // prettier-ignore
  [pattern("Makes you completely undetectable@. Effect will dissipate upon interacting with the physical plane"), (time) => `Nobody notices you${over(time)}, unless you touch something`], // prettier-ignore
];
const parts: [RegExp, (...found: Found) => string][] = [
  [pattern(String.raw`Increases Stealth by # and muffles footsteps by #${DURING}`), (by, quiet, when) => `${plus(by!)} Stealth and ${quiet} quieter footsteps${weather(when)}`], // prettier-ignore
  [pattern(String.raw`Increases (\p{L}+) damage by # on the target@`), (kind, by, time) => `They take ${by} more ${kind} damage${over(time)}`], // prettier-ignore
  [pattern(String.raw`Reduces (\p{L}+) and increases (\p{L}+) by #@`), (less, more, by, time) => `${plus(by!)} ${more} and ${minus(by!)} ${less}${over(time)}`], // prettier-ignore
  [pattern(String.raw`Increases (.+?) by #@${DURING}`), (what, by, time, when) => `${plus(by!)} ${thing(what!)}${over(time)}${weather(when)}`], // prettier-ignore
  [pattern(String.raw`Reduces (.+?) by #@${DURING}`), (what, by, time, when) => `${minus(by!)} ${thing(what!)}${over(time)}${weather(when)}`], // prettier-ignore
  [pattern(String.raw`Enhances the (.+?) (?:attribute|skill) by #@`), (what, by, time) => `${plus(by!)} ${what}${over(time)}`], // prettier-ignore
  [pattern("Restores? # breath@"), (by, time) => `Restores ${by} breath${over(time, "over")}`],
  [pattern(String.raw`Restores # (Health|Mana|Stamina)@`), (by, what, time) => `Restores ${by} ${what}${over(time, "over")}`], // prettier-ignore
  [pattern(String.raw`(?:Absorbs|Transfers) # (\p{L}+) from the target to you@`), (by, what, time) => `You take ${by} ${what} from the enemy${over(time, "over")}`], // prettier-ignore
  [pattern(String.raw`Drains # (\p{L}+) from the target@`), (by, what, time) => `They lose ${by} ${what}${over(time, "over")}`], // prettier-ignore
  [pattern(String.raw`Slows down and applies # (\p{L}+) Damage@`), (by, kind, time) => `Slows and deals ${by} ${kind} damage${over(time, "over")}`], // prettier-ignore
  [pattern(String.raw`Applies # (\p{L}+) Damage and reduces Stamina by #@`), (by, kind, less, time) => `Deals ${by} ${kind} damage and drains ${bare(less!)} Stamina${over(time, "over")}`], // prettier-ignore
  [pattern(String.raw`Applies # (\p{L}+) Damage, spreading to nearby targets@`), (by, kind) => `${by} ${kind} damage, also to others nearby`], // prettier-ignore
  [pattern(String.raw`Applies # (\p{L}+) Damage@`), (by, kind, time) => `${by} ${kind} damage${over(time, "over")}`], // prettier-ignore
  [pattern(String.raw`Heavy attack deals (\p{L}+) Damage`), (kind) => `The hit deals ${kind} damage too`], // prettier-ignore
  [pattern(String.raw`(Stealth|Heavy) attacks deal # damage`), (kind, by) => `${plus(by!)} damage with ${/stealth/i.test(kind!) ? "sneak" : "heavy"} attacks`], // prettier-ignore
  [pattern(String.raw`Deals # damage to (.+?)`), (by, whom) => `${plus(by!)} damage to ${whom!.toLowerCase().replace("targets", "enemies")}`], // prettier-ignore
  [pattern("Ignores # of the target's armor"), (by) => `Ignores ${by} of the enemy's armor`],
  [pattern(String.raw`Heavy attacks also strike enemies within (.+?)\s?m of the impact for # damage`), (far, by) => `Heavy attacks also hit everyone within ${far} m for ${by} of the damage`], // prettier-ignore
  [pattern(String.raw`# (Physical|Magic|Ranged|Melee) Damage Protection@`), (by, kind, time) => `${bare(by!)} less ${kind!.toLowerCase()} damage from each hit${over(time)}`], // prettier-ignore
  [pattern(String.raw`# Incoming (\p{L}+) Damage@`), (by, kind, time) => `You take ${bare(by!)} more ${kind} damage${over(time)}`], // prettier-ignore
  [pattern("# Outgoing Damage from the target@"), (by, time) => `They deal ${bare(by!)} less damage${over(time)}`], // prettier-ignore
  [pattern(String.raw`(?:Adds )?# (\p{L}+)(?: Damage)? Resistance@`), (by, kind, time) => `${plus(by!)} ${kind} resistance${over(time)}`], // prettier-ignore
  [pattern("# Fall Speed"), (by) => `${by} fall speed`],
  [pattern("# Max Carry Weight@"), (by, time) => `${by} carry weight${over(time)}`],
  [pattern(String.raw`# Weight Capacity for (.+?)`), (by, what) => `${by} carry weight for ${what!.toLowerCase()}s`], // prettier-ignore
  [pattern("Raises your night vision@"), (time) => `You see better in the dark${over(time)}`],
  [pattern("Muffles footsteps by #@"), (by, time) => `${by} quieter footsteps${over(time)}`],
  [pattern("Makes you # less (?:visually )?detectable@"), (by, time) => `${by} harder to see${over(time)}`], // prettier-ignore
  [pattern(String.raw`Reflects # of (\p{L}+) damage back to the attacker, up to #`), (by, kind, most) => `Reflects ${by} of ${kind} damage, up to ${most}`], // prettier-ignore
  [pattern("Slows the target by #@"), (by, time) => `Slows them by ${by}${over(time)}`],
  [pattern("Stops the target in place@"), (time) => `Holds them in place${over(time)}`],
  [pattern("Limits the view distance for the target@"), (time) => `Blinds them${over(time)}`],
  [pattern("Stuns the target@"), (time) => `Stuns them${over(time)}`],
  [pattern("Removes any active Fire effects, but increases Shock Damage on the target by #"), (by) => `Puts out fire, but they take ${by} more Shock damage`], // prettier-ignore
  [pattern(String.raw`Adds # seconds? of lifetime to your (summoned|necromanced) companions`), (by, kind) => `${/^s/i.test(kind!) ? "Your summoned creatures" : "The dead you raised"} stay ${by} s longer`], // prettier-ignore
  [pattern(String.raw`Summons # (lightning orbs|spirits) (?:that hover around you|to protect you)@`), (by, what, time) => `Summons ${Number(by) < 1 ? "" : `${by} `}${what}${over(time)}`], // prettier-ignore
  [pattern("Raises the relationship of everyone towards you by #"), (by) => `Everyone likes you ${by} points more`], // prettier-ignore
  [pattern("Raises the relationship towards you of everyone Neutral or better by #"), (by) => `Everyone at Neutral or better likes you ${by} points more`], // prettier-ignore
  [pattern("Lowers the relationship towards you of everyone who dislikes them by #"), (by) => `Everyone who dislikes you likes you ${by} points less`], // prettier-ignore
  [pattern("(Dodging|Sprinting) costs you # less Stamina@"), (what, by, time) => `${what} costs ${by} less Stamina${over(time)}`], // prettier-ignore
  [pattern(String.raw`Allows you to (brew potions|cook food) at any time through the Journal menu`), (what) => `You can ${what} anywhere, from your journal`], // prettier-ignore
  [pattern("Fall slowly@"), (time) => `You fall slowly${over(time)}`],
  [pattern("Slows you by #@"), (by, time) => `Slows you by ${by}${over(time)}`],
];

function found(all: typeof parts, text: string): string | undefined {
  for (const [form, say] of all) {
    const [whole, ...own] = form.exec(text) ?? [];
    if (whole !== undefined) return say(...own);
  }
  return undefined;
}

/** The effect in a few words, each sentence for itself. It can hold numbers for several items, as `merged` writes them. */
export function shortText(text: string): string {
  const whole = found(sentences, text.trim());
  const told = whole === undefined ? text.trim().split(/(?<=\.)\s+(?=[\p{Lu}+-])/u) : [whole];
  // Every time in a row of effects is written alike.
  const inShort = (one: string) => found(parts, one) ?? one.replace(/(\d) seconds?\b/g, "$1 s");
  return told.map((one) => said(capitalized(inShort(one)))).join(" ");
}
