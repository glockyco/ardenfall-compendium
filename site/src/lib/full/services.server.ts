import type {
  PersonDocument,
  QuestDocument,
  QuestNote,
  ServiceFact,
} from "../../../../pipeline/src/publish/document.ts";
import { grouped } from "../../../../pipeline/src/publish/numbers.ts";
import { ruleLink } from "./statlinks.ts";
import { castUrl, isGuard, isSure } from "./cast.server.ts";
import { basics, people, quests } from "./documents.server.ts";
import { factionNamed } from "./factionlinks.server.ts";
import { linked, type Piece } from "./links.ts";
import { conditionText, questNamed } from "./named.server.ts";
import { money } from "./sources.ts";
import { and, capitalized } from "./words.ts";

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
}

/** A sentence with links to the quests that it names. */
export const withQuests = (text: string, names: readonly string[]): Piece[] =>
  linked(text, names.flatMap(questNamed));

/** What a night in a rented bed does. The Demo takes XP away instead of adding them. */
const bedLine: Piece[] = [
  {
    text: `Sleeping here restores all of your health. ${"growth" in basics ? `You are then Well Rested and get ${basics.resting.rested.xp}% more XP for ${basics.resting.rested.minutes} minutes.` : "You are then Well Rested for 36 minutes. During that time you only get 1% of the usual XP, for example 1 XP instead of 10 for a Hollow Horn."}`,
  },
];

/** Whether someone does it only after a quest, and then for free. */
export const isAfterQuest = ({ price, free }: PersonDocument["services"][number]) =>
  price === 0 && free !== null;

/**
 * After which endings of a quest someone does something, or no longer does it, such as
 * `after A Serene End or A Mysterious End in "The Beast"`. A quest without a guide names none.
 */
function afterEndings(
  { name, guide }: Pick<QuestDocument, "name" | "guide">,
  who: string,
  service: ServiceFact["service"],
  isLost: boolean,
): string {
  const isIts = (one: ServiceFact) =>
    one.who === who && one.service === service && one.isLost === isLost;
  const names = (guide?.endings ?? []).flatMap((one) => (one.services.some(isIts) ? one.name : []));
  return `after ${names.length > 0 ? and(names, "or") : "some choices"} in "${name}"`;
}
const questCalled = (name: string) => [...quests.values()].find((quest) => quest.name === name);

/** What someone no longer does after a quest, once for each thing with all the quests that end it. */
export function lossesOf({ name, services, sells }: PersonDocument): Piece[][] {
  // The shop itself names the quest after which it closes.
  const isSaidAbove = sells.some(({ conditions }) => conditions.some((one) => one.kind === "needs" && one.until !== null)); // prettier-ignore
  const isAbout = ({ about }: QuestNote) =>
    about?.kind === "service" &&
    about.isLost &&
    about.who === name &&
    !(about.service === "shop" && isSaidAbove) &&
    // Another quest still brings it, and nobody has it before.
    !services.some((one) => one.kind === about.service && isAfterQuest(one));
  const found = [...quests.values()].flatMap((quest) => {
    const options = quest.steps.flatMap(({ choice }) => choice?.options ?? []);
    const say = (when: string | null, notes: readonly QuestNote[]) =>
      [...new Map(notes.filter(isAbout).map((note) => [note.text, note])).values()].map(
        ({ text, about }) => ({
          when: when ?? afterEndings(quest, name, (about as ServiceFact).service, true),
          text,
          quest: quest.name,
        }),
      );
    return [
      ...say(`once you complete "${quest.name}"`, quest.changes),
      ...say(`if "${quest.name}" fails`, options.flatMap(({ fails, changes }) => (fails ? changes : []))), // prettier-ignore
      ...say(null, options.flatMap(({ fails, changes }) => (fails ? [] : changes))), // prettier-ignore
    ];
  });
  return [...Map.groupBy(found, ({ text }) => text)].map(
    ([text, same]) =>
    withQuests(`${capitalized(and(same.map(({ when }) => when), "or"))}, ${text}`, same.map(({ quest }) => quest)), // prettier-ignore
  );
}

export function servicesOf(person: PersonDocument): Service[] {
  const { services, teaches, gender } = person;
  const [faction] = person.groups.flatMap((group) => factionNamed(group) ?? []);
  const them = gender === "Male" ? "him" : gender === "Female" ? "her" : "them";
  const [They, their, heal, repair] = gender === "Male" ? ["He", "his", "heals", "repairs"] : gender === "Female" ? ["She", "her", "heals", "repairs"] : ["They", "their", "heal", "repair"]; // prettier-ignore
  /** A standing belongs to the faction, and to the person only when they have none. */
  const group = faction?.name ?? them;
  return [
    ...services.map((service): Service => {
      const { kind, price, free, from, upTo } = service;
      const names = free?.quests.map((quest) => quest.name) ?? [];
      const whenFree = and((free?.quests ?? []).map(({ name, isAnyEnd }) => isAnyEnd ? `after you complete "${name}"` : afterEndings(questCalled(name) ?? { name, guide: null }, person.name, kind, false)), "or"); // prettier-ignore
      if (isAfterQuest(service)) {
        const offer = { heal: `${They} ${heal} you`, bed: `You can sleep at ${their} place`, repair: `${They} ${repair} your things` }[kind]; // prettier-ignore
        const when = withQuests(`${offer} ${whenFree}.`, names);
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
      ];
      const lines = [
        ...(kind === "bed" ? [bedLine] : []),
        ...terms,
        ...(kind === "repair" ? [[{ text: `${price} ${money} for each missing point of durability.` }]] : []), // prettier-ignore
      ];
      const isPlain = kind !== "repair" && price !== null && price > 0;
      return {
        title: { heal: "Heals you completely", bed: "Rents you a bed", repair: "Repairs your things" }[kind], // prettier-ignore
        // Whoever turns a new character away has no price to name.
        brief: `${{ heal: "Heals", bed: "Rents a bed", repair: "Repairs" }[kind]}${from ? ` if your reputation is ${standing}` : kind === "repair" || price === null ? "" : price === 0 ? " for free" : ` for ${grouped(price)} ${money}`}${free ? ", free after a quest" : ""}`, // prettier-ignore
        price: isPlain ? grouped(price) : null,
        lines,
        terms,
      };
    }),
    ...teaches.map(({ skill, price, conditions }): Service => {
      const cost = price === null ? [] : [`Up to ${price} ${money} per point.`];
      const limit = `${They} can't train you past ${their} own skill.`;
      return {
        title: `Trains ${skill}`,
        brief: `Trains ${skill}`,
        price: null,
        lines: [
          [{ text: [...cost, limit].join(" ") }],
          ...conditions
            .filter(({ kind }) => kind !== "unconfirmed")
            .map((each) => conditionText(each, each.text)),
        ],
        terms: [],
      };
    }),
    ...(isGuard(person)
      ? [
          {
            title: "Guard of Bisawa",
            brief: "Lets you pay off a bounty",
            price: null,
            lines: [
              [{ text: `If you have a bounty, you can pay it to ${them} or go to jail.` }],
              [ruleLink("Crime and bounty", "bounty")],
            ],
            terms: [],
          },
        ]
      : []),
  ];
}

/** What each of the people of a place does for a player, by the address of their page, for their card there. */
export function servicesIn(address: string): Map<string, string[]> {
  const found = [...people.values()].flatMap((person): [string, string[]][] => {
    const isHere = person.places.some((one) => one.place.address === address && isSure(one));
    const href = castUrl({ kind: "person", name: person.name, address: person.address });
    const does = isHere ? servicesOf(person).map(({ brief }) => brief) : [];
    return href && does.length > 0 ? [[href, does]] : [];
  });
  return new Map(found);
}
