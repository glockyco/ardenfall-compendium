import { describe, expect, test } from "bun:test";
import type { Check, Node } from "../../../contract/generated/snapshot.ts";
import { check, facts } from "../snapshot/support.ts";
import {
  action,
  part,
  person,
  PLAYER,
  publishedSite,
  reply,
  startedQuest,
  talk,
} from "./support.ts";

const edge = (from: number, to: number, port: string | null = null) => ({ from, to, port });
const speaker = { role: "speaker" as const, ref: null, quest: null, questObject: null, name: null };
const heals = {
  actions: [action("changeHealth", { who: PLAYER, value: "Percentage", amount: 1 })],
};
const asleep = { actions: [action("passTime")] };
const pays = (amount: number) => ({
  replies: [reply("pay", { condition: check({ kind: "money", amount }) }), reply("no")],
});
const branch = (condition: Check): Partial<Node> => ({
  replies: [],
  branches: [
    { port: "yes", condition },
    { port: "no", condition: null },
  ],
});
/** What Bo does for a player in one conversation. */
function served(nodes: readonly Partial<Node>[], edges: ReturnType<typeof edge>[]) {
  const dialogues = [{ kind: "dialogue" as const, id: "talk" }];
  const bo = { ...person("bo", "Bo"), facts: facts({ name: "Bo", humanoid: true, dialogues }) };
  const found = publishedSite({
    people: [bo],
    dialogues: [talk("talk", nodes, edges)],
    quests: [startedQuest("q", { name: "The Long Night" })],
  }).cast.people;
  return found[0]?.services;
}

describe("what someone does for a player in a conversation", () => {
  const variable = check({ kind: "questVariable", comparison: "EqualTo", name: "saved", value: "True", questPart: part("q") }); // prettier-ignore
  const over = check({ kind: "questState", value: "succeeded", questPart: part("q") });

  test.each([
    [
      "a cure for money",
      [pays(10), heals],
      [edge(1, 2, "pay")],
      { kind: "heal", price: 10, free: null },
    ],
    [
      "a bed, which also heals",
      [pays(50), heals, asleep],
      [edge(1, 2, "pay"), edge(2, 3)],
      { kind: "bed", price: 50, free: null },
    ],
    [
      "a night that passes before the healing",
      [pays(50), asleep, heals],
      [edge(1, 2, "pay"), edge(2, 3)],
      { kind: "bed", price: 50, free: null },
    ],
    ["a cure without a price", [heals], [], { kind: "heal", price: 0, free: null }],
  ])("%s", (_, nodes, edges, service) => {
    expect(served(nodes, edges)).toEqual([{ ...service, from: null, upTo: null } as never]);
  });

  test.each([
    ["any end", over, 'once you complete "The Long Night"'],
    ["what a player chose", variable, 'after some choices in "The Long Night"'],
  ])("it is free after %s", (_, condition, free) => {
    const nodes = [branch(condition), heals, pays(10), heals];
    const edges = [edge(1, 2, "yes"), edge(1, 3, "no"), edge(3, 4, "pay")];
    expect(served(nodes, edges)).toMatchObject([{ kind: "heal", price: 10, free: { text: free } }]);
  });

  test("only for friends", () => {
    const isFriend = check({ kind: "relationship", who: speaker, towards: PLAYER, comparison: "GreaterOrEqualTo", value: "Accepted" }); // prettier-ignore
    const nodes = [branch(isFriend), pays(10), heals];
    const edges = [edge(1, 2, "yes"), edge(2, 3, "pay")];
    expect(served(nodes, edges)).toMatchObject([{ kind: "heal", price: 10, from: "Accepted" }]);
  });

  test("only at a standing for which the conversation has an answer", () => {
    const is = (value: string) => check({ kind: "relationship", who: speaker, towards: PLAYER, comparison: "EqualTo", value }); // prettier-ignore
    const nodes = [branch(is("Accepted")), pays(10), heals];
    const edges = [edge(1, 2, "yes"), edge(2, 3, "pay")];
    expect(served(nodes, edges)).toMatchObject([{ from: "Accepted", upTo: "Accepted" }]);
  });

  test("someone with a cup of tea and nothing else does nothing", () => {
    expect(served([{ actions: [action("applyEffect", { who: PLAYER })] }], [])).toEqual([]);
  });
});
