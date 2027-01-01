import { itemUrl } from "../itemlinks.server.ts";
import type {
  CharacterStat,
  Range,
  Reward,
  RewardNeed,
  TraitChoice,
} from "../../../../../pipeline/src/publish/document.ts";
import { castUrl, lookOf } from "../cast.server.ts";
import { photosOf } from "../photos.server.ts";
import { creation, questUrl, obtainable } from "../documents.server.ts";
import { character } from "#lib/build.ts";
import { behind, linked, type Piece } from "../links.ts";
import { isInSight, questLook } from "../questlinks.server.ts";
import { slug } from "../marks.ts";
import { placePath } from "../placelinks.ts";
import { figureOf, viewOf, type Look, type Photo } from "../photos.ts";
import { and, capitalized, splitPlace } from "../words.ts";

/** Where the points of attributes or of skills come from, in the same words on every page. */
export function riseOf({ isAttribute }: Pick<CharacterStat, "isAttribute">): string {
  const level = creation.levelPoints.find((each) => each.isAttribute === isAttribute);
  if (!level) return `You can't raise ${isAttribute ? "attributes" : "skills"} when you level up.`;
  const { first, each, points, most } = level;
  const named = `${isAttribute ? "attribute" : "skill"} point${points === 1 ? "" : "s"}`;
  // The first level is the one that a character starts with.
  const gets =
    first === 2 && each === 1
      ? `Every level gives you ${points} ${named}.`
      : `You get ${points === 1 ? `${isAttribute ? "an" : "a"}` : points} ${named} at level ${first} and every ${each === 1 ? "" : `${ordinal(each)} `}level after it.`;
  const limit = most
    ? ` You can put up to ${most.skill} of them into one skill, or up to ${most.major} into a major skill.`
    : "";
  return `${gets}${limit}`;
}
function ordinal(count: number): string {
  const word = { 2: "second", 3: "third", 4: "fourth", 5: "fifth" }[count];
  if (word === undefined) throw new Error(`no word says that points come every ${count} levels`);
  return word;
}
/** How many points all levels up to this one bring together. */
export function risenBy(level: number, isAttribute: boolean): number {
  const own = creation.levelPoints.find((each) => each.isAttribute === isAttribute);
  if (!own || level < own.first) return 0;
  return own.points * (Math.floor((level - own.first) / own.each) + 1);
}

/** With how many points a skill starts, in one sentence. */
export function beginOf({ from }: CharacterStat): string {
  const { add, each, major } = character.beginning;
  const named = from.map(({ attribute, share }) => ({
    name: character.stats.find(({ id }) => id === attribute)!.name,
    share,
  }));
  const most = Math.max(...named.map(({ share }) => share));
  const isEven = named.every(({ share }) => share === most);
  // Two thirds against one third.
  const double = isEven ? undefined : named.find(({ share }) => share === most)!.name;
  const mix = named.map(({ name }) => name);
  const of = mix.length === 1 ? `your ${mix[0]}` : `the average of your ${mix.join(" and ")}`;
  const part = add === 0 && each === 0.5 ? "half" : `${add} and ${each} times`;
  const counts = double ? ` ${double} counts twice.` : "";
  return `It starts at ${part} ${of}, rounded up.${counts} You get ${major} more if you choose it as a major skill.`;
}

/** One reward as a row. */
export interface RewardRow {
  id: string;
  name: string;
  href: string | undefined;
  look: Look | undefined;
  lines: Piece[][];
  /** The XP that the reply itself gives. */
  experience: Range | null;
}
/** Whether a page can name who gives something. A quest can keep them back, as they can be its answer. */
export const isGiverKnown = ({ quest, page }: Reward): boolean =>
  quest === null || page === null || isInSight(slug(quest), page);
/** The item itself, a pile of the money, or else the place or whoever gives it. */
const lookFor = (reward: Reward): Look =>
  (reward.item?.address && lookOf(reward.item.address)) ||
  (reward.kind === "money" && lookOf("diyuul")) ||
  (isGiverKnown(reward) ? lookAround(reward) : ((reward.quest && questLook(reward.quest)) ?? ""));
const lookAround = ({ page, places }: Reward): Look =>
  (page && figureOf(page.kind, photosOf(page.kind, page.address).cutout)) ||
  places.flatMap(({ address }) => viewOf(photosOf("place", address).scene) ?? [])[0] ||
  "";
/** Some needs say who a player is, such as `a female character or Strength 6`, and the others what they have. */
const wordNeed = (text: string, is: string, has: string) => {
  const [, who, rest] = /^(.* character)(?: or (.*))?$/.exec(text) ?? [];
  return who ? `${is}${who}${rest ? ` or ${has}${rest}` : ""}` : `${has}${text}`;
};
/** Each of several needs is enough: `with the Glue or Tin trait, as an Old Elf character or with Strength 5`. */
function byNeeds(texts: readonly string[]): string {
  const traits = texts.flatMap((text) => /^the (.+) trait$/.exec(text)?.[1] ?? []);
  const others = texts
    .filter((text) => !/^the .+ trait$/.test(text))
    .map((text) => {
      const [, standing, faction] = /^a reputation of (.+) with (.+)$/.exec(text) ?? [];
      return standing ? `if your reputation with ${faction} is ${standing}` : wordNeed(text, "as ", "with "); // prettier-ignore
    });
  return and(
    [...(traits.length > 0 ? [`with the ${and(traits, "or")} trait`] : []), ...others],
    "or",
  );
}
/** What a reply also asks for or takes instead, with links to the attributes, skills, traits and items in it. */
const choicesIn = (said: string, needs: readonly RewardNeed[]): Piece[] =>
  linked(said, [
    ...needs.flatMap(({ stats }) =>
      stats.flatMap(({ words, stat }) => {
        const page = character.stats.find(({ id }) => id === stat);
        return page ? [{ name: words, href: `/character/${page.address}` }] : [];
      }),
    ),
    ...creation.traits.map(({ name, address }) => ({ name, href: `/character#${address}` })),
    ...obtainable.items.map(({ name, address }) => ({ name, href: `/items/${address}` })),
  ]);
export function rowOf(reward: Reward): RewardRow {
  const { kind, text, item, from, reply, experience, page, places, quest, also, instead } = reward;
  const who = page ? castUrl(page) : undefined;
  const url = quest === null ? undefined : questUrl(quest);
  // Another way is about its quest. Everything else is what someone gives.
  const isWay = kind === "way" && quest !== null;
  /** Something in the world that lets a player through. Each place has one of its own. */
  const isThing = kind === "shortcut" || kind === "object" || kind === "lock";
  // A reply without a reward stands under the name of whoever or whatever hears it, or else of its quest or its place.
  const isReply = kind === "reply" && from !== null;
  /** XP that something without a name hides, such as a dead body. */
  const isHidden = kind === "experience" && from === null && quest === null && places.length > 0;
  const isNameless = (kind === "reply" && from === null) || isHidden;
  /** Another reply does the same, and no character has too few points for it. */
  const isForAll = instead.some(({ stats }) => stats.length > 0 && stats.every(({ words }) => Number(/\d+$/.exec(words)?.[0]) <= creation.attributeBase)); // prettier-ignore
  const at = places.flatMap(({ name, address }, index): Piece[] => {
    const before = index === 0 ? "" : index === places.length - 1 ? " and " : ", ";
    const [at, title] = splitPlace(name);
    const one = places.length === 1 ? capitalized(at) : `${index === 0 ? "One" : "one"} ${at}`;
    return [{ text: `${before}${one}` }, { text: title, href: placePath({ name, address }) }];
  });
  const whom: Piece[] = from === null || isThing || isReply ? [] : [{ text: from, ...(who ? { href: who } : {}) }]; // prettier-ignore
  const isKnown = isGiverKnown(reward);
  // What a player says in a quest tells what they can do there and what comes of it.
  const said: Piece[] =
    reply === null
      ? []
      : quest === null
        ? [{ text: reply }]
        : [behind("Show the reply", [...(isKnown || whom.length === 0 ? [] : [...whom, { text: ": " }]), { text: reply }])]; // prettier-ignore
  const lines: Piece[][] = [
    ...(isWay ? [[{ text }]] : []),
    ...(isThing && at.length > 0 ? [at] : []),
    ...(isKnown && whom.length > 0 ? [whom] : []),
    ...(said.length > 0 ? [said] : []),
    ...(isWay || isNameless || quest === null
      ? []
      : [[{ text: quest, ...(url ? { href: url } : {}) }]]),
    ...(also.length > 0
      ? [
          choicesIn(
            isHidden
              ? `${text} more ${byNeeds(also.map((need) => need.text))}`
              : `You also need ${and(also.map((need) => wordNeed(need.text, "to be ", "to have ")))}`,
            also,
          ),
        ]
      : []),
    ...(isForAll
      ? [[{ text: "You can also do this without the trait, with another reply" }]]
      : instead.length > 0
        ? [choicesIn(`Also works ${byNeeds(instead.map(({ text }) => text))}`, instead)]
        : []),
  ];
  return {
    id: `${text} ${from} ${quest} ${reply}`,
    name: isWay ? quest : isNameless ? (quest ?? places[0]?.name ?? text) : kind === "shortcut" || isReply ? (from ?? text) : text, // prettier-ignore
    href: isWay || (isNameless && quest !== null) ? url : isNameless ? places[0] && placePath(places[0]) : isReply ? (who ?? (places[0] && placePath(places[0]))) : item ? itemUrl(item) : undefined, // prettier-ignore
    look: lookFor(reward),
    lines,
    experience,
  };
}

/** The points for the attributes of a new character, and the most that anything asks of one of them. */
function pointsView() {
  const { attributeBase: base, attributePoints: count, openings } = creation;
  const isAttribute = (id: string) => character.stats.some((stat) => stat.id === id && stat.isAttribute); // prettier-ignore
  const asked = openings.filter(({ stat }) => isAttribute(stat)).map(({ points }) => points);
  return { base, count, enough: asked.length === 0 ? null : Math.max(...asked) };
}

/** A woman and a man as the character creation makes them. */
function figuresOf(address: string): Photo[] {
  return ["woman", "man"].map((who) => {
    const { cutout } = photosOf("race", `${address}-${who}`);
    if (!cutout) throw new Error(`there is no picture of a ${who} of the race ${address}`);
    return cutout;
  });
}

export interface RaceView {
  name: string;
  /** What the game calls it elsewhere. */
  called: readonly string[];
  address: string;
  figures: Photo[];
  skills: readonly { stat: string; points: number }[];
  rewards: RewardRow[];
}
export interface TraitView {
  name: string;
  address: string;
  icon: TraitChoice["icon"];
  needs: TraitChoice["needs"];
  rewards: RewardRow[];
  /** Whether its replies bring more than XP. */
  isPaid: boolean;
}
/** Several rewards can wait behind one reply, whose XP a player gets only once. */
function onceEach(rows: readonly RewardRow[]): RewardRow[] {
  const said = new Set<string>();
  return rows.map((row) => {
    const reply = JSON.stringify(row.lines);
    if (said.has(reply)) return { ...row, experience: null };
    said.add(reply);
    return row;
  });
}
/** All choices for a new character, in the order of the game. */
export function creationView() {
  const { races, traits, picks, majorSkills } = creation;
  return {
    races: races.map(({ name, called, address, skills, rewards }): RaceView => ({
      name,
      called,
      address,
      figures: figuresOf(address),
      skills,
      rewards: rewards.map(rowOf),
    })),
    traits: traits.map(({ name, address, icon, needs, rewards }): TraitView => ({
      name,
      address,
      icon,
      needs,
      rewards: onceEach(rewards.map(rowOf)),
      isPaid: rewards.some(({ kind }) => kind !== "reply"),
    })),
    picks,
    majorSkills,
    points: pointsView(),
  };
}
