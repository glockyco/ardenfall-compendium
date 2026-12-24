import { describe, expect, test } from "bun:test";
import type { Check, Faction, Node, Snapshot } from "../../../contract/generated/snapshot.ts";
import { check } from "../snapshot/support.ts";
import { action, person, PLAYER, publishedSite, reply, startedQuest, talk } from "./support.ts";

const faction = (id: string, members: Partial<Faction> = {}): Faction => ({
  id,
  name: id,
  description: null,
  icon: null,
  membersAreAllies: true,
  hasReputation: true,
  shownToPlayer: true,
  stances: [],
  ...members,
});
const ref = <K extends string>(kind: K, id: string) => ({ kind, id });
const SPEAKER: Check["who"] = {
  role: "speaker",
  ref: null,
  quest: null,
  questObject: null,
  name: null,
};
const standing = (comparison: string, value: string, members: Partial<Check> = {}): Check =>
  check({ kind: "factionStanding", subjects: [ref("faction", "Snorfs")], comparison, value, ...members }); // prettier-ignore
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
    expect(gains.map(({ step, text }) => [step, text])).toEqual([
      ["Accepted", 'Ann answers your question: "What lies below?"'],
      ["Loved", "Ann repairs your things."],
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
      { step: "Hated", isPersonal: true, without: "Ann doesn't repair your things." },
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

test("only a faction that the game shows and whose members a player meets has a page", () => {
  const { factions } = site([{}], [], {
    factions: [faction("Snorfs"), faction("Nobody"), faction("Moot", { shownToPlayer: false })],
  });
  expect(factions.map(({ address, members }) => [address, members.length])).toEqual([
    ["snorfs", 1],
  ]);
});
