import { describe, expect, test } from "bun:test";
import { any, cut, fact, NOTHING, Solver, unread, type Need } from "../../src/reach/solver.ts";

/** What becomes of the first fact when the rest are its rules and those of others. */
const reachOf = (head: string, rules: readonly (readonly [string, Need])[]) => {
  const solver = new Solver("proven");
  for (const [key, need] of rules) solver.rule(key, need);
  solver.begin("proven");
  solver.begin("possible");
  return solver.reach(fact(head)).kind;
};
const sealed = cut("Nobody opens this door.", "door");

describe("what a cut rules out", () => {
  test("a fact whose only way is cut never holds", () => {
    expect(reachOf("in", [["in", sealed]])).toBe("unavailable");
  });

  test("a cut on one of two ways says nothing about the other one", () => {
    // Nothing is known about the way over the roof, so nobody can say that it is closed.
    const rules = [
      ["in", sealed],
      ["in", fact("roof")],
      ["roof", unread("Nobody has read how the roof works.")],
    ] as const;
    expect(reachOf("in", rules)).toBe("unconfirmed");
  });

  test("a need for either of two things stays open while one of them could be", () => {
    const solver = new Solver("proven");
    solver.rule("in", sealed);
    solver.given("key", { holds: () => false, gap: () => "Nobody found it.", blockOf: () => null });
    solver.begin("proven");
    solver.begin("possible");
    expect(solver.cutOf(any(fact("in"), fact("key")))).toBeNull();
  });

  test("a way that only leads back to the thing itself doesn't keep it open", () => {
    const rules = [
      ["in", sealed],
      ["in", fact("inside")],
      ["inside", fact("in")],
    ] as const;
    expect(reachOf("in", rules)).toBe("unavailable");
  });

  test("the order of the questions doesn't change the answer", () => {
    const rules = [
      ["a", fact("b")],
      ["a", sealed],
      ["b", fact("a")],
    ] as const;
    expect([reachOf("a", rules), reachOf("b", rules)]).toEqual(["unavailable", "unavailable"]);
    expect(reachOf("c", [...rules, ["c", fact("b")], ["c", NOTHING]])).toBe("reachable");
  });
});
