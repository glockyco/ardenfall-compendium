import { expect, test } from "bun:test";
import type { Dialogue, Edge, Node } from "../../../contract/generated/snapshot.ts";
import type { QuestDocument } from "../../src/publish/document.ts";
import { refusals } from "../../src/publish/refusals.ts";
import { linesOf, talkOf, type Untold } from "../../src/publish/talks.ts";
import { Wording } from "../../src/publish/wording.ts";
import { indexSnapshot } from "../../src/snapshot/load.ts";
import { check, quest, questObject, snapshotOf } from "../snapshot/support.ts";
import { action, at, part, person, publishedSite, reply, talk, village } from "./support.ts";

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

const cup = quest("cup", { name: "The Cup and the Mill" });
const loaded = indexSnapshot(snapshotOf({ quests: [cup] }));
const told = (
  dialogue: Dialogue,
  wording = new Wording(new Map()),
  untold: Untold[] = [],
  world = loaded,
) =>
  talkOf(
    { loaded: world, questName: (one) => one?.name ?? null, itemLink: () => null, wording, canHear: () => true }, // prettier-ignore
    { name: "Ada", gender: "Female", group: null, level: 1 },
    dialogue,
    untold,
  )!;
const linesIn = (dialogue: Dialogue) => linesOf(told(dialogue)).map(({ text }) => text);

test("what someone says after a quest stays out, and the quest is named", () => {
  // The name of the quest stands among the conditions, where an "and" joins them.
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
  // It stands apart, by the quest.
  const [later] = told(dialogue).quests;
  expect(later!.quest).toBe("The Cup and the Mill");
  expect(later!.answers.map(({ ask }) => ask)).toEqual(["How is the cup?", "Why did you do it?"]);
  expect(later!.answers[0]?.when).toContain("complete the quest");
  expect(JSON.stringify(later!.answers[0])).toContain("You broke it.");
});

const IN = 'in the quest "The Cup and the Mill"';
const did = (name: string, value = "True", negated = false) => check({ kind: "questVariable", name, value, negated, comparison: "EqualTo", questPart: part("cup") }); // prettier-ignore

test("an answer that depends on a deed in a quest says which deed it is", () => {
  const isOn = check({ kind: "questState", value: "started", questPart: part("cup") });
  const wording = new Wording(
    new Map(),
    new Map([
      [`Broke ${IN}`, "you have broken the cup"],
      [`Sold ${IN}`, "you have sold the cup"],
      [`Mended ${IN}`, "the cup is whole again"],
      [`LitBefore or LitAfter ${IN}`, "you have lit the mill"],
    ]),
  );
  const answers: [Node["condition"], string][] = [
    [check({ kind: "any", checks: [did("Broke"), did("Sold")] }), "You are no friend."],
    [check({ kind: "all", checks: [isOn, did("Mended"), did("Broke", "False")] }), "How kind."],
    [check({ kind: "any", checks: [did("LitAfter"), did("LitBefore")] }), "Was that you?"],
  ];
  const nodes = answers.flatMap(([condition, line], at) => [
    question(`Question ${at}`),
    {
      entry: false,
      branches: [
        { port: "yes", condition },
        { port: "no", condition: null },
      ],
    },
    says(line),
    says(`Nothing ${at}.`),
  ]);
  const edges = answers.flatMap((_, at) => [
    to(at * 4 + 1, at * 4 + 2, "out"),
    to(at * 4 + 2, at * 4 + 3, "yes"),
    to(at * 4 + 2, at * 4 + 4, "no"),
  ]);
  const [later] = told(talk("ada", nodes, edges), wording).quests;
  expect(later!.answers.map(({ when }) => when)).toEqual([
    "If you have broken the cup or sold the cup",
    "While you're on the quest, if the cup is whole again",
    "If you have lit the mill",
  ]);
  expect(wording.problems()).toEqual([]);
});

test("an answer that no deed can bring is left out", () => {
  const dialogue = talk(
    "ada",
    [
      question("How is the cup?"),
      { entry: false, branches: [{ port: "a", condition: did("Broke") }, { port: "b", condition: did("Broke", "True", true) }, { port: "c", condition: null }] }, // prettier-ignore
      says("You broke it."),
      says("It stands on the shelf."),
      says("Nobody ever hears this."),
    ],
    [to(1, 2, "out"), to(2, 3, "a"), to(2, 4, "b"), to(2, 5, "c")],
  );
  expect(JSON.stringify(told(dialogue))).toContain("You broke it.");
  expect(JSON.stringify(told(dialogue))).not.toContain("Nobody ever hears this.");
});

test("a deed without words stops the publication, and so do words that no answer needs", () => {
  const wording = new Wording(new Map(), new Map([[`Sold ${IN}`, "you have sold the cup"]]));
  const dialogue = talk("ada", [question("How is the cup?", { condition: did("Broke") }), says("You broke it.")], [to(1, 2, "out")]); // prettier-ignore
  told(dialogue, wording);
  expect(wording.problems()).toEqual([
    expect.stringContaining(`deed: Broke ${IN}`),
    expect.stringContaining(`deed: Sold ${IN}`),
  ]);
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
    ["Nothing that you would understand.", expect.stringContaining("Dwarf")],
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

test("an answer that goes on as another one does is told whole in both places", () => {
  const long =
    "Every boat came home from the sea that day, and only the one of my husband did not.";
  const dialogue = talk(
    "ada",
    [
      question("What happened to your husband?"),
      says(long),
      question("Whom do you mourn?"),
      says("I thought that I hid it better than that. My husband, dear stranger, my husband."),
    ],
    [to(1, 2, "out"), to(3, 4, "out"), to(4, 2)],
  );
  const heard = linesOf(told(dialogue)).filter(({ text }) => text === long);
  expect(heard.map(({ asks }) => asks[0])).toEqual([
    "What happened to your husband?",
    "Whom do you mourn?",
  ]);
});

test("two people of one name each keep their own words", () => {
  const herder = (id: string, gender: "Male" | "Female") =>
    person(id, "Herder", { gender, dialogues: [{ kind: "dialogue", id }] });
  const site = publishedSite({
    places: [village("Westford")],
    people: [herder("one", "Male"), herder("two", "Female")],
    dialogues: [talk("one", [greeting("My goats!")]), talk("two", [greeting("No goats here.")])],
  });
  const page = site.cast.people.find(({ name }) => name === "Herder")!;
  expect(page.talks.map((one) => [one.who, linesOf(one)[0]!.text])).toEqual([
    [expect.stringMatching(/^Man .*Westford/), "My goats!"],
    [expect.stringMatching(/^Woman .*Westford/), "No goats here."],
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
    refusals({ ...site, quests: { ...site.quests, documents: quests } }).filter((one) => one.startsWith("person ada")); // prettier-ignore
  expect(about([])).toEqual([]);
  expect(about([lost]).join()).toContain("gives a quest away");
});

test("a question that only a place opens says where, and one that nothing here reads gets reported", () => {
  const mill = { ...quest("mill", { name: "The Mill" }), objects: [questObject({ number: 3, name: "Spot 3", places: [{ objectId: null, objectName: null, who: null, position: { ...at(0), cell: null } }] })] }; // prettier-ignore
  const inMill = check({ kind: "atQuestLocation", value: "Inside", questPart: { ...part("mill"), questObject: 3 } }); // prettier-ignore
  const dialogue = talk(
    "ada",
    [
      greeting("Good day."),
      question("What turns the wheel?", { condition: inMill }),
      says("The stream does."),
      question("Who are you really?", { condition: check({ kind: "script", name: "Moonphase" }) }),
      says("The miller's ghost."),
    ],
    [to(2, 3, "out"), to(4, 5, "out")],
  );
  const untold: Untold[] = [];
  const wording = new Wording(new Map(), new Map(), new Map([['Spot 3 in the quest "The Mill"', "in the mill"]])); // prettier-ignore
  const { topics } = told(dialogue, wording, untold, indexSnapshot(snapshotOf({ quests: [cup, mill] }))); // prettier-ignore
  expect(topics.map(({ asks }) => asks)).toEqual([
    [{ text: "What turns the wheel?", needs: ["Only when you talk to her in the mill."] }],
  ]);
  expect(untold.map(({ line, why }) => [line, why])).toEqual([["The miller's ghost.", "unread"]]);
});
