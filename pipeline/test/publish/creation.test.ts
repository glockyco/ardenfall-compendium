import { describe, expect, test } from "bun:test";
import type { Check, Snapshot } from "../../../contract/generated/snapshot.ts";
import { publishCreation } from "../../src/publish/creation.ts";
import type { CharacterDocument, RulesDocument } from "../../src/publish/document.ts";
import { rulesRefusals } from "../../src/publish/refusals.ts";
import type { GameRules } from "../../src/rules/game.ts";
import { character, check, item, itemRef, quest } from "../snapshot/support.ts";
import {
  action,
  applied,
  at,
  cell,
  COIN,
  effect,
  person,
  placed,
  PLAYER,
  publishedSite,
  reply,
  talk,
} from "./support.ts";

const edge = (from: number, to: number, port: string | null = null) => ({ from, to, port });
const asks = (gameId: string, amount: number): Check =>
  check({
    kind: "stat",
    comparison: "GreaterOrEqualTo",
    value: "Custom",
    amount,
    subjects: [{ kind: "stat", id: `stat ${gameId}` }],
  });
const bo = (): NonNullable<Snapshot["people"]>[number] => {
  const plain = person("bo", "Bo");
  return { ...plain, facts: { ...plain.facts, dialogues: [{ kind: "dialogue", id: "talk" }] } };
};
/** What the replies bring besides the XP of their checks. */
const openingsOf = (members: Partial<Snapshot>) =>
  publishCreation(publishedSite({ items: [COIN], ...members })).openings.flatMap((opening) => {
    const rewards = opening.rewards.filter(({ kind }) => kind !== "reply");
    return rewards.length > 0 ? [{ ...opening, rewards }] : [];
  });

describe("what the points of an attribute or a skill open", () => {
  const pays = { actions: [action("changeMoney", { who: PLAYER, amount: 30 })] };

  test("a reply with a reward, who gives it and what does as well", () => {
    const either = check({ kind: "any", checks: [asks("marksman", 5), asks("intelligence", 7)] });
    const openings = openingsOf({
      people: [bo()],
      dialogues: [
        talk(
          "talk",
          [
            { replies: [reply("ask", { check: either, text: "<i>Pay</i> me." }), reply("no")] },
            pays,
          ],
          [edge(1, 2, "ask")],
        ),
      ],
    });
    const given = { kind: "money", text: "30 Pennies", from: "Bo", reply: '"Pay me."', also: [] };
    expect(openings).toMatchObject([
      { stat: "intelligence", points: 7, rewards: [{ ...given, instead: [{ text: "Aim 5" }] }] },
      { stat: "marksman", points: 5, rewards: [{ ...given, instead: [{ text: "Wits 7" }] }] },
    ]);
  });

  test("a reply has the words that the game puts into it, and asks nothing for what someone else has", () => {
    const has = check({
      kind: "item",
      who: { ...PLAYER!, role: "speaker" },
      subjects: [itemRef("key")],
      amount: 1,
    });
    const openings = openingsOf({
      items: [COIN, item("key", { name: "Brass Key" })],
      placedItems: [placed("key")],
      people: [bo()],
      dialogues: [
        talk(
          "talk",
          [
            {
              condition: has,
              replies: [reply("ask", { check: asks("marksman", 5), text: "[0]" })],
            },
            { ...pays, entry: false },
            { actions: [action("storeValue", { name: "[0]", value: "Let me in." })] },
          ],
          [edge(1, 2, "ask")],
        ),
      ],
    });
    expect(openings).toMatchObject([{ rewards: [{ reply: '"Let me in."', also: [] }] }]);
  });

  test("a thing that opens has its own name and its place", () => {
    const well = talk(
      "well",
      [
        { replies: [reply("smash", { check: asks("intelligence", 5) }), reply("leave")] },
        { actions: [action("changeScene", { value: "True" })] },
      ],
      [edge(1, 2, "smash")],
      {
        speakers: [
          { objectId: "well", objectName: "Dry Well", position: at(), presentAtStart: true },
        ],
      },
    );
    expect(openingsOf({ dialogues: [well] })).toMatchObject([
      {
        stat: "intelligence",
        points: 5,
        rewards: [{ kind: "object", text: "Dry Well", places: [{ name: "Westford" }] }],
      },
    ]);
  });

  test("two things with one conversation ask for the points of their own place", () => {
    const medium = check({ ...asks("marksman", 0), value: "Medium" });
    const spots = [at(), at(0, 0, "hut")];
    const speakers = spots.map((position, index) => ({ objectId: `well ${index}`, objectName: "Dry Well", position, presentAtStart: true })); // prettier-ignore
    const well = talk(
      "well",
      [
        { replies: [reply("smash", { check: medium }), reply("leave")] },
        { actions: [action("changeScene", { value: "True" })] },
      ],
      [edge(1, 2, "smash")],
      { speakers },
    );
    const cells = [cell("field", "outside", null), { ...cell("hut", "inside", "Old Hut"), level: 20 }]; // prettier-ignore
    expect(openingsOf({ dialogues: [well], cells })).toMatchObject([
      { points: 10, rewards: [{ places: [{ name: "Westford" }], experience: { from: 15, to: 15 } }] }, // prettier-ignore
      { points: 60, rewards: [{ places: [{ name: "Old Hut" }], experience: { from: 90, to: 90 } }] }, // prettier-ignore
    ]);
    // Each of them can also have a conversation of its own, which holds the same reply.
    const own = speakers.map((speaker, index) => ({ ...well, id: `well ${index}`, speakers: [speaker] })); // prettier-ignore
    expect(openingsOf({ dialogues: own })).toMatchObject([
      { points: 10, rewards: [{ kind: "object", places: [{ name: "Westford" }, { name: "Old Hut" }] }] }, // prettier-ignore
    ]);
  });

  test("the same XP from two things without a name are no two ways to one of them", () => {
    const hides = (id: string, skill: string, position: ReturnType<typeof at>) =>
      talk(
        id,
        [
          { replies: [reply("touch", { check: asks(skill, 5) }), reply("leave")] },
          { actions: [action("giveExperience", { who: PLAYER, amount: 50 })] },
        ],
        [edge(1, 2, "touch")],
        { speakers: [{ objectId: id, objectName: null, position, presentAtStart: true }] },
      );
    const openings = openingsOf({
      dialogues: [hides("rock", "marksman", at()), hides("body", "intelligence", at(0, 0, "hut"))],
      cells: [cell("field", "outside", null), cell("hut", "inside", "Old Hut")],
    });
    expect(openings).toMatchObject([
      { stat: "intelligence", rewards: [{ places: [{ name: "Old Hut" }], instead: [] }] },
      { stat: "marksman", rewards: [{ places: [{ name: "Westford" }], instead: [] }] },
    ]);
  });

  test("a thing that opens for everyone opens nothing", () => {
    const well = talk(
      "well",
      [
        { replies: [reply("smash", { check: asks("intelligence", 5) }), reply("push")] },
        { actions: [action("changeScene", { value: "True" })] },
      ],
      [edge(1, 2, "smash"), edge(1, 2, "push")],
      {
        speakers: [
          { objectId: "well", objectName: "Dry Well", position: at(), presentAtStart: true },
        ],
      },
    );
    expect(openingsOf({ dialogues: [well] })).toEqual([]);
  });

  test("a reply that brings only an answer opens nothing", () => {
    const openings = openingsOf({
      people: [bo()],
      dialogues: [
        talk(
          "talk",
          [
            { replies: [reply("a", { check: asks("marksman", 5) }), reply("no")] },
            { lines: ["Oh."] },
          ],
          [edge(1, 2, "a")],
        ),
      ],
    });
    expect(openings).toEqual([]);
  });

  test("a conversation that nobody holds opens nothing", () => {
    const lost = talk("lost", [{ replies: [reply("a", { check: asks("marksman", 5) })] }]);
    expect(openingsOf({ dialogues: [lost] })).toEqual([]);
  });

  test("another reply that brings the same is named on both", () => {
    const openings = openingsOf({
      people: [bo()],
      dialogues: [
        talk(
          "talk",
          [
            {
              replies: [
                reply("a", { check: asks("marksman", 5) }),
                reply("b", { check: asks("intelligence", 6) }),
                reply("no"),
              ],
            },
            pays,
            pays,
          ],
          [edge(1, 2, "a"), edge(1, 3, "b")],
        ),
      ],
    });
    expect(openings).toMatchObject([
      { stat: "intelligence", rewards: [{ instead: [{ text: "Aim 5" }] }] },
      { stat: "marksman", rewards: [{ instead: [{ text: "Wits 6" }] }] },
    ]);
  });

  test("a reward that comes one reply later names both", () => {
    const openings = openingsOf({
      people: [bo()],
      dialogues: [
        talk(
          "talk",
          [
            {
              replies: [
                reply("a", { check: asks("marksman", 5), text: "Nice coat." }),
                reply("no"),
              ],
            },
            { replies: [reply("b", { text: "Give it to me." }), reply("bye")] },
            pays,
          ],
          [edge(1, 2, "a"), edge(2, 3, "b")],
        ),
      ],
    });
    expect(openings).toMatchObject([
      { rewards: [{ reply: expect.stringMatching(/^"Nice coat\.".*"Give it to me\."$/) }] },
    ]);
  });

  test("a reply says whose opinion it raises", () => {
    const speaker = { role: "speaker" as const, ref: null, quest: null, questObject: null, name: null }; // prettier-ignore
    const openings = openingsOf({
      people: [bo()],
      dialogues: [
        talk(
          "talk",
          [
            { replies: [reply("a", { check: asks("marksman", 5) }), reply("no")] },
            { actions: [action("changeRelationship", { who: speaker, amount: 20 })] },
          ],
          [edge(1, 2, "a")],
        ),
      ],
    });
    expect(openings).toMatchObject([{ rewards: [{ text: "+20 reputation with Bo" }] }]);
  });

  describe("in a conversation of a quest", () => {
    const steps = [pays, { actions: [action("setQuestState", { value: "started" })] }];
    const world = (hiddenInJournal: boolean): Partial<Snapshot> => ({
      people: [bo()],
      quests: [quest("debt", { name: "An Old Debt", hiddenInJournal })],
      dialogues: [
        talk(
          "talk",
          [
            {
              replies: [
                reply("a", { check: asks("marksman", 5) }),
                reply("b", { check: asks("intelligence", 5) }),
                reply("no"),
              ],
            },
            ...steps,
          ],
          [edge(1, 2, "a"), edge(1, 3, "b")],
          { quest: { kind: "quest", id: "debt" } },
        ),
      ],
    });

    test("the reward names the quest that the journal shows", () => {
      expect(openingsOf(world(false))).toMatchObject([
        { stat: "intelligence", rewards: [{ kind: "way", quest: "An Old Debt" }] },
        { stat: "marksman", rewards: [{ kind: "money", quest: "An Old Debt" }] },
      ]);
    });

    test("the reward keeps quiet about a quest that the game hides", () => {
      expect(openingsOf(world(true))).toMatchObject([
        { stat: "marksman", rewards: [{ kind: "money", quest: null }] },
      ]);
    });

    test("the name of a hidden quest stops the publication", () => {
      const site = publishedSite({ items: [COIN], ...world(true) });
      const refusalsWith = (name: string | null) => {
        const { openings, ...creation } = publishCreation(site);
        const named = openings.map((one) => ({
          ...one,
          rewards: one.rewards.map((reward) => ({ ...reward, quest: name })),
        }));
        const rest = { character: {} as CharacterDocument, basics: {} as RulesDocument, effects: [], words: [], enchantments: [], lore: null, closed: [] }; // prettier-ignore
        const rules = { creation: { ...creation, openings: named }, ...rest };
        return rulesRefusals(site, rules, new Set()).filter((problem) =>
          problem.startsWith("creation"),
        );
      };
      expect(refusalsWith(null)).toEqual([]);
      expect(refusalsWith("An Old Debt").join()).toContain("An Old Debt");
    });
  });

  describe("where a passed check gives XP", () => {
    const checkExperience: GameRules["checkExperience"] = ({ level, stat }) => level * (stat === null ? 1 : 10); // prettier-ignore
    const rewardsOf = (members: Partial<Snapshot>) =>
      publishCreation(
        publishedSite({ items: [COIN], ...members }, { checkExperience }),
      ).openings.flatMap(({ rewards }) => rewards);
    const asked = (text: string) => reply(text, { check: asks("marksman", 5), text });

    test("a reply that brings nothing else still has a row, with the name of who hears it", () => {
      const nodes = [{ replies: [asked("Hello, [npc]."), reply("no")] }, { lines: ["Oh."] }];
      const talks = [talk("talk", nodes, [edge(1, 2, "Hello, [npc].")])];
      expect(rewardsOf({ people: [bo()], dialogues: talks })).toMatchObject([
        {
          kind: "reply",
          text: "10 XP",
          experience: { from: 10, to: 10 },
          from: "Bo",
          reply: '"Hello, Bo."',
        },
      ]);
    });

    test("people of different levels give different XP for the same reply", () => {
      const talks = [talk("talk", [{ replies: [asked("Hello."), reply("no")] }])];
      const guard = (id: string, level: number) => {
        const plain = bo();
        return {
          ...plain,
          id,
          facts: { ...plain.facts, id, level: { fromArea: false, offset: 0, fixed: level } },
        };
      };
      const people = [guard("one", 3), guard("two", 1)];
      expect(rewardsOf({ people, dialogues: talks })).toMatchObject([
        { kind: "reply", text: "10 to 30 XP", experience: { from: 10, to: 30 } },
      ]);
    });

    test("a reply with a reward says both in one row", () => {
      const talks = [talk("talk", [{ replies: [asked("Pay me."), reply("no")] }, pays], [edge(1, 2, "Pay me.")])]; // prettier-ignore
      expect(rewardsOf({ people: [bo()], dialogues: talks })).toMatchObject([
        { kind: "money", text: "30 Pennies", experience: { from: 10, to: 10 } },
      ]);
    });

    test("the same reply in two courses of a conversation counts once", () => {
      const nodes = [
        { replies: [asked("Hello."), reply("no")] },
        { replies: [asked("Hello."), reply("bye")] },
      ];
      const talks = [talk("talk", nodes, [edge(1, 2, "no")])];
      expect(rewardsOf({ people: [bo()], dialogues: talks })).toHaveLength(1);
    });

    test("what comes before the reply is asked as well", () => {
      const nodes = [
        { replies: [reply("in", { check: asks("intelligence", 7) }), reply("no")] },
        { replies: [asked("Hello."), reply("bye")] },
      ];
      const talks = [talk("talk", nodes, [edge(1, 2, "in")])];
      expect(rewardsOf({ people: [bo()], dialogues: talks })).toContainEqual(
        expect.objectContaining({ reply: '"Hello."', also: [expect.objectContaining({ text: "Wits 7" })] }), // prettier-ignore
      );
    });
  });
});

test("a requirement names a race as the character creation does, with the name that talks use", () => {
  const isReed = check({
    kind: "race",
    subjects: [{ kind: "race", id: "marsh" }],
    who: PLAYER,
  });
  const either = check({ kind: "any", checks: [asks("marksman", 5), isReed] });
  const site = publishedSite({
    items: [COIN],
    characters: [character("own"), character("someone")],
    people: [bo()],
    races: [{ id: "marsh", assetName: "marsh", parent: null, name: "Marsh Elf", shortName: null, groups: [], lifeMode: "Alive", sight: { distance: 0, distanceOnceAware: 0, angle: 0, nearAngle: 0, nearDistance: 0 }, staggerSeconds: 2 }],
    playableRaces: [
      {
        id: "reed",
        name: "Reed Elf",
        description: "They live in the reeds.",
        character: { kind: "character", id: "own" },
        races: [{ kind: "race", id: "marsh" }],
        skillModifiers: [],
      },
    ],
    dialogues: [
      talk(
        "talk",
        [{ replies: [reply("ask", { check: either }), reply("no")] }, { actions: [action("changeMoney", { who: PLAYER, amount: 30 })] }],
        [edge(1, 2, "ask")],
      ),
    ],
  }); // prettier-ignore
  const { races, openings } = publishCreation(site);
  expect(races).toMatchObject([{ name: "Reed Elf", called: ["Marsh Elf"] }]);
  expect(openings).toMatchObject([
    { rewards: [{ instead: [{ text: expect.stringContaining("Reed Elf (Marsh Elf)") }] }] },
  ]);
});

describe("what a reply adds for good", () => {
  const change = (gameId: string, perLevel: number) => ({
    stat: { kind: "stat" as const, id: `stat ${gameId}` },
    isFactor: false,
    amount: { slot: 0, base: 0, perLevel, rounded: false },
  });
  const drinking = (lifetime: number, ...changes: ReturnType<typeof change>[]) => {
    const check = { ...asks("marksman", 0), value: "Medium" };
    const well = talk(
      "well",
      [
        { replies: [reply("drink", { text: "[Drink]", check }), reply("leave")] },
        {
          actions: [
            action("applyEffect", { who: PLAYER, effect: applied("brew", 2, lifetime) as never }),
          ],
        },
      ],
      [edge(1, 2, "drink")],
      {
        speakers: [at(), at(0, 0, "hut")].map((position, index) => ({ objectId: `well ${index}`, objectName: "Dry Well", position, presentAtStart: true })), // prettier-ignore
      },
    );
    const cells = [cell("field", "outside", null), { ...cell("hut", "inside", "Old Hut"), level: 20 }]; // prettier-ignore
    const effects = [{ ...effect("brew"), statChanges: changes }];
    return publishCreation(publishedSite({ items: [COIN], dialogues: [well], cells, effects }))
      .lasting;
  };

  test("says where the thing stands, what it asks for there and what it takes", () => {
    expect(drinking(-1, change("intelligence", 3), change("marksman", -1))).toEqual([
      {
        stat: "intelligence",
        points: 6,
        quest: null,
        from: "Dry Well",
        reply: "[Drink]",
        places: [
          { place: expect.objectContaining({ name: "Westford" }), needs: { stat: "marksman", points: 10 } }, // prettier-ignore
          { place: expect.objectContaining({ name: "Old Hut" }), needs: { stat: "marksman", points: 60 } }, // prettier-ignore
        ],
        also: "You also lose 2 Aim.",
      },
    ]);
  });

  test("leaves out what ends, and what takes as much as it gives", () => {
    expect(drinking(20, change("intelligence", 3))).toEqual([]);
    expect(drinking(-1, change("intelligence", 1), change("marksman", -1))).toEqual([]);
  });
});
