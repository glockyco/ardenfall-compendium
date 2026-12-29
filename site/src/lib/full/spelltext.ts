import { said } from "./effects.ts";
import { capitalized, lower } from "./words.ts";

// What a spell does, in the words of a player. The game writes a line for each part of a spell, such as "Casts Calm on
// the target up to Level 5 on Touch" and "Forces the target to leave combat for 6 seconds". The numbers of a version
// stand in its row, so a sentence here only names what the numbers are about.

const N = String.raw`[\d.]+(?: to [\d.]+)?`;
const pattern = (source: string) => new RegExp(`^${source.replaceAll("#", N)}$`, "iu");
/** Several things do what one does. */
const isMany = (text: string) =>
  /\b(?:several|many|\p{L}+[^s\s]s)\b(?! of\b)/u.test(text.replace(/^\S+/, ""));

/** The sentences that begin with what flies or stands there. */
const leads: [RegExp, (...found: string[]) => string][] = [
  [
    pattern(String.raw`(?:Casts|Forms) short-range (.+) across the ground`),
    (what) => `Sends ${what} a short way along the ground`,
  ],
  [pattern(String.raw`Casts (a cone of .+)`), (what) => `Sends out ${what}`],
  [
    pattern(String.raw`Casts (.+?) short ranged (.+)`),
    (what, of) => `Shoots ${what} ${of} a short way`,
  ],
  [
    pattern(String.raw`Casts ((?:an?|several|many) (?!.* on ).+)`),
    (what) => `Shoots ${what.replace(/\b(slow|fast) moving\b/, "$1")}`,
  ],
  [
    pattern(String.raw`Summons winds to blow targets away`),
    () => "Summons winds that blow targets away",
  ],
];
/** The sentences that say all. `near` is the target of a spell that works on touch. */
const wholes: [RegExp, (near: string, ...found: string[]) => string][] = [
  [
    pattern("Forces the target to leave combat for # seconds?"),
    (near) => `Makes ${near} stop fighting`,
  ],
  [
    pattern("Raises the relationship of the target by # for # seconds?"),
    (near) => `${capitalized(near)} likes you more`,
  ],
  [
    pattern("Destroys targeted dead body to add # seconds? to necromanced companion lifetime"),
    () => "Destroys a dead body, and the one that you raised stays longer",
  ],
  [pattern("Makes the target run away for # seconds?"), (near) => `Makes ${near} run away`],
  [pattern("Flings you in targeted direction"), () => "Flings you where you aim"],
  [
    pattern(String.raw`Enhances the (.+) attribute by # for # seconds?`),
    (_, what) => `Raises your ${what}`,
  ],
  [pattern("Makes you completely undetectable for # seconds?"), () => "Nobody notices you"],
  [
    pattern("Effect will dissipate upon interacting with the physical plane"),
    () => "It ends early if you interact with something",
  ],
  [
    pattern("Makes you #% less (?:visually )?detectable for # seconds?"),
    () => "Makes you harder to notice",
  ],
  [
    pattern("Summons # (.+) that hover around you for # seconds?"),
    (_, what) => `Summons ${what} that circle you`,
  ],
  [
    pattern("Raises targeted .+ that .+ for # seconds?"),
    () => "Raises a dead body you aim at, which then fights for you",
  ],
  [
    pattern("Raises nearby .+ that .+ for # seconds?"),
    () => "Raises the dead bodies near you, which then fight for you",
  ],
  [
    pattern(String.raw`Increases (.+) by #%? and muffles footsteps by #%? during (\p{L}+) weather`),
    (_, what, weather) =>
      `In ${lower(weather)} weather, raises your ${what} and quiets your footsteps`,
  ],
  [
    pattern(String.raw`Increases (.+) by #%? during (\p{L}+) weather`),
    (_, what, weather) => `In ${lower(weather)} weather, raises your ${what.toLowerCase()}`,
  ],
  [pattern(String.raw`\+#%? (.+) over # seconds?`), (_, what) => `Raises your ${what}`],
  [pattern("Restores # Health over # seconds?"), () => "Heals you over time"],
  [pattern("Restores # Health for the target over # seconds?"), () => "Heals the target over time"],
];

/** What the hits of a spell do, from all its lines about damage. */
function harmOf(
  parts: readonly string[],
): { text: (many: boolean) => string; rest: string[] } | null {
  const hit = pattern(
    String.raw`(?:Applies|Deals) # (?:(\p{L}+) )?damage(?: on (?:impact|hit|touch|landing))?`,
  );
  const after = pattern(
    String.raw`(slows down and )?applies # (\p{L}+) damage( and reduces stamina by #)? over (#) seconds?`,
  );
  const first = parts.map((part) => hit.exec(part)).find(Boolean);
  const then = parts.map((part) => after.exec(part)).find(Boolean);
  if (!first && !then) return null;
  const kind = first?.[1] ?? then?.[2];
  const damage = kind ? `${capitalized(kind.toLowerCase())} damage` : "damage";
  return {
    rest: parts.filter((part) => !hit.test(part) && !after.test(part)),
    text: (many) => {
      const [deal, slow, drain] = many ? ["deal", "slow", "drain"] : ["deals", "slows", "drains"];
      if (!then) return `${deal} ${damage} on a hit`;
      const effects = [...(then[1] ? [`${slow} the target`] : []), ...(then[3] ? [`${drain} Stamina`] : [])]; // prettier-ignore
      const time = / to /.test(then[4]!) ? "over time" : `over ${then[4]} seconds`;
      if (!first) return `${[...effects, `${deal} ${damage}`].join(" and ")} ${time}`;
      if (effects.length === 0) return `${deal} ${damage} on a hit and more ${time}`;
      return `${deal} ${damage} on a hit, then ${effects.join(", ")} and ${deal} more ${time}`;
    },
  };
}

/** The game's own sentence without the numbers that the row holds. */
const plain = (part: string) =>
  part
    .replace(new RegExp(` (?:for|over) ${N} seconds?\\b`, "gi"), "")
    .replace(new RegExp(` by ${N}%?`, "gi"), "")
    .replace(new RegExp(`^Summons ${N} `), "Summons ")
    .replace(/ up to Level [\d.]+/gi, "")
    .replace(/^Boost\b/, "Raises");

/**
 * One text for the lines of one version. `creature` is what a summoning spell calls, by the name on its page, with an
 * article for a single one.
 */
export function spellText(effects: readonly string[], creature?: string): string {
  if (creature) return `Summons ${creature} to fight for you.`;
  const parts = effects
    .flatMap((effect) => effect.split(/(?<=\.)\s+/))
    .map((part) => part.trim().replace(/\.$/, ""))
    .filter(Boolean);
  const near = parts.some((part) => / on all targets within a radius$/i.test(part))
    ? "everyone near you"
    : parts.some((part) => / on Touch$/i.test(part))
      ? "a target close to you"
      : "the target";
  const harm = harmOf(parts);
  const rest = harm?.rest ?? parts;
  const sentences: string[] = [];
  let isKnown = harm !== null;
  let lead: string | undefined;
  const others: string[] = [];
  for (const part of rest) {
    const start = leads.map(([form, say]) => say.length >= 0 && form.exec(part) && say(...form.exec(part)!.slice(1))).find(Boolean); // prettier-ignore
    if (start) {
      lead ??= start;
      continue;
    }
    const whole = wholes.map(([form, say]) => form.exec(part) && say(near, ...form.exec(part)!.slice(1))).find(Boolean); // prettier-ignore
    if (whole) {
      sentences.push(whole);
      isKnown = true;
    } else others.push(part);
  }
  // "Casts Calm on the target" only repeats the name, and the force of a push stands in the row. What the game tells
  // for the mood falls away as soon as another line says what happens.
  const says = others
    .filter(
      (part) => !/^(?:Casts \p{Lu}.* on |Applies [\d.]+(?: to [\d.]+)? Knockback\b)/u.test(part),
    )
    .filter((part) => !(isKnown || lead) || (harm !== null && !lead) || /\d/.test(part))
    .filter((part) => !(isKnown && /^Creates an? /.test(part)))
    // A number that follows the character comes as a range, whose ends are the same for a single version.
    .map((part) => plain(part.replace(/([\d.]+) to \1(?![\d.]*\d)/g, "$1")));
  if (lead) sentences.unshift(lead);
  if (harm) {
    const before = sentences.shift() ?? says.shift();
    const many = before !== undefined && isMany(before);
    if (before) sentences.unshift(before, `${many ? "They" : "It"} ${harm.text(many)}`);
    else sentences.unshift(harm.text(false).replace(/^./, (letter) => letter.toUpperCase()));
  }
  return [...sentences, ...says].map((sentence) => said(sentence)).join(" ");
}

/** The sentences of a list that hold numbers which would only repeat the words before them. */
const counts: [RegExp, (...found: string[]) => string][] = [
  [
    /^Makes you (\S+%) less (?:visually )?detectable for (\S+) seconds?$/iu,
    (much, seconds) => `Makes you ${much} harder to see for ${seconds} s.`,
  ],
  [
    /^Increases (.+) by (\S+) and muffles footsteps by (\S+%) during (\p{L}+) weather$/iu,
    (what, by, much, weather) => `In ${lower(weather!)} weather, +${by} ${what} and ${much} quieter footsteps.`, // prettier-ignore
  ],
];
/** What a version of a spell does, with its numbers in the sentence. Null for one whose numbers stand behind it. */
export function countedText(effects: readonly string[]): string | null {
  const parts = effects.flatMap((effect) => effect.split(/(?<=\.)\s+/)).map((part) => part.trim().replace(/\.$/, "")); // prettier-ignore
  for (const part of parts)
    for (const [form, say] of counts) {
      const [whole, ...found] = form.exec(part) ?? [];
      if (whole !== undefined) return say(...found);
    }
  return null;
}

/** The sentence with its numbers, for a spell that does the same for everyone. Null for what it has no words for. */
export function fixedText(effects: readonly string[]): string | null {
  const [effect, ...others] = effects;
  const [, what, by, seconds] = /^Enhances the (.+) attribute by ([\d.]+) for ([\d.]+) seconds?\.?$/.exec(effect ?? "") ?? []; // prettier-ignore
  return what === undefined || others.length > 0
    ? null
    : `Raises your ${what} by ${by} for ${seconds} seconds.`;
}
