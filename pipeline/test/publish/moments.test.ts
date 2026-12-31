import { Wording } from "../../src/publish/wording.ts";
import { describe, expect, test } from "bun:test";
import type { Check, Snapshot } from "../../../contract/generated/snapshot.ts";
import { until } from "../../src/publish/conditions.ts";
import { Moments } from "../../src/publish/moments.ts";
import { indexSnapshot } from "../../src/snapshot/load.ts";
import { check, quest, snapshotOf } from "../snapshot/support.ts";
import { action, at, part, person, reply, talk, WORLD } from "./support.ts";

const isLit = check({ kind: "questVariable", name: "lit", value: "True", questPart: part("lamp") });
const light = action("setQuestVariable", { name: "lit", value: "True", questPart: part("lamp") });
const happens = { kind: "questEvent" as const, questPart: { ...part("lamp"), event: 1 } };

/** The moment of a check, in words. The conversation belongs to Old Wick. */
const momentOf = (asked: Check, members: Partial<Snapshot>): string | null =>
  wordsOf(asked, members)?.text ?? null;
function wordsOf(asked: Check, members: Partial<Snapshot>) {
  const wording = new Wording(new Map());
  const moments = new Moments(
    indexSnapshot(snapshotOf({ ...WORLD, ...members })),
    (id) => (id === "chat" ? ["Old Wick"] : null),
    ({ x }) => (x < 100 ? "Westford" : "North of Eastford"),
    wording,
  );
  return until(moments.before(asked), (one) => one?.name ?? null, wording);
}
const lamp = (
  nodes: Parameters<typeof talk>[1],
  edges?: Parameters<typeof talk>[2],
  optional = false,
) =>
  quest("lamp", {
    name: "Light the Lamp",
    phases: [
      {
        number: 0,
        name: null,
        journalEntry: null,
        completedJournalEntry: null,
        objectives: [
          {
            number: 0,
            name: "Fill the lamp with oil.",
            info: null,
            journalEntry: null,
            successJournalEntry: null,
            failureJournalEntry: null,
            optional,
            hidden: false,
            markers: [],
          },
        ],
      },
    ],
    graph: talk("rules", nodes, edges).graph,
  });
/** Some people whom a quest counts. */
const GROUP = {
  number: 7,
  gameClass: "CharacterGroupQuestObject",
  name: null,
  members: null,
  dialogues: [],
  dialogueForm: null,
  places: [],
  radius: null,
  anyHeight: null,
  journalEntry: null,
  during: null,
  schedule: null,
};
const task = { ...part("lamp"), phase: 0, objective: 0 };

describe("what a player does before something changes", () => {
  test("is the task of the journal that is done on the way", () => {
    const fills = action("setObjective", { value: "succeeded", questPart: task });
    const rules = lamp(
      [{ actions: [fills] }, { actions: [light] }],
      [{ from: 1, to: 2, port: null }],
    );
    expect(momentOf(isLit, { quests: [rules] })).toBe(
      'you complete "Fill the lamp with oil" in the quest "Light the Lamp"',
    );
  });

  test("keeps a task to itself that a player can leave out, because it decides something", () => {
    const fills = action("setObjective", { value: "succeeded", questPart: task });
    const edges = [{ from: 1, to: 2, port: null }];
    const rules = lamp([{ actions: [fills] }, { actions: [light] }], edges, true);
    expect(wordsOf(isLit, { quests: [rules] })).toMatchObject({
      text: 'a choice in the quest "Light the Lamp"',
      secret: 'you complete "Fill the lamp with oil"',
    });
  });

  test("is the task for whose end the quest waits, or the end of the quest", () => {
    const begins = action("setQuestPhase", { questPart: { ...task, objective: null } });
    const after = (first: Parameters<typeof talk>[1][number], port: string) =>
      momentOf(isLit, {
        quests: [lamp([first, { actions: [light] }], [{ from: 1, to: 2, port }])],
      });
    const step = 'you complete "Fill the lamp with oil" in the quest "Light the Lamp"';
    expect(after({ actions: [begins] }, "objective_0")).toBe(step);
    expect(after({ actions: [begins] }, "output")).toBe(step);
    const watches = { trigger: check({ kind: "questState", questPart: part("lamp") }) };
    expect(after(watches, "On Succeed")).toBe('the quest "Light the Lamp" is over');
  });

  test("keeps a choice to itself, or a page would give away how the quest can end", () => {
    const rules = lamp([{ trigger: check(happens), actions: [light] }]);
    const sets = action("triggerQuestEvent", { questPart: happens.questPart });
    const chat = (others: boolean) =>
      talk(
        "chat",
        [
          { replies: [reply("a", { text: "Here is a match." }), reply("b", { text: "Goodbye." })] },
          { actions: [sets] },
        ],
        [{ from: 1, to: 2, port: "a" }, ...(others ? [{ from: 1, to: 2, port: "b" }] : [])],
        { quest: { kind: "quest", id: "lamp" } },
      );
    expect(wordsOf(isLit, { quests: [rules], dialogues: [chat(false)] })).toMatchObject({
      text: 'a choice in the quest "Light the Lamp"',
      secret: 'you tell Old Wick "Here is a match."',
    });
    // When every reply leads there, the reply doesn't matter.
    expect(momentOf(isLit, { quests: [rules], dialogues: [chat(true)] })).toBe(
      'you talk to Old Wick in the quest "Light the Lamp"',
    );
  });

  test("names every way when there are several, and none that only comes back to itself", () => {
    const state = (value: string) => check({ kind: "questState", value, questPart: part("lamp") });
    const rules = lamp([
      { trigger: state("succeeded"), actions: [light] },
      { entry: true, trigger: state("failed"), actions: [light] },
      { entry: true, trigger: isLit, actions: [light] },
    ]);
    expect(momentOf(isLit, { quests: [rules] })).toBe(
      'you complete or fail the quest "Light the Lamp"',
    );
  });

  test("is the same reply before and after the end of a quest", () => {
    const sets = action("triggerQuestEvent", { questPart: happens.questPart });
    const isOver = check({ kind: "questState", value: "failed", questPart: part("lamp") });
    const chat = talk(
      "chat",
      [
        { condition: isOver },
        { entry: true },
        { replies: [reply("a", { text: "[Untie] Hush." }), reply("b", { text: "Goodbye." })] },
        {
          branches: [
            { port: "yes", condition: isOver },
            { port: "no", condition: null },
          ],
        },
        { actions: [sets] },
      ].map((node, at) => ({ entry: at < 2, ...node })),
      [
        { from: 1, to: 3, port: null },
        { from: 2, to: 3, port: null },
        { from: 3, to: 4, port: "a" },
        { from: 4, to: 5, port: "yes" },
        { from: 4, to: 5, port: "no" },
      ],
      { quest: { kind: "quest", id: "lamp" } },
    );
    const rules = lamp([{ trigger: check(happens), actions: [light] }]);
    expect(wordsOf(isLit, { quests: [rules], dialogues: [chat] })).toMatchObject({
      text: 'a choice in the quest "Light the Lamp"',
      secret: 'you choose "Untie" when talking to Old Wick',
    });
  });

  test("stays unknown when one of the ways asks for nothing that we can name", () => {
    const entered = check({ kind: "atQuestLocation", questPart: part("lamp") });
    const rules = lamp([
      {
        trigger: check({ kind: "questState", value: "succeeded", questPart: part("lamp") }),
        actions: [light],
      },
      { entry: true, trigger: entered, actions: [light] },
    ]);
    expect(momentOf(isLit, { quests: [rules] })).toBeNull();
  });

  test("tells whom to kill and where they are, or a reader looks at other people of that name", () => {
    const group = { ...GROUP, people: ["a", "b", "c"].map((id) => ({ kind: "person" as const, id })) }; // prettier-ignore
    const killed = (amount: number, spots: readonly number[]) =>
      momentOf(
        check({
          kind: "dead",
          comparison: "GreaterOrEqualTo",
          amount,
          who: { role: "questObject", ref: null, quest: { kind: "quest", id: "lamp" }, questObject: 7, name: null }, // prettier-ignore
        }),
        {
          quests: [quest("lamp", { objects: [group] })],
          people: ["a", "b", "c"].map((id, index) => ({
            ...person(id, id === "c" ? "Marsh Hound" : "Raider"),
            position: at(spots[index]),
          })),
        },
      );
    expect(killed(3, [0, 1, 2])).toBe("you kill the 3 Marsh Hounds and Raiders in Westford");
    expect(killed(2, [0, 1, 200])).toBe("you kill 2 of the Marsh Hounds and Raiders in Westford and north of Eastford"); // prettier-ignore
  });
});
