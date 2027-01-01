import { describe, expect, test } from "bun:test";
import type { Check, Node, Snapshot } from "../../../contract/generated/snapshot.ts";
import { check, faction, facts, questObject } from "../snapshot/support.ts";
import {
  action,
  COIN,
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
const SNORFS = { kind: "faction" as const, id: "Snorfs" };
/** What Bo of the Snorfs does for a player in one conversation. */
function servicesOf(
  nodes: readonly Partial<Node>[],
  edges: ReturnType<typeof edge>[],
  members: Partial<Snapshot> = {},
) {
  const dialogues = [{ kind: "dialogue" as const, id: "talk" }];
  const bo = { ...person("bo", "Bo"), facts: facts({ name: "Bo", humanoid: true, dialogues, factions: [SNORFS] }) }; // prettier-ignore
  const [found] = publishedSite({
    people: [bo],
    factions: [faction("Snorfs")],
    items: [COIN],
    ...members,
    dialogues: [talk("talk", nodes, edges), ...(members.dialogues ?? [])],
    quests: [startedQuest("q", { name: "The Long Night" }), ...(members.quests ?? [])],
  }).cast.people;
  return found!;
}
const served = (...args: Parameters<typeof servicesOf>) => servicesOf(...args).services;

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
    ["any end", over, true],
    ["what a player chose", variable, false],
  ])("it is free after %s", (_, condition, isAnyEnd) => {
    const nodes = [branch(condition), heals, pays(10), heals];
    const edges = [edge(1, 2, "yes"), edge(1, 3, "no"), edge(3, 4, "pay")];
    expect(served(nodes, edges)).toMatchObject([{ kind: "heal", price: 10, free: { quests: [{ name: "The Long Night", isAnyEnd }] } }]); // prettier-ignore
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

  describe("a price for friends that a quest takes away", () => {
    const isFriend = check({ kind: "relationship", who: speaker, towards: PLAYER, comparison: "GreaterOrEqualTo", value: "Accepted" }); // prettier-ignore
    const bed = (members: Partial<Snapshot> = {}) => {
      const nodes = [branch(over), heals, asleep, branch(isFriend), pays(10), heals, asleep];
      const edges = [
        edge(1, 2, "yes"),
        edge(2, 3),
        edge(1, 4, "no"),
        edge(4, 5, "yes"),
        edge(5, 6, "pay"),
        edge(6, 7),
      ];
      return servicesOf(nodes, edges, members);
    };
    /** A quest that makes the Snorfs like a player. */
    const liked = (id: string, name: string, amount: number) =>
      startedQuest(id, {
        name,
        rewardSets: [
          {
            number: 0,
            name: null,
            given: "OnSuccess",
            enabledAtStart: true,
            rewards: [
              {
                gameClass: "FactionRepQuestReward",
                amount,
                amountName: null,
                faction: SNORFS,
                questObject: null,
                items: [],
              },
            ],
          },
        ],
      });

    test("is no price when nothing else makes friends", () => {
      const { services, opening } = bed();
      const free = { quests: [{ name: "The Long Night", isAnyEnd: true }] };
      expect(services).toEqual([{ kind: "bed", price: 0, free, from: null, upTo: null }]);
      expect(opening.first).not.toContain("bed");
    });

    test("stays when Charisma and another quest are enough", () => {
      const paid = [{ price: 10, from: "Accepted" }];
      expect(bed({ quests: [liked("fish", "The Big Fish", 5)] }).services).toMatchObject(paid);
      expect(bed({ quests: [liked("fish", "The Big Fish", 4)] }).services).toMatchObject([{ price: 0 }]); // prettier-ignore
    });

    test("stays when a reply makes friends, which a player may say again", () => {
      const kind = action("changeRelationship", { who: speaker, amount: 1 });
      const nodes = [branch(over), heals, branch(isFriend), pays(10), heals, { replies: [reply("a")] }, { actions: [kind] }]; // prettier-ignore
      const edges = [
        edge(1, 2, "yes"),
        edge(1, 3, "no"),
        edge(3, 4, "yes"),
        edge(4, 5, "pay"),
        edge(3, 6, "no"),
        edge(6, 7, "a"),
      ];
      expect(served(nodes, edges)).toMatchObject([{ price: 10, from: "Accepted" }]);
    });
  });

  test("a bounty is taken by everyone whose faction a quest gives that talk", () => {
    const takes = (value: string, members: string) =>
      servicesOf([], [], {
        factions: [faction("Snorfs"), faction("Blatts")],
        dialogues: [talk("fine", [{ actions: [action("changeBounty", { value })] }])],
        quests: [
          startedQuest("guards", {
            name: null,
            objects: [
              questObject({
                members: check({ kind: "faction", subjects: [{ kind: "faction", id: members }] }),
                dialogues: [{ kind: "dialogue", id: "fine" }],
              }),
            ],
          }),
        ],
      }).takesBounty;
    expect(takes("Clear", "Snorfs")).toBe(true);
    expect(takes("Clear", "Blatts")).toBe(false);
    // Whoever only answers a crime with a fight takes no money for it.
    expect(takes("RefuseJail", "Snorfs")).toBe(false);
  });

  test("someone with a cup of tea and nothing else does nothing", () => {
    expect(served([{ actions: [action("applyEffect", { who: PLAYER })] }], [])).toEqual([]);
  });
});
