import { expect, test } from "bun:test";
import type { Action, Check } from "../../../contract/generated/snapshot.ts";
import { QuestRules, QuestRun } from "../../src/rules/quest-run.ts";
import { indexSnapshot } from "../../src/snapshot/load.ts";
import { action, part, talk, WORLD } from "../publish/support.ts";
import { check, quest, snapshotOf } from "../snapshot/support.ts";

const HUNT = "hunt";
const count = (members: Partial<Check>): Check =>
  check({ kind: "questVariable", name: "geese", questPart: part(HUNT), ...members });
const set = (members: Partial<Action>): Action =>
  action("setQuestVariable", { name: "geese", questPart: part(HUNT), ...members });
const add = set({ operation: "Add", amount: 1 });
const sum = (gameClass: string, ...checks: Check[]): Check =>
  check({ kind: "other", name: "Value", gameClass, checks });
const constant = (amount: number): Check => check({ kind: "constant", amount });

/** Does these steps in a quest whose rules ask for this, and says when it holds then. */
function after(steps: readonly Action[], asked: Check) {
  const { graph } = talk("rules", [{ condition: asked, actions: [...steps] }]);
  const loaded = indexSnapshot(snapshotOf({ ...WORLD, quests: [quest(HUNT, { graph })] }));
  const rules = new QuestRules(loaded, new Set([HUNT]), () => true, false);
  const scope = { key: `quest ${HUNT}`, quest: loaded.rows.quest.get(HUNT)!, graph: graph! };
  const answers = new QuestRun(rules).after((run) => {
    run.acts(steps, scope);
    return run.holds(asked, scope);
  });
  return { answers: answers.map(({ result }) => result).sort(), leftOut: rules.leftOut };
}
const times = (number: number, step: Action) => Array.from({ length: number }, () => step);

test("a step can write the sum of a variable and a number", () => {
  const from = sum("FlowCanvas.Nodes.IntegerAdd", count({}), constant(2));
  const steps = [add, set({ operation: "Set", from })];
  expect(after(steps, count({ comparison: "EqualTo", amount: 3 })).answers).toEqual([true]);
  // The game adds the result to the variable when the step says so.
  const twice = [add, set({ operation: "Add", from })];
  expect(after(twice, count({ comparison: "EqualTo", amount: 4 })).answers).toEqual([true]);
});

test("a step can write whether a quest has come to a state", () => {
  const isStarted = check({
    kind: "questState",
    comparison: "EqualTo",
    value: "started",
    questPart: part(HUNT),
  });
  const note = set({ operation: "Set", from: isStarted });
  const begin = action("setQuestState", { value: "started", questPart: part(HUNT) });
  const asked = count({ comparison: "EqualTo", value: "True" });
  expect(after([note], asked).answers).toEqual([false]);
  expect(after([begin, note], asked).answers).toEqual([true]);
});

test("what a step works out by means that nobody reads can be either", () => {
  const clock = set({ operation: "Set", from: check({ kind: "script" }) });
  const asked = count({ comparison: "EqualTo", amount: 1 });
  expect(after([clock], asked).answers).toEqual([false, true]);
  expect(after([clock, set({ operation: "Set", amount: 1 })], asked).answers).toEqual([true]);
});

test("a counter goes as far as anything asks", () => {
  const asked = count({ comparison: "GreaterOrEqualTo", amount: 12 });
  expect(after(times(11, add), asked).answers).toEqual([false]);
  expect(after(times(12, add), asked)).toEqual({ answers: [true], leftOut: [] });
});

test("a counter that comes back from beyond its bound is reported", () => {
  const less = set({ operation: "Subtract", amount: 1 });
  const asked = count({ comparison: "EqualTo", amount: 0 });
  expect(after([...times(3, add), ...times(3, less)], asked)).toEqual({
    answers: [true],
    leftOut: [],
  });
  expect(after([...times(30, add), less], asked).leftOut).toHaveLength(1);
});

test("rules that ask again and again until something holds wait, and nobody counts that as too long", () => {
  const near = check({ kind: "withinDistance" });
  const { graph } = talk(
    "rules",
    [
      { entry: true, trigger: check({ kind: "time" }) },
      {
        branches: [
          { port: "yes", condition: near },
          { port: "no", condition: null },
        ],
      },
      { actions: [add] },
    ],
    [
      { from: 1, to: 2, port: null },
      { from: 2, to: 2, port: "no" },
      { from: 2, to: 3, port: "yes" },
    ],
  );
  const loaded = indexSnapshot(snapshotOf({ ...WORLD, quests: [quest(HUNT, { graph })] }));
  const rules = new QuestRules(loaded, new Set([HUNT]), () => true, true);
  const scope = { key: `quest ${HUNT}`, quest: loaded.rows.quest.get(HUNT)!, graph: graph! };
  const runs = new QuestRun(rules).after((run) => {
    run.happens({ kind: "trigger", scope, node: graph!.nodes[0]! });
    return run.holds(count({ comparison: "EqualTo", amount: 1 }), scope);
  });
  expect(runs.map(({ result }) => result).sort()).toEqual([false, true]);
  expect(rules.leftOut).toEqual([]);
});
