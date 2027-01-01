import { expect, test } from "bun:test";
import type { Dialogue } from "../../../contract/generated/snapshot.ts";
import { type Played, playedAgain } from "../../src/update/played.ts";
import { dialogue, quest } from "../snapshot/support.ts";

/** A conversation in which each line follows the one before, and the first one has the number `from`. */
const talk = (id: string, lines: readonly string[], from = 1): Dialogue => {
  const row = dialogue(id, "speech");
  const nodes = lines.map((line, at) => ({ ...row.graph.nodes[0]!, id: from + at, lines: [line] }));
  const edges = nodes.slice(1).map(({ id: to }) => ({ from: to - 1, to, port: null }));
  return { ...row, graph: { ...row.graph, nodes, edges } };
};
const inVersion = (version: string, dialogues: readonly Dialogue[]): Played => ({ version, dialogues, quests: [quest("q", { name: "Lost Goose" })] }); // prettier-ignore
const old = inVersion("1.0.1", [
  talk("aa.11", ["Hello.", "My goose is gone.", "Thanks.", "Here is a coin."]),
  talk("bb.22", ["Goodbye."]),
]);

const played = (mark: string, source: string) => `1. **Talk to Ada.** <!-- G: played in ${mark} --> <!-- ${source} -->`; // prettier-ignore
const again = (now: Played, ...lines: string[]) =>
  playedAgain(new Map([["goose.md", ["# Lost Goose", ...lines]]]), old, now).map(({ at, isQuoted }) => `${at} ${isQuoted}`); // prettier-ignore

test("a step is played again when its conversation changed, and not when only its numbers moved", () => {
  const steps = [
    played("1.0.1", "talk 11 #1: Hello."),
    played("1.0.1", "talk 11 #4: Here is a coin."),
    played("1.0.1", "talk 22 #1: Goodbye."),
  ];
  const moved = inVersion("1.0.2", [
    talk("aa.11", ["Hello.", "My goose is gone.", "Thanks.", "Here is a coin."], 7),
    old.dialogues[1]!,
  ]);
  expect(again(moved, ...steps)).toEqual([]);
  const changed = inVersion("1.0.2", [
    talk("aa.11", ["Hello.", "My goose is gone.", "Thanks.", "Here is a feather."]),
    old.dialogues[1]!,
  ]);
  expect(again(changed, ...steps)).toEqual(["goose.md:2 false", "goose.md:3 true"]);
  // Somebody has done it already.
  expect(again(changed, played("1.0.2", "talk 11 #4: Here is a feather."))).toEqual([]);
});

test("a played step without a conversation depends on its whole quest", () => {
  const step = "**You get:** 20 coins. <!-- G: played in 1.0.1 -->";
  expect(again({ ...old, version: "1.0.2" }, step)).toEqual([]);
  const quests = [{ ...old.quests[0]!, phases: [], variables: [{ name: "isFound", value: "True" }] }] as unknown as Played["quests"]; // prettier-ignore
  expect(again({ ...old, version: "1.0.2", quests }, step)).toEqual(["goose.md:2 false"]);
});
