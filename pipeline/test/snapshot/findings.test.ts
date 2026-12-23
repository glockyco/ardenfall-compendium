import { describe, expect, test } from "bun:test";
import { passes, report } from "../../src/check.ts";
import { judge, subjectHash } from "../../src/snapshot/findings.ts";
import { checkProblems } from "../../src/snapshot/problems.ts";
import { dialogue, itemRef, snapshotOf } from "./support.ts";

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

  test("a problem whose detail changed needs a new reason", () => {
    const changed = { ...first, subject: `${first.subject}!` };
    expect(judge([changed], [accept(subjectHash(first))]).unexplained).toEqual([changed]);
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
