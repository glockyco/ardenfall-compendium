import type { PersonDocument, QuestNote } from "../../../../pipeline/src/publish/document.ts";
import { grouped } from "../../../../pipeline/src/publish/numbers.ts";
import { SERVICE_WORDS } from "../../../../pipeline/src/publish/service-words.ts";
import { rulesPath } from "#lib/site.ts";
import { castUrl, isGuard, isSure } from "./cast.server.ts";
import { people, quests } from "./documents.server.ts";
import { factionNamed } from "./factionlinks.server.ts";
import { linked, type Piece } from "./links.ts";
import { conditionText } from "./named.server.ts";
import { questUrl } from "./quests.server.ts";
import { money } from "./sources.ts";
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
}

/** A sentence with links to the quests that it names. */
export const withQuests = (text: string): Piece[] =>
  linked(
    text,
    [...text.matchAll(/"([^"]+)"/g)].flatMap(([, name]) => {
      const href = questUrl(name!);
      return href ? [{ name: name!, href }] : [];
    }),
  );

/** What someone no longer does after a quest, once for each thing with all the quests that end it. */
export function lossesOf({ name, address, services, sells }: PersonDocument): Piece[][] {
  // The shop itself names the quest after which it closes.
  const isSaidAbove = sells.some(({ conditions }) => conditions.some(({ text }) => text.startsWith("Sells to you only until "))); // prettier-ignore
  const losses = new Set(
    Object.entries(SERVICE_WORDS).flatMap(([service, { none }]) =>
      service === "shop" && isSaidAbove ? [] : [none(name)],
    ),
  );
  const isAbout = ({ text, pages }: QuestNote) =>
    losses.has(text) && pages.some((page) => page.kind === "person" && page.address === address);
  const found = [...quests.values()].flatMap((quest) => {
    const options = quest.steps.flatMap(({ choice }) => choice?.options ?? []);
    const some = `after some choices in "${quest.name}"`;
    // The same quest can also bring something good.
    const other = services.some(({ free }) => free?.includes(some)) ? some.replace("some", "other") : some; // prettier-ignore
    const say = (when: string, notes: readonly QuestNote[]) =>
      [...new Set(notes.filter(isAbout).map(({ text }) => text))].map((text) => ({ when, text }));
    return [
      ...say(`once you complete "${quest.name}"`, quest.changes),
      ...say(other, options.flatMap(({ changes }) => changes)), // prettier-ignore
    ];
  });
  return [...Map.groupBy(found, ({ text }) => text)].map(
    ([text, same]) =>
    withQuests(`${capitalized(and(same.map(({ when }) => when), "or"))}, ${text}`), // prettier-ignore
  );
}

const capitalized = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export function servicesOf(person: PersonDocument): Service[] {
  const { services, teaches, gender } = person;
  const [faction] = person.groups.flatMap((group) => factionNamed(group) ?? []);
  const [them, are, trusts] = gender === "Male" ? ["him", "he is", "he trusts"] : gender === "Female" ? ["her", "she is", "she trusts"] : ["them", "they are", "they trust"]; // prettier-ignore
  /** A standing belongs to the faction, and to the person only when they have none. */
  const group = faction?.name ?? them;
  return [
    ...services.map(({ kind, price, free, from, upTo }): Service => {
      const lines = [
        ...(kind === "bed" ? ["Sleeping here restores all of your health."] : []),
        ...(from ? [`Only if your reputation with ${group} is ${from}${upTo === null ? " or better" : upTo === from ? "" : ` to ${upTo}`}.`] : []), // prettier-ignore
        ...(!from && upTo ? [`Not if your reputation with ${group} is better than ${upTo}.`] : []),
        ...(free ? [`Free ${free}.`] : []),
        ...(kind === "repair" ? [`${price} ${money} for each missing point of durability.`] : []),
      ].map((line) =>
        // The page of the faction tells what raises it.
        faction && /^(?:Only|Not) if your reputation /.test(line)
          ? linked(line, [{ name: "reputation", href: faction.href }])
          : withQuests(line),
      );
      const isPlain = kind !== "repair" && price !== null && price > 0;
      return {
        title: { heal: "Heals you completely", bed: "Rents you a bed", repair: "Repairs your things" }[kind], // prettier-ignore
        // Whoever turns a new character away has no price to name.
        brief: `${{ heal: "Heals", bed: "Rents a bed", repair: "Repairs" }[kind]}${from ? ` once ${trusts} you` : kind === "repair" || price === null ? "" : price === 0 ? " for free" : ` for ${grouped(price)} ${money}`}`, // prettier-ignore
        price: isPlain ? grouped(price) : null,
        lines,
      };
    }),
    ...teaches.map(({ skill, price, conditions }): Service => {
      const cost = price === null ? null : `up to ${price} ${money} for each point`;
      const until = `until you are as good at it as ${are}`;
      return {
        title: `Trains ${skill}`,
        brief: `Trains ${skill}`,
        price: null,
        lines: [
          [{ text: `${capitalized([cost, until].filter(Boolean).join(", "))}.` }],
          ...conditions
            .filter(({ kind }) => kind !== "unconfirmed")
            .map((each) => conditionText(each, each.text)),
        ],
      };
    }),
    ...(isGuard(person)
      ? [
          {
            title: "Guard of Bisawa",
            brief: "Takes your bounty",
            price: null,
            lines: [
              [{ text: `If you have a bounty, you can pay it to ${them} or go to jail.` }],
              [{ text: "Crime and bounty", href: `${rulesPath}#bounty` }],
            ],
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
