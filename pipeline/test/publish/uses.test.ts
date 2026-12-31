import { expect, test } from "bun:test";
import type { Node } from "../../../contract/generated/snapshot.ts";
import { check, item, quest, questObject } from "../snapshot/support.ts";
import { person, placed, PLAYER, publishedSite, reply, talk } from "./support.ts";

const has = check({ kind: "item", comparison: "GreaterOrEqualTo", who: PLAYER, subjects: [{ kind: "item", id: "horn" }], amount: 1 }); // prettier-ignore

/** What the page of the horn says it is for, when Old Ada's talk has this node. */
const usesWith = (questItem: boolean, node: Partial<Node>) =>
  publishedSite({
    items: [item("horn", { name: "Goat Horn", questItem })],
    placedItems: [placed("horn")],
    people: [person("ada", "Old Ada")],
    quests: [quest("goat", { name: "The Lost Goat", objects: [questObject({ number: 1, people: [{ kind: "person", id: "ada" }], dialogues: [{ kind: "dialogue", id: "talk" }] })] })], // prettier-ignore
    dialogues: [talk("talk", [{ entry: true, role: "choice", ...node }], [], { quest: { kind: "quest", id: "goat" } })], // prettier-ignore
  }).items.documents[0]!.uses.quests.map(({ text }) => text);

test("a reply that needs an item is a use of it, and what someone notices alone is none", () => {
  const said = { replies: [reply("1", { text: "Here is the horn.", condition: has })] };
  expect(usesWith(true, said)).toEqual(["You can show it to Old Ada."]);
  expect(usesWith(false, said)).toEqual(["You need it for a reply to Old Ada."]);
  expect(usesWith(false, { role: "end", lines: ["You smell of goat."], condition: has })).toEqual(
    [],
  );
});
