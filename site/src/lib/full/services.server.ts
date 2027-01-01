import type {
  PersonDocument,
  QuestDocument,
  QuestNote,
  ServiceFact,
} from "../../../../pipeline/src/publish/document.ts";
import { grouped } from "../../../../pipeline/src/publish/numbers.ts";
import { castUrl } from "./cast.server.ts";
import { basics, people, quests, questUrl } from "./documents.server.ts";
import { factionNamed } from "./factionlinks.server.ts";
import { behind, linked, type Piece } from "./links.ts";
import { conditionText, questNamed } from "./named.server.ts";
import { money } from "./sources.ts";
import { ruleUrl } from "./statlinks.ts";
import { and } from "./words.ts";

/** Something that someone does for a player besides trading and traveling. */
export interface Service {
  /** In the words of a heading, such as `Heals you completely`. */
  title: string;
  /** The same for a card, such as `Heals for 10 Diyuul`. */
  brief: string;
  /** The number at the end of its row, when it is the whole price. */
  price: string | null;
  lines: Piece[][];
  /** Those of the lines that say for whom or when they do it, and when it is free. */
  terms: Piece[][];
  /** When a quest takes it away for good. */
  loss?: Piece[] | undefined;
}

/** A sentence with links to the quests that it names. */
export const withQuests = (text: string, names: readonly string[]): Piece[] =>
  linked(text, names.flatMap(questNamed));

/** What a night in a rented bed does. */
const bedLine: Piece[] = [
  {
    text: `Sleeping here restores all of your health. You are then Well Rested and get ${basics.resting.rested.xp}% more XP for ${basics.resting.rested.minutes} minutes.`,
  },
];

/** Whether someone does it only after a quest, and then for free. */
export const isAfterQuest = ({ price, free }: PersonDocument["services"][number]) =>
  price === 0 && free !== null;

const NUMBERS = ["", "one", "two", "three", "four", "five", "six"];

/** When someone does something, with the endings that the text only counts. */
interface After {
  when: string;
  /** The same behind a sentence that has counted the endings with which it is free. */
  whenNext?: string;
  /** The endings, for a reader who asks for them. Empty when the text says all of it. */
  endings: Piece[][];
}
/**
 * After which endings of a quest someone does something, or no longer does it, such as `after two of the five endings
 * of "The Beast"`. Which ones waits for a reader who asks. A quest without a guide names none.
 */
function afterEndings(
  { name, guide }: Pick<QuestDocument, "name" | "guide">,
  who: string,
  service: ServiceFact["service"],
  isLost: boolean,
): After {
  const endingsWith = (lost: boolean) =>
    all.filter((one) => one.services.some((each) => each.who === who && each.service === service && each.isLost === lost)); // prettier-ignore
  const all = guide?.endings ?? [];
  const own = endingsWith(isLost);
  if (own.length === 0) return { when: `after some choices in "${name}"`, endings: [] };
  const endings = own.map((ending): Piece[] => [
    { text: ending.name, href: `${questUrl(name)}#${ending.id}` },
  ]);
  const isNext = isLost && endingsWith(false).length > 0;
  const count = NUMBERS[own.length] ?? `${own.length}`;
  const total = NUMBERS[all.length] ?? all.length;
  return {
    when:
      own.length === 1
        ? `after one ending of "${name}"`
        : `after ${count} of the ${total} endings of "${name}"`,
    ...(isNext
      ? {
          whenNext: `after ${own.length === 1 ? "another ending" : `${count} other endings`} of "${name}"`,
        }
      : {}),
    endings,
  };
}
const questCalled = (name: string) => [...quests.values()].find((quest) => quest.name === name);
const listed = (parts: readonly (readonly Piece[])[]): Piece[] =>
  parts.flatMap((part, at) => [
    ...(at === 0 ? [] : [{ text: at === parts.length - 1 ? " and " : ", " }]),
    ...part,
  ]);
/** The button at the end of what only counts some endings, for all of its sentences together. */
function whichOnes(
  groups: readonly { title: string; endings: readonly Piece[][] }[],
  kept: readonly string[] = [],
): Piece[] {
  const own = groups.filter(({ endings }) => endings.length > 0);
  const count = own.reduce((sum, { endings }) => sum + endings.length, 0);
  if (count === 0) return [];
  const pieces = own.flatMap(({ title, endings }, at): Piece[] => [
    ...(at === 0 ? [] : [{ text: " " }]),
    ...(own.length > 1 ? [{ text: `${title} ` }] : []),
    ...listed(endings),
    { text: "." },
  ]);
  pieces.push(...kept.map((text) => ({ text: ` ${text}` })));
  return [behind(count === 1 ? "Show which one" : "Show which ones", pieces)];
}

/** What someone no longer does. */
const STOPS: Record<ServiceFact["service"], string> = {
  heal: "Stops healing you",
  bed: "Stops renting you a bed",
  repair: "Stops repairing your things",
  shop: "Stops trading with you",
  training: "Stops training you",
  travel: "Stops taking you to other places",
};
interface Loss extends After {
  service: ServiceFact["service"];
  quest: string;
}
/** What someone goes on doing. */
const STILL: Record<ServiceFact["service"], (s: string) => string> = {
  heal: (s) => `still heal${s} you`,
  bed: (s) => `still rent${s} you a bed`,
  repair: (s) => `still repair${s} your things`,
  shop: (s) => `still trade${s} with you`,
  training: (s) => `still train${s} you`,
  travel: (s) => `still take${s} you to other places`,
};
/**
 * The deeds that end a service only once the quest has begun. It names what a player does, so it waits behind the button
 * that names the endings.
 */
function keptBy({ name, gender }: PersonDocument, losses: readonly Loss[]): string[] {
  const [They, s] = gender === "Male" ? ["He", "s"] : gender === "Female" ? ["She", "s"] : ["They", ""]; // prettier-ignore
  return losses.flatMap(({ quest, service }) =>
    (questCalled(quest)?.early ?? []).flatMap(({ ways, changes }) => {
      const isKept = changes.some(({ about }) => about?.kind === "kept" && about.services.some((one) => one.who === name && one.service === service)); // prettier-ignore
      const [deed] = ways.flatMap(({ label }) => label ?? []);
      return isKept && deed ? [`${They} ${STILL[service](s)} if you choose "${deed.replace(/^\[|\]$/g, "")}" before you start the quest.`] : []; // prettier-ignore
    }),
  );
}
/** What someone no longer does after a quest. */
function lossesIn({ name, services }: PersonDocument): Loss[] {
  const isAbout = ({ about }: QuestNote) =>
    about?.kind === "service" &&
    about.isLost &&
    about.who === name &&
    // Another quest still brings it, and nobody has it before.
    !services.some((one) => one.kind === about.service && isAfterQuest(one));
  return [...quests.values()].flatMap((quest) => {
    const options = quest.steps.flatMap(({ choice }) => choice?.options ?? []);
    const say = (when: string | null, notes: readonly QuestNote[]) =>
      [...new Map(notes.filter(isAbout).map((note) => [note.text, note])).values()].map(
        ({ about }): Loss => {
          const { service } = about as ServiceFact;
          const after = when === null ? afterEndings(quest, name, service, true) : { when, endings: [] }; // prettier-ignore
          return { ...after, service, quest: quest.name };
        },
      );
    return [
      ...say(`once you complete "${quest.name}"`, quest.changes),
      ...say(`if "${quest.name}" fails`, options.flatMap(({ fails, changes }) => (fails ? changes : []))), // prettier-ignore
      ...say(null, options.flatMap(({ fails, changes }) => (fails ? [] : changes))), // prettier-ignore
    ];
  });
}
/** The shop as a quest takes it away, for the text above it. Some shops name the quest themselves. */
export function shopLossesOf(person: PersonDocument): Piece[][] {
  const isSaid = person.sells.some(({ conditions }) => conditions.some((one) => one.kind === "needs" && one.until !== null)); // prettier-ignore
  return isSaid ? [] : sentencesOf(lossesIn(person).filter(({ service }) => service === "shop"));
}
/** What else someone no longer does, as far as no service of theirs says it: the row of a service ends with it. */
export const lossesOf = (person: PersonDocument): Piece[][] =>
  sentencesOf(lossesIn(person).filter(({ service }) => service !== "shop" && !person.services.some(({ kind }) => kind === service))); // prettier-ignore
/** Such as `Stops healing you after two of the five endings of "The Beast".` All of them are about one service. */
const stopping = (own: readonly Loss[], whenOf = ({ when }: Loss) => when): Piece[] =>
  withQuests(`${STOPS[own[0]!.service]} ${and(own.map(whenOf), "or")}.`, own.map(({ quest }) => quest)); // prettier-ignore
/** The same with a button that names the endings, for a sentence that stands alone. */
const stoppingBy = (own: readonly Loss[]): Piece[] => [
  ...stopping(own),
  ...whichOnes([{ title: "", endings: own.flatMap(({ endings }) => endings) }]),
];
/** What a quest takes from whoever offers it, and when. */
export interface Taken {
  quest: string;
  what: string;
  when: Piece[];
}
const WHAT: Record<ServiceFact["service"], string> = {
  heal: "Healing",
  bed: "Bed",
  repair: "Repairs",
  shop: "Shop",
  training: "Training",
  travel: "Travel",
};
/** A sentence about a quest, for a place that names the quest already. */
export const withoutQuest = (text: string, quest: string) =>
  text.replace(` of "${quest}"`, "").replace(`"${quest}"`, "the quest");
export function takenFrom(person: PersonDocument): Taken[] {
  const until = person.sells.flatMap(({ conditions }) => conditions.flatMap((one) => (one.kind === "needs" && one.until !== null ? [one.until] : []))); // prettier-ignore
  return [
    ...[...new Set(until)].map((quest) => ({ quest, what: WHAT.shop, when: [{ text: "You lose it once you complete the quest." }] })), // prettier-ignore
    ...lossesIn(person)
      .filter(({ service, quest }) => service !== "shop" || !until.includes(quest))
      .map(({ quest, service, when, endings }) => ({
        quest,
        what: WHAT[service],
        when: [{ text: `You lose it ${withoutQuest(when, quest)}.` }, ...whichOnes([{ title: "", endings }])], // prettier-ignore
      })),
  ];
}
const sentencesOf = (own: readonly Loss[]): Piece[][] =>
  [...Map.groupBy(own, ({ service }) => service).values()].map(stoppingBy);

export function servicesOf(person: PersonDocument): Service[] {
  const { services, teaches, gender, takesBounty } = person;
  const [faction] = person.groups.flatMap((group) => factionNamed(group) ?? []);
  const them = gender === "Male" ? "him" : gender === "Female" ? "her" : "them";
  const [They, their, heal, repair] = gender === "Male" ? ["He", "his", "heals", "repairs"] : gender === "Female" ? ["She", "her", "heals", "repairs"] : ["They", "their", "heal", "repair"]; // prettier-ignore
  /** A standing belongs to the faction, and to the person only when they have none. */
  const group = faction?.name ?? them;
  return [
    ...services.map((service): Service => {
      const { kind, price, free, from, upTo } = service;
      const names = free?.quests.map((quest) => quest.name) ?? [];
      const after = (free?.quests ?? []).map(({ name, isAnyEnd }): After => isAnyEnd ? { when: `after you complete "${name}"`, endings: [] } : afterEndings(questCalled(name) ?? { name, guide: null }, person.name, kind, false)); // prettier-ignore
      const whenFree = and(after.map(({ when }) => when), "or"); // prettier-ignore
      const losses = lossesIn(person).filter((loss) => loss.service === kind);
      const which = whichOnes(
        [
          { title: "Free after", endings: after.flatMap(({ endings }) => endings) },
          { title: "Stops after", endings: losses.flatMap(({ endings }) => endings) },
        ],
        keptBy(person, losses),
      );
      if (isAfterQuest(service)) {
        const offer = { heal: `${They} ${heal} you`, bed: `You can sleep at ${their} place`, repair: `${They} ${repair} your things` }[kind]; // prettier-ignore
        const when = [...withQuests(`${offer} ${whenFree}.`, names), ...which];
        return {
          title: { heal: "Free healing", bed: "Free bed", repair: "Free repairs" }[kind],
          brief: `${{ heal: "Heals for free", bed: "Free bed", repair: "Repairs for free" }[kind]} after a quest`,
          price: null,
          lines: [when, ...(kind === "bed" ? [bedLine] : [])],
          terms: [when],
        };
      }
      /** The page of the faction tells what raises it. */
      const byStanding = (text: string) =>
        linked(text, faction ? [{ name: "reputation", href: faction.href }] : []);
      const standing = `${from}${upTo === null ? " or better" : upTo === from ? "" : ` to ${upTo}`}`;
      const terms = [
        ...(from ? [byStanding(`Only if your reputation with ${group} is ${standing}.`)] : []),
        ...(!from && upTo ? [byStanding(`Not if your reputation with ${group} is better than ${upTo}.`)] : []), // prettier-ignore
        ...(free ? [withQuests(`Free ${whenFree}.`, names)] : []),
        ...(losses.length > 0 ? [stopping(losses, ({ when, whenNext = when }) => whenNext)] : []),
      ];
      // One button names the endings for both sentences.
      const last = terms.at(-1);
      if (last && which.length > 0) terms[terms.length - 1] = [...last, ...which];
      const lines = [
        ...(kind === "bed" ? [bedLine] : []),
        ...terms,
        ...(kind === "repair" ? [[{ text: `${price} ${money} for each missing point of durability.` }]] : []), // prettier-ignore
      ];
      const isPlain = kind !== "repair" && price !== null && price > 0;
      return {
        title: { heal: "Heals you completely", bed: "Rents you a bed", repair: "Repairs your things" }[kind], // prettier-ignore
        // Whoever turns a new character away has no price to name.
        brief: `${{ heal: "Heals", bed: "Rents a bed", repair: "Repairs your things" }[kind]}${from ? ` if your reputation is ${standing}` : kind === "repair" || price === null ? "" : price === 0 ? " for free" : ` for ${grouped(price)} ${money}`}${free ? ", free after a quest" : ""}`, // prettier-ignore
        price: isPlain ? grouped(price) : null,
        lines,
        terms,
        ...(losses.length > 0 ? { loss: stoppingBy(losses) } : {}),
      };
    }),
    ...teaches.map(({ skill, price, upTo, conditions }): Service => {
      const cost = price === null ? [] : [[{ text: `Each point costs up to ${price} ${money}.` }]];
      return {
        title: `Trains you in ${skill} up to ${upTo}`,
        brief: `Trains you in ${skill} up to ${upTo}`,
        price: null,
        lines: [...cost, ...conditions.map((each) => conditionText(each, each.text))],
        terms: [],
      };
    }),
    ...(takesBounty
      ? [
          {
            title: "Lets you pay off a bounty",
            brief: "Lets you pay off a bounty",
            price: null,
            lines: [linked(`If you have a bounty in the region, you can pay it to ${them} or choose to go to jail.`, [{ name: "bounty", href: ruleUrl("bounty") }])], // prettier-ignore
            terms: [],
          },
        ]
      : []),
  ];
}

/** What each of the people of a place does for a player, by the address of their page, for their card there. */
export function servicesIn(address: string): Map<string, string[]> {
  const found = [...people.values()].flatMap((person): [string, string[]][] => {
    const isHere = person.places.some((one) => one.place.address === address);
    const href = castUrl({ kind: "person", name: person.name, address: person.address });
    const does = isHere ? servicesOf(person).map(({ brief }) => brief) : [];
    return href && does.length > 0 ? [[href, does]] : [];
  });
  return new Map(found);
}
