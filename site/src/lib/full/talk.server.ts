import type {
  Beat,
  Link,
  Talk,
  TalkAsk,
  TalkCase,
  TalkLater,
  TalkEffect,
  TalkLine,
  TalkReply,
  TalkTopic,
} from "../../../../pipeline/src/publish/document.ts";
import { isRole } from "../../../../pipeline/src/publish/roles.ts";
import { countOf } from "./cast.server.ts";
import { factions, people, words } from "./documents.server.ts";
import { factionUrl } from "./factionlinks.server.ts";
import { pageNamed, wordUrl } from "./glossary.server.ts";
import { itemUrl } from "./itemlinks.server.ts";
import { linked, type Named, type Piece, typeset } from "./links.ts";
import type { LoreLink } from "./lore.ts";
import { loreSaid } from "./lore.server.ts";
import { onlyFirst, onlyPlaces, peopleNamed, questNamed } from "./named.server.ts";
import { askId } from "./talk.ts";
import type { TalkBeat, TalkCaseView, TalkQuestion, TalkSpeech, TalkView } from "./talk.ts";
import { lower } from "./words.ts";

// What someone says, with links to the people, places, factions and words that they name. A name is a link where an
// answer says it first.

/** In small letters it is a plain English word. */
const ENGLISH = "Den";
const lore = words.flatMap(({ name, others }): Named[] =>
  [name, ...others]
    .flatMap((one) => (one === ENGLISH ? [one] : [...new Set([one, lower(one)])]))
    .map((one) => ({ name: one, href: pageNamed(name) ?? wordUrl(name) })),
);
/** People say "Wind Wizards" for the Ishgana Wind Wizards, and one of them is a "Wind Wizard". */
const groups = [...factions.values()].flatMap(({ name, address }): Named[] => {
  const home = onlyPlaces.find((place) => name.startsWith(`${place.name} `));
  const short = home ? name.slice(home.name.length + 1) : name;
  return [...new Set([name, short, short.replace(/s$/, "")])].map((one) => ({ name: one, href: factionUrl(address) })); // prettier-ignore
});
/** Without those who are only called by what they do, because "Pilgrim" in a sentence is no name. */
const persons = [...people.values()].filter((one) => countOf(one) === 1 && !isRole(one.name));
const named: readonly Named[] = [...groups, ...peopleNamed(persons.map(({ name }) => name)), ...onlyPlaces, ...lore]; // prettier-ignore

/** Everyone who says up to so many letters stands open. */
const SHORT = 700;

export function talksAt(address: string): TalkView[] {
  const said = loreSaid(address);
  return (people.get(address)?.talks ?? []).map((talk, at) =>
    viewOf(talk, `/people/${address}`, (ask) => askId(at, ask), said),
  );
}

function viewOf(
  talk: Talk,
  home: string,
  idOf: (ask: string) => string,
  loreAt: ReadonlyMap<string, LoreLink>,
): TalkView {
  /** A link stands once in each answer, because a reader opens one without the others. */
  const anew = () => new Set([home]);
  const said = ({ speaker, parts }: TalkLine, seen: Set<string>): TalkSpeech => ({
    speaker,
    parts: parts.map(({ text, isAct }) => ({ pieces: typeset(onlyFirst(linked(text, named).map(asPerson), seen)), isAct })), // prettier-ignore
  });
  const cases = (all: readonly TalkCase[], seen: Set<string>): TalkCaseView[] =>
    all.map(({ when, beats }) => ({ when, beats: beatsOf(beats, seen) }));
  const beatsOf = (beats: readonly Beat[], seen = anew()): TalkBeat[] =>
    beats.flatMap((beat): TalkBeat[] => {
      switch (beat.kind) {
        case "says":
          return [{ kind: "says", lines: beat.lines.map((line) => said(line, seen)) }];
        case "effects":
          return [{ kind: "effects", effects: beat.effects.map(({ text, item, quest }) => linked(`${text}.`, [...linkTo(item), ...(quest === null ? [] : questNamed(quest))])) }]; // prettier-ignore
        case "replies":
          return [{ kind: "replies", replies: beat.replies.map(reply) }];
        case "cases": {
          // "Otherwise" says nothing before the others.
          const isElse = ({ when }: TalkCase) => when === null;
          return [{ kind: "cases", cases: cases(beat.cases.toSorted((a, b) => Number(isElse(a)) - Number(isElse(b))), seen) }]; // prettier-ignore
        }
        case "chance":
          return [{ kind: beat.kind, cases: cases(beat.cases, seen) }];
        case "asked":
          return [];
      }
    });
  const reply = ({ asks, beats }: TalkReply): TalkQuestion => {
    // What a reply does to a reputation helps to choose it, so it stands on the closed line.
    const [first, ...rest] = beats;
    const isGain = ({ text }: TalkEffect) => /^[+-][\d,]+ reputation/.test(text);
    if (first?.kind !== "effects") return { asks: heard(asks), gains: [], beats: beatsOf(beats) };
    const effects = first.effects.filter((one) => !isGain(one));
    return {
      asks: heard(asks),
      gains: first.effects.filter(isGain).map(({ text }) => `${text}.`),
      beats: beatsOf(effects.length > 0 ? [{ kind: "effects", effects }, ...rest] : rest),
    };
  };
  const question = (topic: TalkTopic): TalkQuestion => {
    const { asks, gains, beats } = reply(topic);
    const further = talk.topics.filter(({ after }) => after === topic.asks[0]!.text).map(question);
    const last = beats.at(-1);
    const id = idOf(topic.asks[0]!.text);
    const lore = loreAt.get(id);
    return {
      id,
      ...(lore ? { lore } : {}),
      asks,
      gains,
      // Whether the game lists it at once or keeps it for the next round, a player can say it after this answer.
      beats:
        further.length === 0
          ? beats
          : last?.kind === "replies"
            ? [...beats.slice(0, -1), { kind: "replies", replies: [...last.replies, ...further] }]
            : [...beats, { kind: "replies", replies: further }],
    };
  };
  const { first, others, topics, quests, who } = talk;
  const isLater = ({ when }: { when: string }) => when === "When you come back";
  return {
    who,
    first: beatsOf(first),
    others: others.toSorted((a, b) => Number(isLater(b)) - Number(isLater(a))).map(({ when, lines }) => { const seen = anew(); return { when, lines: lines.map((line) => said(line, seen)) }; }), // prettier-ignore
    questions: topics.filter(({ after }) => after === null).map(question),
    quests: quests.map(({ quest, answers }) => ({
      name: quest,
      answers: byAsk(answers).map(([ask, own]) => ({
        ask,
        cases: cases(own.map(({ when, beats }, at) => ({ when: at === 0 ? when : when === null ? "Or" : `Or, ${lower(when)}`, beats })), anew()), // prettier-ignore
      })),
      // Several answers for one moment, or for a moment that has no words.
      isUnclear: byAsk(answers).some(([, own]) => own.length > 1 && (own.some(({ when }) => when === null) || new Set(own.map(({ when }) => when)).size < own.length)), // prettier-ignore
    })),
    isShort: lettersIn([first, topics]) <= SHORT,
  };
}

const byAsk = (answers: TalkLater["answers"]) => [...Map.groupBy(answers, ({ ask }) => ask)];

/** Of several lines with one answer, those that take something stand beside a single one that anybody can say. */
function heard(asks: readonly TalkAsk[]): TalkAsk[] {
  const plain = asks.find(({ needs }) => needs.length === 0);
  return [...(plain ? [plain] : []), ...asks.filter(({ needs }) => needs.length > 0)];
}

/** "Lord Ishgana" is a man, and the village is named after him. */
const asPerson = (piece: Piece, at: number, all: readonly Piece[]): Piece =>
  all[at - 1]?.text.endsWith("Lord ") ? { text: piece.text } : piece;

const linkTo = (item: Link | null): Named[] => {
  const href = item === null ? undefined : itemUrl(item);
  return item === null || href === undefined ? [] : [{ name: item.name, href }];
};

/** How many letters stand in the texts of a document. */
function lettersIn(value: unknown): number {
  if (Array.isArray(value)) return value.reduce((sum: number, one) => sum + lettersIn(one), 0);
  if (value === null || typeof value !== "object") return 0;
  return Object.entries(value).reduce((sum, [key, one]) => sum + (key === "text" ? String(one).length : lettersIn(one)), 0); // prettier-ignore
}
