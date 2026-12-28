import { expect, test } from "bun:test";
import type { Effect, Snapshot } from "../../../contract/generated/snapshot.ts";
import { publishStates, STATES } from "../../src/publish/states.ts";
import { indexSnapshot } from "../../src/snapshot/load.ts";
import { snapshotOf } from "../snapshot/support.ts";
import { effect } from "./support.ts";

const icon = { sha256: "ab", tint: null };
const [first, second, third] = STATES as [string, string, string];
const level = (base: number) => ({ slot: null, base, perLevel: 0, rounded: false });
const turns = (id: string, multiplier: number, added = 0) => ({
  effect: { kind: "effect" as const, id },
  added: level(added),
  multiplier: level(multiplier),
  minLevel: 0,
});
const statesWith = (own: Partial<Effect>) => {
  const effects = STATES.map((id, at): Effect => ({ ...effect(id), name: `State ${at}`, icon }));
  effects[0] = { ...effects[0]!, ...own };
  return publishStates(
    indexSnapshot(
      snapshotOf({
        effects: [...effects, effect("other")],
        images: [{ sha256: "ab" } as Snapshot["images"][number]],
      }),
    ),
  );
};

test("an effect names those that it ends, and not those that it only changes", () => {
  const changes = [turns(second, 0), turns(third, 0.5), turns("other", 0)];
  const states = statesWith({ changes });
  expect(states).toHaveLength(STATES.length);
  expect(states.find(({ name }) => name === "State 0")).toEqual({
    name: "State 0",
    icon,
    ends: ["State 1"],
  });
});

test("an effect without an icon stops the publication", () => {
  expect(() => statesWith({ icon: null })).toThrow(first);
});
