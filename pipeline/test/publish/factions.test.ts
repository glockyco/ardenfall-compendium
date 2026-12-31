import { describe, expect, test } from "bun:test";
import type { Check, Node, Snapshot } from "../../../contract/generated/snapshot.ts";
import { check, faction, item } from "../snapshot/support.ts";
import {
  action,
  at,
  part,
  person,
  PLAYER,
  publishedSite,
  placed,
  reply,
  startedQuest,
  talk,
} from "./support.ts";

const ref = <K extends string>(kind: K, id: string) => ({ kind, id });
const SPEAKER: Check["who"] = {
  role: "speaker",
  ref: null,
  quest: null,
  questObject: null,
  name: null,
};
const standing = (comparison: string, value: string): Check =>
  check({ kind: "factionStanding", subjects: [ref("faction", "Snorfs")], comparison, value }); // prettier-ignore
const own = (comparison: string, value: string): Check =>
  check({ kind: "relationship", who: SPEAKER, towards: PLAYER, comparison, value });

/** Ann of the Snorfs in Westford, who says something. */
function site(
  nodes: Partial<Node>[],
  edges: Parameters<typeof talk>[2],
  members: Partial<Snapshot> = {},
) {
  // prettier-ignore
  const ann = person("ann", "Ann", {
    factions: [ref("faction", "Snorfs")],
    dialogues: [ref("dialogue", "chat")],
  });
  return publishedSite({
    factions: [faction("Snorfs"), faction("Moot", { shownToPlayer: false })],
    people: [ann],
    dialogues: [talk("chat", nodes, edges)],
    ...members,
  }).factions;
}
const snorfs = (...args: Parameters<typeof site>) => site(...args).factions[0]!;
const change = (amount: number) =>
  action("changeFactionStanding", { subjects: [ref("faction", "Snorfs")], amount, who: PLAYER });

describe("what a standing does", () => {
  test("a gain names the step from which it is there", () => {
    const { gains, losses } = snorfs(
      [
        { replies: [reply("ask", { text: "What lies below?" }), reply("trade")] },
        {
          role: "branch",
          branches: [
            { port: "yes", condition: standing("GreaterThan", "Neutral") },
            { port: "no", condition: null },
          ],
        },
        { role: "speech", lines: ["The old mill."] },
        { role: "speech", lines: ["Nothing."] },
        { condition: standing("GreaterOrEqualTo", "Loved"), actions: [action("repair")] },
      ],
      [
        { from: 1, to: 2, port: "ask" },
        { from: 2, to: 3, port: "yes" },
        { from: 2, to: 4, port: "no" },
        { from: 1, to: 5, port: "trade" },
      ],
    );
    expect(gains).toMatchObject([
      { step: "Accepted", text: expect.stringMatching(/^Ann answers .*"What lies below\?"/) },
      { step: "Loved", text: expect.stringMatching(/^Ann repairs/) },
    ]);
    expect(losses).toEqual([]);
  });

  test("a loss names the step at which it ends, and goes by what the person thinks", () => {
    const { gains, losses } = snorfs(
      [{ condition: own("GreaterOrEqualTo", "Disliked"), actions: [action("repair")] }],
      [],
    );
    expect(gains).toEqual([]);
    expect(losses).toMatchObject([
      { step: "Hated", isPersonal: true, without: expect.stringMatching(/^Ann no longer repairs/) },
    ]);
  });

  test("another way to the same thing leaves nothing to gain", () => {
    const { gains, losses } = snorfs(
      [
        {
          role: "branch",
          branches: [
            { port: "yes", condition: standing("EqualTo", "Honored") },
            { port: "no", condition: null },
          ],
        },
        { actions: [action("repair")] },
      ],
      [
        { from: 1, to: 2, port: "yes" },
        { from: 1, to: 2, port: "no" },
      ],
    );
    expect([...gains, ...losses]).toEqual([]);
  });
});

describe("what changes a standing", () => {
  test("a reply says to whom, and a quest only how much, because its ends are its own", () => {
    const lantern = startedQuest("lantern", {
      name: "Light the Lamp",
      rewardSets: [30, 10].map((amount, number) => ({
        number,
        name: null,
        given: "OnSuccess",
        enabledAtStart: number === 0,
        rewards: [
          {
            gameClass: "FactionRepQuestReward",
            amount,
            amountName: null,
            faction: ref("faction", "Snorfs"),
            questObject: null,
            items: [],
          },
        ],
      })),
    });
    const { raises, lowers } = snorfs(
      [
        { replies: [reply("a", { text: "Nice hat. *You bow.*" }), reply("b", { text: "Ugh." })] },
        { actions: [change(5)] },
        { actions: [change(-20)] },
      ],
      [
        { from: 1, to: 2, port: "a" },
        { from: 1, to: 3, port: "b" },
      ],
      { quests: [lantern] },
    );
    expect(raises.map(({ amounts, quest, reply: said }) => [amounts, quest, said])).toEqual([
      [[30], "Light the Lamp", null],
      [[5], null, "Nice hat."],
    ]);
    expect(lowers.map(({ amounts, page, reply: said }) => [amounts, page?.name, said])).toEqual([
      [[-20], "Ann", "Ugh."],
    ]);
  });
});

test("an ending of a quest takes the sum of all that lies on its way", () => {
  const isEarly = check({ kind: "graphVariable", name: "early", value: "True" });
  const rules = talk(
    "rules",
    [
      { actions: [action("setQuestState", { value: "started", questPart: part("q") })] },
      { actions: [change(-50)] },
      {
        role: "branch",
        branches: [
          { port: "yes", condition: isEarly },
          { port: "no", condition: null },
        ],
      },
      { actions: [change(-30)] },
      { actions: [change(100)] },
    ],
    [
      { from: 1, to: 2, port: null },
      { from: 1, to: 5, port: null },
      { from: 2, to: 3, port: null },
      { from: 3, to: 4, port: "no" },
    ],
  );
  const { raises, lowers } = snorfs([{}], [], {
    quests: [startedQuest("q", { name: "Light the Lamp", graph: rules.graph })],
  });
  expect(lowers.map(({ amounts }) => amounts)).toEqual([[-80, -50]]);
  expect(raises.map(({ amounts }) => amounts)).toEqual([[100]]);
});

describe("money that a conversation only asks to see", () => {
  const house = (...paid: ReturnType<typeof action>[]) => {
    const rich = check({ kind: "money", comparison: "GreaterOrEqualTo", amount: 9000 });
    const { gains } = snorfs(
      [
        {
          condition: standing("GreaterOrEqualTo", "Loved"),
          replies: [reply("buy", { condition: rich })],
        },
        { actions: [action("giveItem", { who: PLAYER, subjects: [ref("item", "key")] }), ...paid] },
      ],
      [{ from: 1, to: 2, port: "buy" }],
      {
        items: [
          item("key", { name: "Brass Key" }),
          item("coin", { name: "Groats", value: 1, gameClass: "CurrencyItemData" }),
        ],
      },
    );
    return gains.map(({ text }) => text);
  };

  test("stays with the player, and a price doesn't", () => {
    expect(house()).toEqual([expect.stringMatching(/^Ann gives you .* 9,000 Groats .*keep them/)]);
    const pays = action("changeMoney", { who: PLAYER, amount: -9000 });
    expect(house(pays)).toEqual([expect.stringMatching(/^Ann sells you .* for 9,000 Groats/)]);
  });

  test("is no price on the page of the person either", () => {
    const rich = check({ kind: "money", comparison: "GreaterOrEqualTo", amount: 9000 });
    const needs = (...paid: ReturnType<typeof action>[]) => {
      const gift = action("giveItem", { who: PLAYER, subjects: [ref("item", "key")] });
      const { people } = publishedSite({
        people: [person("ann", "Ann", { dialogues: [ref("dialogue", "chat")] })],
        items: [
          item("key", { name: "Brass Key" }),
          item("coin", { name: "Groats", value: 1, gameClass: "CurrencyItemData" }),
        ],
        dialogues: [
          talk(
            "chat",
            [{ replies: [reply("buy", { condition: rich })] }, { actions: [gift, ...paid] }],
            [{ from: 1, to: 2, port: "buy" }],
          ),
        ],
      }).cast;
      return people[0]?.gives.flatMap(({ conditions }) => conditions.map(({ text }) => text));
    };
    expect(needs()).toEqual([expect.stringMatching(/9,000 Groats .*keep them/)]);
    const pays = action("changeMoney", { who: PLAYER, amount: -9000 });
    expect(needs(pays)).toEqual([expect.stringMatching(/9,000 Groats\.$/)]);
  });
});

test("an object that works again after some hours raises a standing with a note", () => {
  const plaque = (value: string | null) => {
    const waits = check({ kind: "graphVariable", name: "since", comparison: "GreaterThan", value });
    const row = talk(
      "plaque",
      [
        { replies: [reply("a", { text: "[Give a coin]", condition: waits })] },
        { actions: [change(5)] },
      ],
      [{ from: 1, to: 2, port: "a" }],
      {
        speakers: [
          { objectId: "stone", objectName: "Old Stone", position: at(), presentAtStart: true },
        ],
      },
    );
    return snorfs([{}], [], {
      dialogues: [talk("chat", [{}]), row],
    }).raises.map(({ object, reply: said, note }) => [object, said, note]);
  };
  expect(plaque("12:00:00")).toEqual([
    ["Old Stone", "[Give a coin]", expect.stringContaining("after 12 hours")],
  ]);
  expect(plaque(null)).toEqual([]);
});

test("only a faction that the game shows and whose members a player meets has a page", () => {
  const { factions } = site([{}], [], {
    factions: [faction("Snorfs"), faction("Nobody"), faction("Moot", { shownToPlayer: false })],
  });
  expect(factions.map(({ address, members }) => [address, members.length])).toEqual([
    ["snorfs", 1],
  ]);
});

test("clothes that do something together are one set, with the pieces that a player can get", () => {
  const tagged = (id: string, name: string) => item(id, { name, tags: [ref("itemTag", "posh")] });
  const tag = (id: string, amount: number) => ({ id, name: "Posh Clothing", tagType: null, reputation: [{ factions: [ref("faction", "Snorfs")], amount }] }); // prettier-ignore
  const { worn } = snorfs([{}], [], {
    itemTags: [tag("posh", 10), tag("lost", 90)],
    items: [tagged("hat", "Tall Hat"), tagged("coat", "Long Coat"), tagged("sock", "Lost Sock")],
    placedItems: ["hat", "coat"].map((id) => placed(id, { position: at(0, 0) })),
  });
  expect(worn.map(({ name, items, amount }) => [name, items.map((one) => one.name), amount])).toEqual([["Posh Clothing", ["Long Coat", "Tall Hat"], 10]]); // prettier-ignore
});
