import { expect, test } from "bun:test";
import type { Dialogue, Edge, Node } from "../../../contract/generated/snapshot.ts";
import type { QuestDocument } from "../../src/publish/document.ts";
import { refusals } from "../../src/publish/refusals.ts";
import { linesOf, talkOf } from "../../src/publish/talks.ts";
import { indexSnapshot } from "../../src/snapshot/load.ts";
import { check, quest, snapshotOf } from "../snapshot/support.ts";
import { action, part, person, publishedSite, reply, talk, village } from "./support.ts";

const greeting = (line: string): Partial<Node> => ({
  gameClass: "Ardenfall.Dialog.Nodes.GreetingFlowNode",
  lines: [line],
});
const question = (text: string, members: Partial<Node> = {}): Partial<Node> => ({
  gameClass: "Ardenfall.Dialog.Nodes.TopicFlowNode",
  entry: true,
  replies: [reply("out", { text })],
  ...members,
});
const says = (line: string): Partial<Node> => ({ lines: [line], entry: false });
const to = (from: number, next: number, port: string | null = null): Edge => ({ from, to: next, port }); // prettier-ignore

const cup = quest("cup", { name: "The Broken Cup" });
const loaded = indexSnapshot(snapshotOf({ quests: [cup] }));
const told = (dialogue: Dialogue) =>
  talkOf(
    { loaded, questName: (one) => one?.name ?? null, itemLink: () => null },
    { name: "Ada", gender: "Female", group: null, level: 1 },
    dialogue,
  )!;
const linesIn = (dialogue: Dialogue) => linesOf(told(dialogue)).map(({ text }) => text);

test("what someone says after a quest stays out, and the quest is named", () => {
  const isOver = check({ kind: "questState", value: "succeeded", questPart: part("cup") });
  const dialogue = talk(
    "ada",
    [
      greeting("Good day."),
      question("How is the cup?"),
      { entry: false, branches: [{ port: "yes", condition: isOver }, { port: "no", condition: null }] }, // prettier-ignore
      says("You broke it."),
      says("It stands on the shelf."),
      question("Why did you do it?", { condition: isOver }),
      says("I was angry."),
    ],
    [to(2, 3, "out"), to(3, 4, "yes"), to(3, 5, "no"), to(6, 7, "out")],
  );
  expect(linesIn(dialogue)).toEqual(["Good day.", "It stands on the shelf."]);
  expect(told(dialogue).quests).toEqual(["The Broken Cup"]);
});

test("a question that an answer opens comes after it, and one that nothing opens is left out", () => {
  const knows = (name: string) => check({ kind: "graphVariable", name, comparison: "EqualTo", value: "True" }); // prettier-ignore
  const dialogue = talk(
    "ada",
    [
      question("What do you sell?", { condition: knows("shop") }),
      says("Cups."),
      question("Who are you?"),
      { ...says("I keep a shop."), actions: [action("setGraphVariable", { name: "shop", value: "True" })] }, // prettier-ignore
      question("Where is the key?", { condition: knows("key") }),
      says("Under the mat."),
    ],
    [to(1, 2, "out"), to(3, 4, "out"), to(5, 6, "out")],
  );
  expect(told(dialogue).topics.map(({ asks, after }) => [asks[0]!.text, after])).toEqual([
    ["What do you sell?", "Who are you?"],
    ["Who are you?", null],
  ]);
});

test("a question that stands there once for each race is one question", () => {
  const isDwarf = check({ kind: "race", names: ["Dwarf"], comparison: "containsAny" });
  const dialogue = talk(
    "ada",
    [
      question("What do you worship?", { condition: isDwarf }),
      says("Nothing that you would understand."),
      question("What do you worship?"),
      says("The spirit of the mill."),
    ],
    [to(1, 2, "out"), to(3, 4, "out")],
  );
  expect(told(dialogue).topics).toHaveLength(1);
  expect(linesOf(told(dialogue)).map(({ text, needs }) => [text, ...needs])).toEqual([
    ["The spirit of the mill."],
    ["Nothing that you would understand.", "Dwarf"],
  ]);
});

test("what follows several replies stands once, below them", () => {
  const dialogue = talk(
    "ada",
    [
      question("Can you help me?"),
      { entry: false, replies: [reply("a", { text: "Please." }), reply("b", { text: "Now!" })] },
      says("Well, since you ask."),
      says("How rude."),
      says("The mill is behind the hill."),
    ],
    [to(1, 2, "out"), to(2, 3, "a"), to(2, 4, "b"), to(3, 5), to(4, 5)],
  );
  expect(linesOf(told(dialogue)).map(({ text, asks }) => [text, ...asks])).toEqual([
    ["Well, since you ask.", "Can you help me?", "Please."],
    ["How rude.", "Can you help me?", "Now!"],
    ["The mill is behind the hill.", "Can you help me?"],
  ]);
});

test("a talk that gives the end of a quest away stops the publication", () => {
  const dialogue = talk("ada", [question("Break the cup."), says("As you wish.")], [to(1, 2, "out")]); // prettier-ignore
  const site = publishedSite({
    places: [village("Westford")],
    people: [person("ada", "Ada", { dialogues: [{ kind: "dialogue", id: "ada" }] })],
    dialogues: [dialogue],
  });
  const chosen = { steps: [], ways: [{ kind: "say", label: "Break the cup." }] };
  const lost = {
    kind: "quest",
    address: "lost",
    name: "Lost",
    guide: { endings: [{ name: "The cup breaks" }] },
    steps: [{ title: "Find the cup", anyOf: [], choice: { options: [chosen] } }],
  } as unknown as QuestDocument;
  const about = (quests: readonly QuestDocument[]) =>
    refusals({ ...site, quests: { ...site.quests, documents: quests } }, "protected").filter((one) => one.startsWith("person ada")); // prettier-ignore
  expect(about([])).toEqual([]);
  expect(about([lost]).join()).toContain("gives a quest away");
});
