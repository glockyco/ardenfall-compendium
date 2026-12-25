import type { PersonDocument, QuestNote } from "../../../../pipeline/src/publish/document.ts";
import { grouped } from "../../../../pipeline/src/publish/numbers.ts";
import { castUrl, isSure } from "./cast.server.ts";
import { onMap } from "./creatures.server.ts";
import { people } from "./documents.server.ts";
import { linked, type Piece } from "./links.ts";
import { quests } from "./questlinks.server.ts";
import { questUrl } from "./quests.server.ts";
import type { Row } from "./rows.ts";
import { money } from "./sources.ts";
import { and } from "./words.ts";

/** Something that someone does for a player besides trading and traveling. */
export interface Service {
  /** In the words of a heading, such as `Heals you completely`. */
  title: string;
  /** The same for the page of a place, such as `A healer`. */
  brief: string;
  /** The number at the end of its row, when it is the whole price. */
  price: string | null;
  /** The price in words, such as `10 Diyuul`. */
  cost: string | null;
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

const LOSS = /\bno longer (?:heals|gives you a bed|trades|repairs|teaches|takes)\b/;
/** What someone no longer does after a quest, once for each thing with all the quests that end it. */
export function lossesOf({ name, address, services, sells }: PersonDocument): Piece[][] {
  // The shop itself names the quest after which it closes.
  const isSaidAbove = sells.some(({ conditions }) => conditions.some(({ text }) => text.startsWith("Sells to you only until "))); // prettier-ignore
  const isAbout = ({ text, pages }: QuestNote) =>
    LOSS.test(text) &&
    !(text.includes(" trades ") && isSaidAbove) &&
    text.startsWith(name) &&
    pages.some((page) => page.kind === "person" && page.address === address);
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
  const [them, are] = gender === "Male" ? ["him", "he is"] : gender === "Female" ? ["her", "she is"] : ["them", "they are"]; // prettier-ignore
  return [
    ...services.map(({ kind, price, free, from }): Service => {
      const lines = [
        ...(kind === "bed" ? ["You wake up with all your health."] : []),
        ...(from ? [`Only when your reputation with ${them} is ${from} or better.`] : []),
        ...(free ? [`${capitalized(free)}, it costs nothing.`] : []),
        ...(kind === "repair" ? [`${price} ${money} for each missing point of durability.`] : []),
      ].map(withQuests);
      const isPlain = kind !== "repair" && price !== null && price > 0;
      return {
        title: { heal: "Heals you completely", bed: "Rents you a bed", repair: "Repairs your things" }[kind], // prettier-ignore
        brief: { heal: "A healer", bed: "A bed for the night", repair: "Repairs" }[kind],
        price: isPlain ? grouped(price) : null,
        cost: price === null ? null : price === 0 ? "free" : `${grouped(price)} ${money}${kind === "repair" ? " for each point of durability" : ""}`, // prettier-ignore
        lines,
      };
    }),
    ...teaches.map(({ skill, price, conditions }): Service => {
      const cost = price === null ? null : `up to ${price} ${money} for each point`;
      const until = `until you are as good at it as ${are}`;
      return {
        title: `Trains ${skill}`,
        brief: `Training in ${skill}`,
        price: null,
        cost,
        lines: [
          [{ text: `${capitalized([cost, until].filter(Boolean).join(", "))}.` }],
          ...conditions.filter(({ kind }) => kind !== "unconfirmed").map(({ text }) => [{ text }]),
        ],
      };
    }),
  ];
}

/** What the people of a place do for a player, for its page. */
export function servicesIn(address: string): Omit<Row, "id">[] {
  return [...people.values()].flatMap((person) => {
    const own = person.places.filter((one) => one.place.address === address && isSure(one));
    const href = castUrl({ kind: "person", name: person.name, address: person.address });
    if (own.length === 0 || !href) return [];
    return servicesOf(person).map(({ brief, cost }) => ({
      kind: "people",
      name: brief,
      lines: [[{ text: person.name, href }, ...(cost ? [{ text: `, ${cost}` }] : [])]], // prettier-ignore
      spots: own.flatMap(({ spots }) => onMap(spots, address)),
    }));
  });
}
