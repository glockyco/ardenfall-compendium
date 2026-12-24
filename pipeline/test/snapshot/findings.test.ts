import { describe, expect, test } from "bun:test";
import type { Problem, Ref } from "../../../contract/generated/snapshot.ts";
import { passes, report } from "../../src/check.ts";
import { judge, subjectHash } from "../../src/snapshot/findings.ts";
import { checkProblems } from "../../src/snapshot/problems.ts";
import { dialogue, itemRef, quest, questObject, snapshotOf } from "./support.ts";

const snapshot = snapshotOf({
  problems: [
    { kind: "readFailed", owner: itemRef("a"), member: "ItemData.icon", detail: "first" },
    { kind: "readFailed", owner: itemRef("b"), member: "ItemData.icon", detail: "second" },
  ],
});
const [first, second] = checkProblems(snapshot);
if (first === undefined || second === undefined) throw new Error("expected two findings");
const rule = "problem readFailed item ItemData.icon";
const accept = (...subjects: string[]) => ({ rule, subjects, reason: "The game sets none." });

describe("problems and their reasons", () => {
  test("a problem without a reason fails and the report names its row and member", () => {
    const verdict = judge([first, second], [accept(subjectHash(first))]);
    expect(passes(verdict)).toBe(false);
    expect(verdict.unexplained).toEqual([second]);
    expect(report(verdict)).toContain("item b, ItemData.icon: second");
  });

  test("reasons for every problem pass", () => {
    const accepted = [accept(subjectHash(first), subjectHash(second))];
    expect(passes(judge([first, second], accepted))).toBe(true);
  });

  test("a stale subject, an empty reason and an entry without subjects fail", () => {
    const stale = judge([first], [accept(subjectHash(first), subjectHash(second))]);
    expect(stale.unexplained).toEqual([]);
    expect(passes(stale)).toBe(false);
    expect(passes(judge([first], [{ ...accept(subjectHash(first)), reason: " " }]))).toBe(false);
    expect(passes(judge([], [accept()]))).toBe(false);
  });

  test("a reason outlives another build of the mod", () => {
    const thrown = (offset: string, caller: string) =>
      checkProblems(
        snapshotOf({
          problems: [
            {
              kind: "readFailed",
              owner: itemRef("a"),
              member: "ItemData.icon",
              detail: `System.Exception: no icon\n  at Game.Item.Icon () [0x${offset}] in <${offset}>:0 \n  at Mod.${caller} ()`,
            },
          ],
        }),
      ).map(subjectHash);
    expect(thrown("0004d", "Read")).toEqual(thrown("0007a", "ReadAll"));
  });

  test("a problem whose detail changed needs a new reason", () => {
    const changed = { ...first, subject: `${first.subject}!` };
    expect(judge([changed], [accept(subjectHash(first))]).unexplained).toEqual([changed]);
  });
});

describe("references that lead nowhere", () => {
  const gone = (owner: Ref, kind: Problem["kind"] = "unresolvedReference"): Problem => ({
    kind,
    owner,
    member: "SomeNode",
    detail: "gone",
  });
  const talk = { kind: "dialogue", id: "talk" } as const;
  const objects = [questObject({ dialogues: [talk] })];
  const findings = (disabled: boolean, ...problems: Problem[]) =>
    checkProblems(
      snapshotOf({
        quests: [quest("q", { disabled, objects })],
        dialogues: [dialogue("talk", "speech")],
        problems,
      }),
    );

  test("count in a quest that runs and in its conversations", () => {
    expect(findings(false, gone({ kind: "quest", id: "q" }), gone(talk))).toHaveLength(2);
  });

  test("do not count in a quest that the game never creates", () => {
    expect(findings(true, gone({ kind: "quest", id: "q" }), gone(talk))).toEqual([]);
  });

  test("leave every other problem of a cut quest a finding", () => {
    expect(findings(true, gone(talk, "readFailed"))).toHaveLength(1);
  });
});

test("an unread node fails, once, whether or not the mod reported it", () => {
  const silent = snapshotOf({ dialogues: [dialogue("d", "unread")] });
  const reported = {
    ...silent,
    problems: [
      {
        kind: "unreadNode",
        owner: { kind: "dialogue", id: "d" },
        member: "SomeNode",
        detail: "node 1",
      },
    ],
  } as const;
  expect(checkProblems(silent)).toHaveLength(1);
  expect(checkProblems(reported)).toHaveLength(1);
  expect(checkProblems(snapshotOf({ dialogues: [dialogue("d", "speech")] }))).toEqual([]);
});
