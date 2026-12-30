import type {
  Beat,
  Link,
  Talk,
  TalkCase,
  TalkLine,
  TalkTopic,
} from "../../../../pipeline/src/publish/document.ts";
import { itemUrl } from "./itemlinks.server.ts";
import { people, words } from "./documents.server.ts";
import { wordId } from "./factions.server.ts";
import { linked, type Named, type Piece } from "./links.ts";
import { onlyFirst, onlyPlaces, peopleNamed, questNamed } from "./named.server.ts";
import type {
  TalkBeat,
  TalkCaseView,
  TalkQuestion,
  TalkSaid,
  TalkSpeech,
  TalkView,
} from "./talk.ts";

// What someone says, with links to the people, places and words that they name. A name is a link where a page says it
// first.

const lore: readonly Named[] = words.flatMap(({ name, others }) =>
  [name, ...others].map((one) => ({ name: one, href: `/factions#${wordId(name)}` })),
);
const named: readonly Named[] = [
  ...lore,
  ...onlyPlaces,
  ...peopleNamed([...people.values()].map(({ name }) => name)),
];

export function talkAt(address: string): TalkView | null {
  const person = people.get(address);
  if (!person?.talk) return null;
  const { talk, name } = person;
  const own = `/people/${address}`;
  const seen = new Set([own]);

  const said = ({ speaker, parts }: TalkLine): TalkSpeech => ({
    speaker,
    parts: parts.map(({ text, isAct }): TalkSaid => ({ pieces: onlyFirst(linked(text, named).map(asPerson), seen), isAct })), // prettier-ignore
  });
  const cases = (all: readonly TalkCase[]): TalkCaseView[] =>
    all.map(({ when, beats }) => ({ when, beats: beatsOf(beats) }));
  const beatsOf = (beats: readonly Beat[]): TalkBeat[] =>
    beats.map((beat): TalkBeat => {
      switch (beat.kind) {
        case "says":
          return { kind: "says", lines: beat.lines.map(said) };
        case "effects":
          return {
            kind: "effects",
            effects: beat.effects.map(({ text, item, quest }): Piece[] =>
              linked(text, [...linkTo(item), ...(quest === null ? [] : questNamed(quest))]),
            ),
          };
        case "replies":
          return {
            kind: "replies",
            replies: beat.replies.map(({ asks, beats }) => ({ asks, beats: beatsOf(beats) })),
          };
        case "cases":
        case "chance":
          return { kind: beat.kind, cases: cases(beat.cases) };
        case "asked":
          return { kind: "asked", ask: beat.ask, href: `#${idOf(beat.ask)}` };
      }
    });
  const question = (topic: TalkTopic): TalkQuestion => ({
    id: idOf(topic.asks[0]!.text),
    asks: topic.asks,
    beats: beatsOf(topic.beats),
    // What a player can only ask after an answer stands below that answer.
    further: talk.topics.filter(({ after }) => after === topic.asks[0]!.text).map(question),
  });
  const { first, others } = talk;
  return {
    name,
    href: own,
    first: beatsOf(first),
    others: others.map(({ when, lines }) => ({ when, lines: lines.map(said) })),
    questions: talk.topics.filter(({ after }) => after === null).map(question),
    quests: talk.quests.flatMap(questNamed),
    size: sizeOf(talk),
  };
}

/** "Lord Ishgana" is a man, and the village is named after him. */
const asPerson = (piece: Piece, at: number, all: readonly Piece[]): Piece =>
  all[at - 1]?.text.endsWith("Lord ") ? { text: piece.text } : piece;

const linkTo = (item: Link | null): Named[] => {
  const href = item === null ? undefined : itemUrl(item);
  return item === null || href === undefined ? [] : [{ name: item.name, href }];
};
const idOf = (ask: string) =>
  `ask-${ask.toLowerCase().replace(/'/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60)}`; // prettier-ignore

/** How many letters someone says. */
const sizeOf = (talk: Talk): number =>
  JSON.stringify([talk.first, talk.topics], (key, value: unknown) =>
    key === "asks" || key === "after" ? undefined : value,
  ).match(/"text":"((?:[^"\\]|\\.)*)"/g)?.reduce((sum, text) => sum + text.length - 9, 0) ?? 0; // prettier-ignore
