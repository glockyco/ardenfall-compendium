import { describe, expect, test } from "bun:test";
import type {
  Action,
  Check,
  CheckKind,
  Node,
  Participant,
  Snapshot,
} from "../../../contract/generated/snapshot.ts";
import { Evidence } from "../../src/reach/evidence.ts";
import { NO_PLAYS } from "../../src/reach/plays.ts";
import { indexSnapshot } from "../../src/snapshot/load.ts";
import {
  action,
  at,
  container,
  count,
  door,
  equipment,
  lock,
  part,
  person,
  placed,
  PLAYER,
  portal,
  recipeFor,
  reply,
  sceneSwitch,
  startedQuest,
  talk,
  WORLD,
} from "../publish/support.ts";
import { check, item, itemRef, quest, questObject, shop, snapshotOf } from "../snapshot/support.ts";

const evidenceOf = (members: Partial<Snapshot>): Evidence =>
  new Evidence(indexSnapshot(snapshotOf({ ...WORLD, ...members })), NO_PLAYS);

/** A quest whose rules take these steps one after another, from the start of the game. */
const rules = (id: string, steps: readonly Partial<Node>[], members = {}) =>
  quest(id, {
    graph: talk(
      "rules",
      steps,
      steps.slice(1).map((_, at) => ({ from: at + 1, to: at + 2, port: null })),
    ).graph,
    ...members,
  });
const state = (questId: string, value: string): Action =>
  action("setQuestState", { value, questPart: part(questId) });
const isIn = (questId: string, value: string) =>
  check({ kind: "questState", value, questPart: part(questId) });

/** The door into the hut takes a key, and no lockpick opens it. */
const lockedHut: Partial<Snapshot> = {
  items: [item("key"), item("gem")],
  portals: [portal("in", at(10), "out"), portal("out", at(0, 0, "hut"), "in")],
  doors: [
    door("gate", {
      portal: { kind: "portal", id: "in" },
      lock: lock({ canBePicked: false, keys: [itemRef("key")] }),
    }),
    door("hatch", { portal: { kind: "portal", id: "out" }, position: at(0, 0, "hut") }),
  ],
};
const inHut = (id: string) => placed(id, { position: at(3, 0, "hut") });

describe("doors and keys", () => {
  test("a key that lies outside opens the door, and the door the way to what is behind it", () => {
    const evidence = evidenceOf({ ...lockedHut, placedItems: [placed("key"), inHut("gem")] });
    expect(evidence.item("gem").kind).toBe("reachable");
  });

  test("a key behind its own door opens nothing, and the lock cuts off what is there", () => {
    const evidence = evidenceOf({ ...lockedHut, placedItems: [inHut("key"), inHut("gem")] });
    for (const id of ["key", "gem"])
      expect(evidence.item(id)).toMatchObject({ kind: "unavailable", cut: { by: "gate" } });
  });

  test("a key without a known source leaves doubt behind the door", () => {
    const evidence = evidenceOf({ ...lockedHut, placedItems: [inHut("gem")] });
    expect(evidence.item("gem").kind).toBe("unconfirmed");
  });

  test("a key that a reachable shop sells opens the door", () => {
    const trader = person("p", "Ann", {
      shop: { kind: "shop", id: "stall" },
      dialogues: [{ kind: "dialogue", id: "trade" }],
    });
    const selling = {
      ...lockedHut,
      placedItems: [inHut("gem")],
      shops: [shop("stall", { items: [count(itemRef("key"))] })],
      people: [trader],
      dialogues: [talk("trade", [{ replies: [reply("a", { actions: [action("openShop")] })] }])],
    };
    expect(evidenceOf(selling).item("gem").kind).toBe("reachable");
    const inside = { ...trader, position: at(3, 0, "hut") };
    expect(evidenceOf({ ...selling, people: [inside] }).item("gem")).toMatchObject({
      kind: "unavailable",
      cut: { by: "gate" },
    });
  });

  test("a locked door on the way divides the ground", () => {
    const grounds = (WORLD.grounds ?? []).map((ground) =>
      ground.map.id === "outside" ? { ...ground, ...corridor } : ground,
    );
    const members = (key: Partial<Snapshot>) => ({
      grounds,
      items: [item("key"), item("gem")],
      doors: [
        door("gate", {
          position: at(20),
          lock: lock({ canBePicked: false, keys: [itemRef("key")] }),
        }),
      ],
      ...key,
    });
    const gem = placed("gem", { position: at(40) });
    const here = evidenceOf(members({ placedItems: [placed("key"), gem] }));
    expect(here.item("gem").kind).toBe("reachable");
    const beyond = evidenceOf(members({ placedItems: [gem] }));
    expect(beyond.item("gem").kind).toBe("unconfirmed");
  });
});

/** One metre wide from west to east, so nobody gets around a door. */
const corridor = {
  vertices: [-10, 0, -0.5, -10, 0, 0.5, 50, 0, 0.5, 50, 0, -0.5].map((metres) => metres * 1000),
  triangles: [0, 1, 2, 0, 2, 3],
  links: [0, 1],
};

describe("circles", () => {
  test("two things that are each made from the other never start", () => {
    const circle: Partial<Snapshot> = {
      items: [item("dough"), item("bread")],
      recipes: [
        recipeFor("a", "Bread", "bread", {
          knownAtStart: true,
          ingredients: [{ item: itemRef("dough"), tag: null, count: 1 }],
        }),
        recipeFor("b", "Dough", "dough", {
          knownAtStart: true,
          ingredients: [{ item: itemRef("bread"), tag: null, count: 1 }],
        }),
      ],
    };
    // No way is known to be cut, so a way that we don't know could still lead into it.
    expect(evidenceOf(circle).item("bread").kind).toBe("unconfirmed");
    const fed = evidenceOf({ ...circle, placedItems: [placed("dough")] });
    expect(fed.item("bread").kind).toBe("reachable");
    expect(fed.recipe("b").kind).toBe("reachable");
  });
});

describe("quests", () => {
  const prize = (members = {}) => ({
    rewardSets: [
      {
        number: 1,
        name: null,
        given: "OnSuccess",
        enabledAtStart: true,
        rewards: [
          {
            gameClass: "SomeReward",
            amount: null,
            amountName: null,
            faction: null,
            questObject: null,
            items: [count(itemRef("gem"))],
          },
        ],
      },
    ],
    ...members,
  });
  const items = [item("gem"), item("key")];

  test("an item that only a reward gives comes with the end of the quest", () => {
    const [start, end] = [
      { actions: [state("q", "started")] },
      { actions: [state("q", "succeeded")] },
    ];
    const ended = evidenceOf({ items, quests: [rules("q", [start, end], prize())] });
    expect(ended.quest("q").kind).toBe("reachable");
    expect(ended.item("gem").kind).toBe("reachable");
    const endless = evidenceOf({ items, quests: [rules("q", [start], prize())] });
    expect(endless.quest("q").kind).toBe("unconfirmed");
    expect(endless.item("gem").kind).toBe("unconfirmed");
  });

  test("a disabled quest gives nothing and brings nobody", () => {
    const ann = { ...person("p", "Ann"), position: at(0, 0, "cellar") };
    const places = [
      {
        objectId: null,
        objectName: null,
        position: at(5),
        who: {
          role: "named" as const,
          ref: { kind: "person" as const, id: "p" },
          quest: null,
          questObject: null,
          name: null,
        },
      },
    ];
    const steps = [
      {
        actions: [
          state("q", "started"),
          state("q", "succeeded"),
          action("teleport", { questPart: { ...part("q"), questObject: 7 } }),
        ],
      },
    ];
    const members = (disabled: boolean) => ({
      items,
      people: [ann],
      quests: [
        rules("q", steps, prize({ disabled, objects: [questObject({ number: 7, places })] })),
      ],
    });
    expect(evidenceOf(members(false)).person("p").kind).toBe("reachable");
    const off = evidenceOf(members(true));
    for (const reach of [off.quest("q"), off.item("gem")])
      expect(reach).toMatchObject({ kind: "unavailable", cut: { by: "q" } });
    expect(off.person("p").kind).toBe("unconfirmed");
  });

  test("only a kind of check that anyone can pass proves what comes after it", () => {
    const player: Participant = { role: "player", ref: null, quest: null, questObject: null, name: null }; // prettier-ignore
    const speaker: Participant = { ...player, role: "speaker" };
    const classes: [string, Partial<Check>, string][] = [
      ["a kind that nobody has sorted", { kind: "brandNew" as CheckKind }, "unconfirmed"],
      ["a number that grows", { kind: "level", who: player, amount: 5 }, "reachable"],
      ["a faction of the player", { kind: "faction", who: player }, "unconfirmed"],
      ["a faction of the speaker", { kind: "faction", who: speaker }, "reachable"],
      ["the recipes that a player knows", { kind: "recipeLearned", amount: 10 }, "unconfirmed"],
      ["a fight nearby", { kind: "inCombat" }, "unconfirmed"],
      ["no fight nearby", { kind: "inCombat", negated: true }, "reachable"],
    ];
    const found = classes.map(([name, members]) => {
      const gift = action("giveItem", { who: PLAYER, subjects: [itemRef("gem")] });
      const evidence = evidenceOf({
        items: [item("gem")],
        people: [person("bo", "Bo", { dialogues: [{ kind: "dialogue", id: "talk" }] })],
        dialogues: [talk("talk", [{ condition: check(members), actions: [gift] }])],
      });
      return [name, evidence.item("gem").kind];
    });
    expect(found).toEqual(classes.map(([name, , kind]) => [name, kind]));
  });

  test("what a check asks for has to be there first", () => {
    const named = (id: string): Participant => ({
      role: "named",
      ref: { kind: "person", id },
      quest: null,
      questObject: null,
      name: null,
    });
    const asked = (kind: CheckKind, members: Partial<Check> = {}) => check({ kind, ...members });
    const meadow = { objectId: null, objectName: null, who: null };
    const spotAt = (z: number) => ({
      quests: [
        rules("q", [{ actions: [state("q", "started")] }], {
          objects: [questObject({ number: 7, places: [{ ...meadow, position: at(5, z) }] })],
        }),
      ],
    });
    const doing = (...actions: Action[]) => ({
      quests: [rules("q", [{ actions: [state("q", "started"), ...actions] }])],
    });
    const ann = (cell: "field" | "cellar") => ({
      people: [{ ...person("ann", "Ann"), position: at(5, 0, cell) }],
    });
    const phase = { ...part("q"), phase: 2 };
    const task = { ...phase, objective: 1 };
    const key = { who: PLAYER, subjects: [itemRef("key")] };
    const [nothing, lies]: Partial<Snapshot>[] = [{}, { placedItems: [placed("key")] }];
    const cases: [what: string, check: Check, without: Partial<Snapshot>, given: Partial<Snapshot>][] = [
      ["an item in the bag", asked("item", key), nothing!, lies!],
      ["a book that was read", asked("bookRead", key), nothing!, lies!],
      ["a quest that failed", isIn("q", "failed"), doing(), doing(state("q", "failed"))],
      ["a stage of a quest", asked("questPhase", { questPart: phase }), doing(), doing(action("setQuestPhase", { questPart: phase }))],
      ["a task that is done", asked("questObjective", { questPart: task }), doing(), doing(action("setObjective", { value: "succeeded", questPart: task }))],
      ["a spot of a quest", asked("atQuestLocation", { who: PLAYER, questPart: { ...part("q"), questObject: 7 } }), spotAt(-900), spotAt(0)],
      ["someone to meet", asked("spawned", { who: named("ann") }), ann("cellar"), ann("field")],
      ["someone to kill", asked("dead", { who: named("ann") }), ann("cellar"), ann("field")],
    ]; // prettier-ignore
    const giving = (condition: Check, { people = [], ...members }: Partial<Snapshot>) =>
      evidenceOf({
        items,
        people: [person("bo", "Bo", { dialogues: [{ kind: "dialogue", id: "talk" }] }), ...people],
        dialogues: [
          talk("talk", [
            {
              condition,
              actions: [action("giveItem", { who: PLAYER, subjects: [itemRef("gem")] })],
            },
          ]),
        ],
        ...members,
      }).item("gem").kind;
    expect(
      cases.map(([what, asks, without, given]) => [
        what,
        giving(asks, without),
        giving(asks, given),
      ]),
    ).toEqual(cases.map(([what]) => [what, "unconfirmed", "reachable"]));
  });

  test("a reward comes only with its own end of the quest, and once a step has switched it on", () => {
    const [set] = prize().rewardSets;
    const gem = (changes: Partial<NonNullable<typeof set>>, ...actions: Action[]) =>
      evidenceOf({
        items,
        quests: [
          rules("q", [{ actions: [state("q", "started"), ...actions] }], {
            rewardSets: [{ ...set!, ...changes }],
          }),
        ],
      }).item("gem").kind;
    const switching = action("enableRewards", { questPart: { ...part("q"), rewardSet: 1 } });
    const [won, lost] = [state("q", "succeeded"), state("q", "failed")];
    expect({
      failure: [gem({ given: "OnFailure" }, won), gem({ given: "OnFailure" }, lost)],
      success: [gem({}, lost), gem({}, won)],
      switched: [
        gem({ enabledAtStart: false }, won),
        gem({ enabledAtStart: false }, won, switching),
      ],
    }).toEqual({
      failure: ["unconfirmed", "reachable"],
      success: ["unconfirmed", "reachable"],
      switched: ["unavailable", "reachable"],
    });
  });

  test("a step after a check that nobody can read is unconfirmed, and so is what follows", () => {
    const evidence = evidenceOf({
      items,
      quests: [
        startedQuest("p"),
        rules(
          "q",
          [
            { actions: [state("q", "started")] },
            { condition: check({ kind: "script" }), actions: [state("q", "succeeded")] },
          ],
          prize(),
        ),
      ],
    });
    expect(evidence.item("gem").kind).toBe("unconfirmed");
  });

  test("what a check needs is found anywhere, whatever comes first in the export", () => {
    const first = rules("first", [
      { condition: isIn("last", "started"), actions: [state("first", "started")] },
    ]);
    const last = rules("last", [{ actions: [state("last", "started"), state("last", "failed")] }]);
    const waiting = evidenceOf({ quests: [first, last] });
    expect(waiting.quest("last").kind).toBe("reachable");
    expect(
      evidenceOf({
        quests: [
          rules("first", [
            {
              condition: isIn("last", "succeeded"),
              actions: [state("first", "started"), state("first", "failed")],
            },
          ]),
          last,
        ],
      }).quest("first").kind,
    ).toBe("unconfirmed");
  });

  test("a variable counts only for a value that some step sets", () => {
    const set = action("setQuestVariable", {
      name: "door",
      value: "True",
      operation: "Set",
      questPart: part("q"),
    });
    const wanting = (value: string) =>
      rules("q", [
        { actions: [state("q", "started"), set] },
        {
          condition: check({
            kind: "questVariable",
            comparison: "EqualTo",
            name: "door",
            value,
            questPart: part("q"),
          }),
          actions: [state("q", "succeeded")],
        },
      ]);
    expect(evidenceOf({ quests: [wanting("True")] }).quest("q").kind).toBe("reachable");
    expect(evidenceOf({ quests: [wanting("Ajar")] }).quest("q").kind).toBe("unconfirmed");
  });

  test("a count is reached when every step adds one, and can be missed otherwise", () => {
    const counting = (amount: number) => {
      const variable = { name: "hits", questPart: part("q") };
      const add = action("setQuestVariable", { ...variable, amount, operation: "Add" });
      const isFour = check({
        kind: "questVariable",
        comparison: "EqualTo",
        amount: 4,
        ...variable,
      });
      return evidenceOf({
        quests: [
          rules("q", [
            { actions: [state("q", "started"), add] },
            { condition: isFour, actions: [state("q", "succeeded")] },
          ]),
        ],
      }).quest("q").kind;
    };
    expect(counting(1)).toBe("reachable");
    expect(counting(3)).toBe("unconfirmed");
  });

  test("what only appears once a quest succeeded waits for it", () => {
    const chest = container("chest", { presentAtStart: false, items: [count(itemRef("gem"))] });
    const switches = [
      sceneSwitch("s", {
        when: isIn("q", "succeeded"),
        turnsOn: [{ kind: "container", id: "chest" }],
      }),
    ];
    const members = (steps: readonly Partial<Node>[]) => ({
      items,
      containers: [chest],
      switches,
      quests: [rules("q", steps)],
    });
    const done = { actions: [state("q", "started"), state("q", "succeeded")] };
    expect(evidenceOf(members([done])).item("gem").kind).toBe("reachable");
    const never = { ...done, condition: check({ kind: "never" }) };
    expect(evidenceOf(members([never])).item("gem").kind).toBe("unavailable");
  });
});

test("a spell has the class of what casts it", () => {
  const scroll = item("scroll", {
    equipment: equipment(),
    spell: {
      kind: "slate",
      primary: { ref: { kind: "spell", id: "fire" }, levels: [] },
      secondary: null,
      manaCost: 1,
      cooldown: 0,
      slateType: null,
      minimumSkill: null,
    },
  });
  const spells = ["fire", "ice"].map((id) => ({
    id,
    assetName: id,
    name: id,
    icon: null,
    skill: null,
    illegal: false,
    tooltip: { text: "", values: [] },
    slots: [],
    casts: [],
  }));
  const evidence = evidenceOf({ items: [scroll], spells, placedItems: [placed("scroll")] });
  expect(evidence.spell("fire")?.kind).toBe("reachable");
  expect(evidence.spell("ice")).toBeNull();
});
