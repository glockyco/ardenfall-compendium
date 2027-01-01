import { Wording } from "../../src/publish/wording.ts";
import { describe, expect, test } from "bun:test";
import type {
  Action,
  Check,
  Dialogue,
  Edge,
  Node,
  Quest,
  QuestObjective,
  QuestPhase,
  QuestPlace,
  RewardSet,
  Snapshot,
} from "../../../contract/generated/snapshot.ts";
import type { QuestDocument } from "../../src/publish/document.ts";
import { publishItems } from "../../src/publish/items.ts";
import { publishPlaces } from "../../src/publish/places.ts";
import { publishQuests, type QuestSearch } from "../../src/publish/quest-pages.ts";
import { LIMITS } from "../../src/publish/quest-ways.ts";
import { NO_PLAYS } from "../../src/reach/plays.ts";
import type { GameRules } from "../../src/rules/game.ts";
import { refusals } from "../../src/publish/refusals.ts";
import { publishSite } from "../../src/publish/site.ts";
import { QuestRules, QuestRun } from "../../src/rules/quest-run.ts";
import { indexSnapshot } from "../../src/snapshot/load.ts";
import {
  check,
  faction,
  item,
  itemRef,
  quest,
  questObject,
  snapshotOf,
} from "../snapshot/support.ts";
import {
  ruled,
  action,
  at,
  COIN,
  part,
  person,
  placed,
  PLAYER,
  reply,
  stat,
  talk,
  trait,
  WORLD,
} from "./support.ts";

// The quests of Westford: Old Ada has lost her goose, and Bram the miller may have it.

const LOST = "lost-goose";
const PHASE = "PhaseStateFlowNode";

const objective = (number: number, name: string, members: Partial<QuestObjective> = {}) => ({
  number,
  name,
  info: null,
  journalEntry: null,
  successJournalEntry: null,
  failureJournalEntry: null,
  optional: false,
  hidden: false,
  markers: [],
  ...members,
});

const phase = (
  number: number,
  objectives: QuestObjective[],
  journalEntry: string | null = null,
): QuestPhase => ({
  number,
  name: `Phase ${number}`,
  journalEntry,
  completedJournalEntry: null,
  objectives,
});

const inPhase = (number: number): Check =>
  check({ kind: "questPhase", questPart: { ...part(LOST), phase: number } });
const isStarted = (value: string, id = LOST): Check =>
  check({ kind: "questState", value, questPart: part(id) });
const setState = (value: string, id = LOST): Action =>
  action("setQuestState", { value, questPart: part(id) });
const setPhase = (number: number): Action =>
  action("setQuestPhase", { questPart: { ...part(LOST), phase: number } });
const doTask = (stage: number, number: number): Action =>
  action("setObjective", {
    value: "succeeded",
    questPart: { ...part(LOST), phase: stage, objective: number },
  });
const coins = (number: number, amount: number, enabledAtStart = true): RewardSet => ({
  number,
  name: `Set ${number}`,
  given: "OnSuccess",
  enabledAtStart,
  rewards: [
    {
      gameClass: "GoldQuestReward",
      amount,
      amountName: null,
      faction: null,
      questObject: null,
      items: [],
    },
  ],
});

const flow = (number: number): Partial<Node> => ({
  gameClass: PHASE,
  role: "trigger",
  entry: true,
  trigger: inPhase(number),
  actions: [setPhase(number)],
});
const edge = (from: number, to: number, port: string | null = null): Edge => ({ from, to, port });

/** Whether a switch of the quest is on, and the step that turns it on. */
const holds = (name: string): Check =>
  check({ kind: "questVariable", comparison: "EqualTo", name, value: "True", questPart: part(LOST) }); // prettier-ignore
const turnOn = (name: string): Action =>
  action("setQuestVariable", { name, value: "True", operation: "Set", questPart: part(LOST) });
const switches = (...names: string[]) =>
  names.map((name) => ({ name, valueType: "System.Boolean", startValue: "False" }));
/** Switches on what `coins` pays in its second set. */
const PAY_MORE = action("enableRewards", {
  value: "True",
  questPart: { ...part(LOST), rewardSet: 1 },
});

/** One reply for each row: what the player says, when, and what follows. */
const conversation = (
  id: string,
  rows: readonly { text: string; when?: Check | null; check?: Check; does: Action[] }[],
): Dialogue =>
  talk(
    id,
    rows
      .flatMap(({ text, when = null, check: asked = null }) => [
        {
          role: "choice" as const,
          entry: true,
          replies: [reply("said", { text, condition: when, check: asked })],
        },
        { role: "action" as const, entry: false },
      ])
      .map((node, index) => {
        const row = rows[(index - 1) / 2];
        return index % 2 === 1 && row !== undefined ? { ...node, actions: row.does } : node;
      }),
    rows.map((_, index) => edge(index * 2 + 1, index * 2 + 2, "said")),
    { quest: { kind: "quest", id: LOST } },
  );

const BEGIN = {
  text: "I'll look for her.",
  when: isStarted("unstarted"),
  does: [setState("started")],
};
const TELL = { text: "I found this feather.", when: inPhase(2), does: [doTask(2, 0)] };

const FEATHER = item("feather", { name: "Goose Feather" });

const ADA = person("ada", "Old Ada", {});
const BRAM = { ...person("bram", "Bram the Miller", {}), position: at(20, 5) };
const talking = (id: string, name: string, ...dialogues: string[]) =>
  person(id, name, { dialogues: dialogues.map((one) => ({ kind: "dialogue", id: one })) });

/** A second quest without tasks, which Bram gives. */
const GRAIN = quest("grain", {
  name: "Grain for Bram",
  phases: [],
  graph: talk("grain rules", [{ entry: false }]).graph,
});

const requiring = (id: string, needed: string[]) => ({
  who: {
    role: "questObject" as const,
    ref: { kind: "person" as const, id },
    quest: null,
    questObject: null,
    name: null,
  },
  failsOnDeath: true,
  alwaysTalks: true,
  needed,
});

const IS_BRAM = requiring("bram", []).who;

/** Ada asks for a feather as proof, and then the player tells her about it. */
function goose(members: Partial<Quest> = {}, extra: Partial<Snapshot> = {}): Partial<Snapshot> {
  const rules = talk(
    "rules",
    [
      { gameClass: "QuestStartFlowNode", role: "trigger", trigger: isStarted("started") },
      flow(5),
      flow(2),
      { entry: false, actions: [setState("succeeded")] },
      {
        gameClass: "OnGetItemNode",
        entry: true,
        role: "trigger",
        trigger: check({ kind: "item", who: PLAYER, subjects: [itemRef("feather")] }),
      },
      { entry: false, actions: [doTask(5, 0)] },
    ],
    [edge(1, 2), edge(2, 3, "output"), edge(3, 4, "output"), edge(5, 6)],
  );
  return {
    items: [COIN, FEATHER],
    placedItems: [placed("feather", { position: at(-30, 0) })],
    people: [ADA, BRAM],
    quests: [
      quest(LOST, {
        name: "The Lost Goose",
        journalOnStart: "Ada's goose is gone.",
        journalOnSuccess: "Ada knows where her goose is.",
        // The numbers of the phases don't follow the order in which they come.
        phases: [
          phase(2, [objective(0, "Tell Ada about it")], "I should go back to Ada."),
          phase(5, [objective(0, "Find a trace of the goose.")], "I should look for feathers."),
        ],
        objects: [
          questObject({
            number: 1,
            people: [{ kind: "person", id: "ada" }],
            dialogues: [{ kind: "dialogue", id: "with ada" }],
          }),
        ],
        rewardSets: [coins(0, 40)],
        graph: rules.graph,
        ...members,
      }),
    ],
    dialogues: [conversation("with ada", [BEGIN, TELL])],
    ...extra,
  };
}

/** The rules of the quest and more steps, which count on from 7. */
function rulesWith(steps: Partial<Node>[], edges: Edge[]) {
  const { nodes = [], edges: own = [] } = goose().quests?.[0]?.graph ?? {};
  const plain = nodes.map(({ id: _, ...node }) => node);
  return talk("rules", [...plain, ...steps], [...own, ...edges]).graph;
}

function documents(
  members: Partial<Snapshot>,
  rules: Partial<GameRules> = {},
  search: Partial<QuestSearch> = {},
) {
  const items = publishItems(
    ruled(indexSnapshot(snapshotOf({ ...WORLD, ...members })), rules),
    NO_PLAYS,
    new Wording(new Map()),
  );
  return publishQuests(items, publishPlaces(items), search);
}

function page(members: Partial<Snapshot>, address = "the-lost-goose"): QuestDocument {
  const found = documents(members).documents.find((one) => one.address === address);
  if (found === undefined) throw new Error(`There is no quest ${address}.`);
  return found;
}

const wordsOf = (notes: QuestDocument["closes"]) => notes.map(({ text }) => text);
const titles = ({ steps }: QuestDocument) => steps.map(({ title }) => title);

describe("a short quest", () => {
  test("its steps come in the order of the rules, each with whom and what it takes", () => {
    const found = page(goose());
    expect(titles(found)).toEqual(["Find a trace of the goose", "Tell Ada about it"]);
    const [first, second] = found.steps;
    expect(first?.items.map(({ item: { name } }) => name)).toEqual(["Goose Feather"]);
    expect(first?.spots).toEqual([{ map: "world", x: -30, y: 0, z: 0 }]);
    expect(first?.journal).toEqual(["I should look for feathers."]);
    expect(second?.people.map(({ name, part: does }) => [name, does])).toEqual([
      ["Old Ada", "talk"],
    ]);
    expect(second?.place?.name).toBe("Westford");
  });

  test("a stage ends with tasks that the journal never shows", () => {
    const hidden = [0, 1].map((number) => objective(number, `Secret ${number}`, { hidden: true }));
    const { steps, rewards } = page(
      goose(
        { phases: [phase(2, hidden), phase(5, [objective(0, "Find a trace of the goose.")])] },
        {
          dialogues: [
            conversation("with ada", [
              BEGIN,
              { text: "One.", when: inPhase(2), does: [doTask(2, 0)] },
              { text: "Two.", when: inPhase(2), does: [doTask(2, 1)] },
            ]),
          ],
        },
      ),
    );
    expect(steps.length).toBeGreaterThan(1);
    expect(rewards.map(({ text }) => text)).toEqual(["40 Pennies"]);
  });

  test("the money has the name of the plain coin, not of a pile that is worth as much", () => {
    const pile = item("pile", { ...COIN, id: "pile", name: "Pennies Pile" });
    const { rewards } = page(goose({}, { items: [pile, COIN, FEATHER] }));
    expect(rewards.map(({ text }) => text)).toEqual(["40 Pennies"]);
  });

  test("what only a later stage asks for doesn't slow down the search of an earlier one", () => {
    const facts = Array.from({ length: 14 }, (_, number) => `fact ${number}`);
    const { documents: found, cut } = documents(
      goose(
        {
          phases: [
            phase(2, [objective(0, "Tell Ada about it")]),
            phase(5, [
              objective(0, "Find a trace of the goose."),
              // Nobody can do it, so the search looks at every state.
              objective(1, "Ask the fox", { optional: true }),
            ]),
          ],
        },
        {
          dialogues: [
            conversation("with ada", [
              BEGIN,
              TELL,
              {
                text: "I know everything.",
                when: check({ kind: "all", checks: [inPhase(2), ...facts.map(holds)] }),
                does: [setState("succeeded")],
              },
              ...facts.map((name) => ({ text: `Tell me ${name}.`, does: [turnOn(name)] })),
            ]),
          ],
        },
      ),
    );
    expect([...cut]).toEqual([]);
    expect(found.map(titles)).toEqual([["Find a trace of the goose", "Tell Ada about it"]]);
  });

  test("many tasks in any order are searched one by one, also when one of them can't be done", () => {
    const count = 14;
    const members = goose(
      {
        phases: [
          phase(
            2,
            Array.from({ length: count }, (_, number) =>
              objective(number, `Ask neighbour ${number}`, { optional: number % 2 === 1 }),
            ).concat(objective(count, "Ask the fox", { optional: true })),
          ),
          phase(5, [objective(0, "Find a trace of the goose.")]),
        ],
      },
      {
        dialogues: [
          conversation("with ada", [
            BEGIN,
            ...Array.from({ length: count }, (_, number) => ({
              text: `Neighbour ${number} saw nothing.`,
              when: inPhase(2),
              does: [doTask(2, number)],
            })),
          ]),
        ],
      },
    );
    const { documents: found, cut } = documents(members);
    expect([...cut]).toEqual([]);
    const [steps = []] = found.map((one) => one.steps);
    expect(steps).toHaveLength(count + 1);
    expect(steps.filter(({ optional }) => optional)).toHaveLength(count / 2);
  });

  test("a conversation that counts points leads to the ending with the most", () => {
    const count = (name: string) =>
      check({ kind: "graphVariable", comparison: "GreaterThan", name, value: null });
    const add = (name: string) => action("setGraphVariable", { name, amount: 1, operation: "Add" });
    const judging = talk(
      "with ada",
      [
        {
          role: "choice",
          entry: true,
          replies: [
            reply("start", {
              text: "I'll look for her.",
              condition: isStarted("unstarted"),
              actions: [setState("started")],
            }),
            reply("judge", { text: "It was Bram or the fox.", condition: inPhase(2) }),
          ],
        },
        {
          role: "choice",
          entry: false,
          replies: [
            reply("bram", { text: "It was Bram.", actions: [add("bram")] }),
            reply("fox", { text: "It was the fox.", actions: [add("fox")] }),
          ],
        },
        {
          role: "action",
          entry: false,
          branches: [
            { port: "bram", condition: { ...count("bram"), comparedWith: count("fox") } },
            { port: "fox", condition: null },
          ],
        },
        { role: "action", entry: false, actions: [setState("failed")] },
        { role: "action", entry: false, actions: [doTask(2, 0)] },
      ],
      [
        edge(1, 2, "judge"),
        edge(2, 3, "bram"),
        edge(2, 3, "fox"),
        edge(3, 4, "bram"),
        edge(3, 5, "fox"),
      ],
      { quest: { kind: "quest", id: LOST } },
    );
    const { steps } = page(goose({}, { dialogues: [judging] }));
    const options = steps.at(-1)?.choice?.options ?? [];
    expect(options.map(({ ways, fails }) => [ways[0]?.label, fails])).toEqual([
      ["It was the fox.", false],
      ["It was Bram.", true],
    ]);
    // Only the side that the rules ask for has replies that a page can name.
    expect(
      options.map(({ counted }) => [counted?.way, counted?.replies.map(({ text }) => text)]),
    ).toEqual([
      [["It was the fox."], []],
      [["It was Bram."], ["It was Bram."]],
    ]);
  });

  const spot = (id: string | null, x: number, z: number) => ({
    objectId: null,
    objectName: null,
    who: id === null ? null : requiring(id, []).who,
    position: at(x, z),
  });
  const group = [spot("bram", 80, 80), spot("ada", 60, 40)];
  const move = (value: string | null, id: string | null = null) =>
    action("teleport", {
      who: id === null ? null : requiring(id, []).who,
      value,
      questPart: { ...part(LOST), questObject: 9 },
    });
  test.each([
    ["alone", [move(null, "ada")], [spot(null, 60, 40)], { x: 60, z: 40 }],
    ["in a group", [move(null)], group, { x: 60, z: 40 }],
    ["in a group, and back again", [move(null), move("PreviousPoint")], group, { x: 0, z: 0 }],
  ])("a step stands where the quest has put its people %s", (_, actions, places, spotOnMap) => {
    const members = goose({
      graph: rulesWith(
        [
          {
            gameClass: "OnQuestLoadState",
            role: "trigger",
            entry: true,
            trigger: check({ kind: "questCreated" }),
          },
          { entry: false, actions },
        ],
        [edge(7, 8)],
      ),
      objects: [...(goose().quests?.[0]?.objects ?? []), questObject({ number: 9, places })],
    });
    expect(page(members).steps.at(-1)?.spots).toEqual([{ map: "world", y: 0, ...spotOnMap }]);
  });

  test("many gifts beside the way don't use up the search, and the way doesn't name them", () => {
    const gifts = Array.from({ length: 16 }, (_, number) =>
      item(`gift ${number}`, { name: `Gift ${number}` }),
    );
    const asking: Dialogue = talk(
      "with ada",
      [
        {
          role: "choice",
          entry: true,
          replies: [
            ...gifts.map(({ name }, number) =>
              reply(`gift ${number}`, {
                text: `May I have ${name}?`,
                actions: [
                  action("giveItem", { who: PLAYER, subjects: [itemRef(`gift ${number}`)] }),
                ],
              }),
            ),
            reply("start", {
              text: "I'll look for her.",
              condition: isStarted("unstarted"),
              actions: [setState("started")],
            }),
            reply("tell", {
              text: "I found this feather.",
              condition: inPhase(2),
              actions: [doTask(2, 0)],
            }),
          ],
        },
      ],
      gifts.map((_, number) => edge(1, 1, `gift ${number}`)),
      { quest: { kind: "quest", id: LOST } },
    );
    const members = goose({}, { items: [COIN, FEATHER, ...gifts], dialogues: [asking] });
    const { documents: found, cut } = documents(members);
    expect([...cut]).toEqual([]);
    expect(found.map(titles)).toEqual([["Find a trace of the goose", "Tell Ada about it"]]);
    expect(found.flatMap(({ steps }) => steps.filter(({ choice }) => choice !== null))).toEqual([]);
  });

  test("the page opens with who starts it, and ends with what everyone gets", () => {
    const { opening, about, rewards, ending } = page(goose());
    expect(opening).toMatch(/^Old Ada .*in Westford\.$/);
    expect(about).toBe("Ada's goose is gone.");
    expect(rewards.map(({ text }) => text)).toEqual(["40 Pennies"]);
    expect(ending).toEqual(["Ada knows where her goose is."]);
  });

  test("a hidden, a disabled and an unnamed quest get no page", () => {
    for (const members of [{ hiddenInJournal: true }, { disabled: true }, { name: "test_goose" }])
      expect(documents(goose(members)).documents).toEqual([]);
  });
});

describe("what hangs on something that a player may not have done", () => {
  const isSpotless = holds("spotless");
  const variables = switches("spotless", "dusty");
  const phases = [
    phase(2, [objective(0, "Tell Ada about it")]),
    phase(5, [
      objective(0, "Find a trace of the goose."),
      objective(1, "Offer to wash the goose", { optional: true }),
    ]),
  ];
  const talks = [
    conversation("with ada", [
      BEGIN,
      { text: "Is she a clean goose?", when: inPhase(5), does: [turnOn("dusty")] },
      {
        text: "Shall I wash the goose?",
        when: check({ kind: "all", checks: [inPhase(5), holds("dusty")] }),
        does: [turnOn("spotless"), doTask(5, 1)],
      },
      TELL,
    ]),
  ];

  test("every line that the journal can write after the end is told", () => {
    const line = (questObject: number) =>
      action("addJournalEntry", { questPart: { ...part(LOST), questObject } });
    const { objects = [] } = goose().quests?.[0] ?? {};
    const found = page(
      goose(
        {
          variables,
          phases,
          graph: rulesWith(
            [
              {
                gameClass: "OnQuestStateChange",
                role: "trigger",
                entry: true,
                trigger: check({ kind: "questState", questPart: part(LOST) }),
              },
              {
                entry: false,
                branches: [
                  { port: "True", condition: isSpotless },
                  { port: "False", condition: null },
                ],
              },
              { entry: false, actions: [line(7)] },
              { entry: false, actions: [line(8)] },
            ],
            [edge(7, 8, "On Succeed"), edge(8, 9, "True"), edge(8, 10, "False")],
          ),
          objects: [
            ...objects,
            questObject({ number: 7, journalEntry: "The goose shines." }),
            questObject({ number: 8, journalEntry: "The goose is as dirty as ever." }),
          ],
        },
        { dialogues: talks },
      ),
    );
    expect(
      found.steps.map(({ title, hints }) => [title, hints.map(({ text }) => text)]),
    ).toContainEqual(["Offer to wash the goose", [expect.stringContaining('"The goose shines."')]]);
    expect(found.ending).toContain("The goose is as dirty as ever.");
  });

  test("a gift for a task of another quest is told with that task, on both pages", () => {
    const first = goose({ variables, phases }, { dialogues: talks });
    const members: Partial<Snapshot> = {
      ...first,
      items: [COIN, FEATHER, item("ribbon", { name: "Ribbon" })],
      quests: [...(first.quests ?? []), GRAIN],
      dialogues: [
        ...talks,
        {
          ...conversation("with bram", [
            {
              text: "Any work?",
              when: isStarted("succeeded"),
              does: [setState("started", "grain")],
            },
            {
              text: "Done.",
              when: isStarted("started", "grain"),
              does: [setState("succeeded", "grain")],
            },
          ]),
          quest: { kind: "quest", id: "grain" },
        },
        {
          ...talk(
            "thanks",
            [
              { entry: true, condition: isStarted("started", "grain") },
              { entry: false, branches: [{ port: "True", condition: isSpotless }] },
              {
                entry: false,
                actions: [action("giveItem", { who: PLAYER, subjects: [itemRef("ribbon")] })],
              },
            ],
            [edge(1, 2), edge(2, 3, "True")],
          ),
          quest: { kind: "quest", id: "grain" },
        },
      ],
      people: [ADA, talking("bram", "Bram the Miller", "with bram", "thanks")],
    };
    const hints = (address: string) =>
      page(members, address).steps.map(({ title, hints: all }) => [
        title,
        all.map(({ text }) => text),
      ]);
    expect(hints("grain-for-bram").flatMap(([, texts]) => texts)).toEqual([
      expect.stringMatching(
        /^Bram the Miller gives you Ribbon if .*"Offer to wash the goose" .*"The Lost Goose"/,
      ),
    ]);
    expect(hints("the-lost-goose")).toContainEqual([
      "Offer to wash the goose",
      [expect.stringMatching(/^Bram the Miller gives you Ribbon .*during .*"Grain for Bram"/)],
    ]);
  });
});

describe("what closes a quest", () => {
  test("the death of someone counts for the stages in which the game asks for them", () => {
    const { closes } = page(
      goose({ requiredPeople: [requiring("ada", ["BeforeQuest", "DuringQuest"])] }),
    );
    expect(closes).toMatchObject([
      {
        text: expect.stringMatching(/Old Ada dies.* fails .*can't start/),
        pages: [{ address: "old-ada" }],
      },
    ]);
  });

  test("a death that does a step is told there, and that it rules out the start", () => {
    const { closes, steps } = page(
      goose({
        requiredPeople: [requiring("bram", ["BeforeQuest"])],
        graph: rulesWith(
          [
            {
              gameClass: "OnCharacterDeath",
              role: "trigger",
              entry: true,
              trigger: check({ kind: "dead", who: IS_BRAM }),
            },
            { entry: false, actions: [doTask(5, 0)] },
          ],
          [edge(7, 8)],
        ),
      }),
    );
    expect(wordsOf(closes)).toEqual([
      expect.stringMatching(/can't start .*Bram the Miller is dead/),
    ]);
    expect(steps.map(({ hints }) => wordsOf(hints))).toEqual([
      [expect.stringMatching(/Bram the Miller is dead.* skip this step/)],
      [],
    ]);
  });

  test("everyone whose death counts for the same stages stands in one sentence", () => {
    const { closes } = page(
      goose({
        requiredPeople: [requiring("ada", ["DuringQuest"]), requiring("bram", ["DuringQuest"])],
      }),
    );
    expect(closes).toMatchObject([
      {
        text: expect.stringMatching(/fails if Old Ada or Bram the Miller dies while /),
        pages: [{ address: "old-ada" }, { address: "bram-the-miller" }],
      },
    ]);
  });

  test("a reply that turns it down for good is named, and one that only puts it off isn't", () => {
    const members = goose();
    const { closes } = page({
      ...members,
      dialogues: [
        conversation("with ada", [
          BEGIN,
          { text: "Geese are food.", when: isStarted("unstarted"), does: [setState("failed")] },
          { text: "Not now.", when: isStarted("unstarted"), does: [] },
          TELL,
        ]),
      ],
    });
    expect(wordsOf(closes)).toEqual([expect.stringMatching(/can't start .*"Geese are food\."/)]);
  });
});

describe("a choice", () => {
  /** Whoever tells on Bram gets more, and whoever lies fails. */
  const choosing = () => {
    const members = goose({ rewardSets: [coins(0, 40), coins(1, 60, false)] });
    return {
      ...members,
      dialogues: [
        conversation("with ada", [
          BEGIN,
          TELL,
          { text: "Bram has eaten her.", when: inPhase(2), does: [PAY_MORE, doTask(2, 0)] },
          { text: "She flew away.", when: inPhase(2), does: [setState("failed")] },
        ]),
      ],
    };
  };

  test("each reply holds its own result, and the page names what every good end brings", () => {
    const { steps, rewards, ending } = page(choosing());
    const options = steps[1]?.choice?.options ?? [];
    expect(
      options.map(({ ways, fails, rewards: gains }) => [
        ways.map(({ label }) => label),
        fails,
        gains.map(({ text }) => text),
      ]),
    ).toEqual([
      [["I found this feather."], false, ["40 Pennies"]],
      [["Bram has eaten her."], false, ["100 Pennies"]],
      [["She flew away."], true, []],
    ]);
    expect(rewards.map(({ text }) => text)).toEqual(["40 or 100 Pennies"]);
    expect(ending).toEqual(["Ada knows where her goose is."]);
  });

  test("replies with exactly one result are one option, each with what it needs", () => {
    const { quests = [], ...members } = choosing();
    const isLate = check({ kind: "time", during: { from: 20, to: 24 } });
    const { steps } = page({
      ...members,
      quests,
      dialogues: [
        conversation("with ada", [
          BEGIN,
          TELL,
          { text: "Look at this feather.", when: inPhase(2), check: isLate, does: [doTask(2, 0)] },
          { text: "She flew away.", when: inPhase(2), does: [setState("failed")] },
          { text: "She never was here.", when: inPhase(2), does: [setState("failed")] },
        ]),
      ],
    });
    const options = steps[1]?.choice?.options ?? [];
    expect(
      options.map(({ ways }) => ways.map(({ label, conditions }) => [label, conditions.length])),
    ).toEqual([
      [
        ["I found this feather.", 0],
        ["Look at this feather.", 1],
      ],
      [
        ["She flew away.", 0],
        ["She never was here.", 0],
      ],
    ]);
  });

  test("a step that asks for a skill names another way, each with what this person asks for", () => {
    const speech = stat("speech", "Speech");
    const persuades = check({
      kind: "stat",
      comparison: "GreaterOrEqualTo",
      subjects: [{ kind: "stat", id: "stat speech" }],
      value: "High",
    });
    const isLate = check({
      kind: "stat",
      subjects: [{ kind: "stat", id: "stat speech" }],
      amount: 60,
    });
    const { steps } = page(
      goose(
        {},
        {
          stats: [speech],
          // The same check is harder with someone of a higher level.
          people: [{ ...ADA, facts: { ...ADA.facts, level: { fromArea: false, offset: 0, fixed: 6 } } }, BRAM], // prettier-ignore
          dialogues: [
            conversation("with ada", [
              BEGIN,
              { text: "Trust me.", when: inPhase(2), check: persuades, does: [doTask(2, 0)] },
              {
                text: "Trust me a lot.",
                when: inPhase(2),
                check: { ...isLate, comparison: "GreaterOrEqualTo" },
                does: [doTask(2, 0)],
              },
            ]),
          ],
        },
      ),
    );
    const last = steps.at(-1);
    expect(last?.conditions).toEqual([]);
    expect(
      last?.choice?.options.map(({ ways }) =>
        ways.map(({ label, conditions }) => ({ label, conditions })),
      ),
    ).toMatchObject([
      [
        { label: "Trust me.", conditions: [{ ask: { words: "Speech 30" } }] },
        { label: "Trust me a lot.", conditions: [{ ask: { words: "Speech 60" } }] },
      ],
    ]);
  });

  test("a rule that waits for the lock of a deleted thing is no choice", () => {
    const graph = rulesWith(
      [
        {
          gameClass: "OnUnlockNode",
          role: "trigger",
          entry: true,
          trigger: check({
            kind: "lock",
            value: "Unlocked",
            questPart: { ...part(LOST), questObject: 2 },
          }),
        },
        { entry: false, actions: [setState("failed")] },
      ],
      [edge(7, 8)],
    );
    const optionsWith = (place: Pick<QuestPlace, "objectId" | "position">) => {
      const [own] = goose().quests?.[0]?.objects ?? [];
      const cage = questObject({
        number: 2,
        places: [{ objectName: "Cage", who: null, ...place }],
      });
      const { steps } = page(goose({ graph, objects: [own!, cage] }));
      return steps.flatMap(({ choice }) => choice?.options ?? []).filter(({ fails }) => fails);
    };
    expect(optionsWith({ objectId: "cage", position: at(20, 5) })).toHaveLength(1);
    expect(optionsWith({ objectId: null, position: null })).toEqual([]);
  });

  test("an attack counts as one choice, also when the rules wait for several hits", () => {
    const graph = rulesWith(
      [
        {
          gameClass: "OnDamagedNode",
          role: "trigger",
          entry: true,
          trigger: check({ kind: "damaged", who: IS_BRAM }),
        },
        {
          entry: false,
          actions: [action("setGraphVariable", { name: "hits", value: "1.0", operation: "Add" })],
        },
        {
          entry: false,
          branches: [
            {
              port: "enough",
              condition: check({
                kind: "graphVariable",
                comparison: "EqualTo",
                name: "hits",
                value: "3.0",
              }),
            },
          ],
        },
        { entry: false, actions: [setState("failed")] },
      ],
      [edge(7, 8), edge(8, 9), edge(9, 10, "enough")],
    );
    const { steps } = page(goose({ graph }));
    const options = steps.flatMap(({ choice }) => choice?.options ?? []);
    expect(options.map(({ ways, fails }) => [ways.map(({ label }) => label), fails])).toEqual([
      [["I found this feather."], false],
      [[expect.stringContaining("Bram the Miller")], true],
    ]);
    expect(options.map(({ ways }) => ways[0]?.place)).toEqual([null, null]);
    // Both ways lead to the page of whom they are about.
    expect(options.map(({ ways }) => ways[0]?.pages.map(({ name }) => name))).toEqual([
      ["Old Ada"],
      ["Bram the Miller"],
    ]);

    // Who stands elsewhere than the step says so.
    const away = page({
      ...goose({ graph }),
      people: [ADA, { ...BRAM, position: at(90, 5) }],
    });
    const [step] = away.steps.filter(({ choice }) => choice !== null);
    const [say, attack] = step?.choice?.options ?? [];
    expect(step?.place?.name).toBe("Westford");
    expect(say?.ways[0]?.place).toBeNull();
    expect(attack?.ways[0]?.place?.name).toBe("East of Westford");
  });

  test("tasks of which one is enough are one step, and an option says that it needs none of them", () => {
    const got = (id: string) => ({
      gameClass: "OnGetItemNode",
      entry: true,
      role: "trigger" as const,
      trigger: check({ kind: "item", who: PLAYER, subjects: [itemRef(id)] }),
    });
    const rules = talk(
      "rules",
      [
        { gameClass: "QuestStartFlowNode", role: "trigger", trigger: isStarted("started") },
        flow(5),
        flow(2),
        { entry: false, actions: [setState("succeeded")] },
        got("feather"),
        { entry: false, actions: [doTask(5, 1), doTask(5, 0)] },
        got("egg"),
        { entry: false, actions: [doTask(5, 2), doTask(5, 0)] },
        {
          gameClass: "OnDamagedNode",
          role: "trigger",
          entry: true,
          trigger: check({ kind: "damaged", who: IS_BRAM }),
        },
        { entry: false, actions: [setState("succeeded")] },
      ],
      [edge(1, 2), edge(2, 3, "output"), edge(3, 4, "output"), edge(5, 6), edge(7, 8), edge(9, 10)],
    );
    const gift = action("giveItem", { who: PLAYER, subjects: [itemRef("ribbon")] });
    const { steps, shortcuts } = page(
      goose(
        {
          graph: rules.graph,
          phases: [
            phase(2, [objective(0, "Tell Ada about it")]),
            phase(5, [
              objective(0, "Find a trace of the goose"),
              objective(1, "Look for a feather", { optional: true }),
              objective(2, "Look for an egg", { optional: true }),
            ]),
          ],
        },
        {
          items: [
            COIN,
            FEATHER,
            item("egg", { name: "Goose Egg" }),
            item("ribbon", { name: "Ribbon" }),
          ],
          placedItems: [
            placed("feather", { position: at(-30, 0) }),
            { ...placed("egg", { position: at(-40, 0) }), id: "egg" },
          ],
          dialogues: [
            conversation("with ada", [
              BEGIN,
              { text: "I found her trace.", when: inPhase(2), does: [gift, doTask(2, 0)] },
            ]),
          ],
        },
      ),
    );
    expect(
      steps.map(({ title, optional, note, anyOf }) => [
        title,
        optional,
        note,
        anyOf.map((one) => [one.title, one.items.map(({ item: { name } }) => name)]),
      ]),
    ).toEqual([
      [
        "Find a trace of the goose",
        false,
        null,
        [
          ["Look for a feather", ["Goose Feather"]],
          ["Look for an egg", ["Goose Egg"]],
        ],
      ],
      ["Tell Ada about it", false, null, []],
    ]);
    expect(shortcuts).toEqual([expect.stringMatching(/step 1 .*Bram the Miller/)]);
  });

  test("a deed that comes early skips a step only when it brings the quest as far", () => {
    /** The quest goes on in phase 3 after Ada's, and an attack on Bram can stand in for the talk with her. */
    const shortcutsWith = (...does: Action[]) => {
      const rules = talk(
        "rules",
        [
          { gameClass: "QuestStartFlowNode", role: "trigger", trigger: isStarted("started") },
          flow(5),
          flow(2),
          flow(3),
          { entry: false, actions: [setState("succeeded")] },
          {
            role: "trigger",
            entry: true,
            trigger: check({ kind: "item", who: PLAYER, subjects: [itemRef("feather")] }),
          },
          { entry: false, actions: [doTask(5, 0)] },
          { role: "trigger", entry: true, trigger: check({ kind: "damaged", who: IS_BRAM }) },
          { entry: false, actions: [PAY_MORE, ...does] },
        ],
        [
          ...[edge(1, 2), edge(2, 3, "output"), edge(3, 4, "output"), edge(4, 5, "output")],
          ...[edge(6, 7), edge(8, 9)],
        ],
      );
      const phases = [
        phase(2, [objective(0, "Tell Ada about it")]),
        phase(3, [objective(0, "Bring the goose home")]),
        phase(5, [objective(0, "Find a trace of the goose")]),
      ];
      const home = { text: "Here she is.", when: inPhase(3), does: [doTask(3, 0)] };
      const { steps, shortcuts } = page(
        goose(
          { graph: rules.graph, phases, rewardSets: [coins(0, 40), coins(1, 60, false)] },
          { dialogues: [conversation("with ada", [BEGIN, TELL, home])] },
        ),
      );
      // Without the choice at the second step, no page would name a shortcut.
      expect(steps.map(({ choice }) => choice?.options.length ?? 0)).toEqual([0, 2, 0]);
      return shortcuts;
    };
    // The attack does both tasks, so it leads into phase 3 at any time.
    expect(shortcutsWith(doTask(5, 0), doTask(2, 0))).toEqual([
      expect.stringMatching(/\bstep 1 .*Bram the Miller/),
    ]);
    // It only does Ada's task, so the quest still waits for the trace.
    expect(shortcutsWith(doTask(2, 0))).toEqual([]);
  });

  test("a payment that someone gives only after the end stands apart, with the ends that allow it", () => {
    const members = choosing();
    const isOver = check({ kind: "questState", value: "succeeded", questPart: part(LOST) });
    const [ada] = members.dialogues;
    const paying = conversation("with bram", [
      {
        text: "The goose is back. Pay me.",
        when: isOver,
        does: [action("giveItem", { who: PLAYER, subjects: [itemRef("feather")] })],
      },
      {
        text: "Do you have a feather?",
        when: null,
        does: [action("giveItem", { who: PLAYER, subjects: [itemRef("coin")], amount: 5 })],
      },
    ]);
    const leave = action("despawn", { who: requiring("bram", []).who, value: "Despawn" });
    const paidBy = (isGone: boolean) =>
      page({
        ...members,
        quests: (members.quests ?? []).map((one) => ({
          ...one,
          graph:
            one.graph === null || !isGone
              ? one.graph
              : {
                  ...one.graph,
                  nodes: one.graph.nodes.map((node) =>
                    node.actions.some(({ value }) => value === "succeeded")
                      ? { ...node, actions: [...node.actions, leave] }
                      : node,
                  ),
                },
          objects: [
            ...one.objects,
            questObject({
              number: 2,
              people: [{ kind: "person", id: "bram" }],
              dialogues: [{ kind: "dialogue", id: "with bram" }],
            }),
          ],
        })),
        dialogues: ada === undefined ? [] : [ada, paying],
      });
    const { afterwards, rewards } = paidBy(false);
    // Who leaves with the end pays nobody.
    expect(paidBy(true).afterwards).toEqual([]);
    expect(
      afterwards.map(({ people, ways, after, rewards: gains }) => [
        people.map(({ name }) => name),
        ways.map(({ label }) => label),
        after,
        gains.map(({ text }) => text),
      ]),
    ).toEqual([[["Bram the Miller"], ["The goose is back. Pay me."], [], ["Goose Feather"]]]);
    // The feather comes only from Bram.
    expect(rewards.map(({ text }) => text)).toEqual(["40 or 100 Pennies"]);
  });

  test("an end that asks for something else first is an option that says so", () => {
    const members = choosing();
    const [lost] = members.quests ?? [];
    const other = talk(
      "with bram",
      [
        {
          role: "choice",
          replies: [
            reply("said", {
              text: "I hunted the fox.",
              condition: check({ kind: "all", checks: [inPhase(2), holds("hunted")] }),
            }),
          ],
        },
        {
          entry: false,
          actions: [
            action("addJournalEntry", { questPart: { ...part(LOST), questObject: 3 } }),
            setState("succeeded"),
          ],
        },
      ],
      [edge(1, 2, "said")],
      { quest: { kind: "quest", id: LOST } },
    );
    const objects = [
      ...(lost?.objects ?? []),
      questObject({ number: 3, journalEntry: "The fox will take no more geese." }),
    ];
    const hunting = conversation("on the hunt", [
      { text: "Where is the fox?", when: inPhase(5), does: [turnOn("hunted")] },
    ]);
    const withFox = page({
      ...members,
      quests: lost === undefined ? [] : [{ ...lost, objects }],
      dialogues: [...members.dialogues, other, hunting],
      people: [
        talking("ada", "Old Ada", "on the hunt"),
        { ...talking("bram", "Bram the Miller", "with bram"), position: at(20, 5) },
      ],
    });
    const optionsOf = ({ steps }: QuestDocument) =>
      steps.flatMap(({ choice }) => choice?.options ?? []);
    const [end, ...others] = optionsOf(withFox).filter(({ note }) => note !== null);
    expect(others).toEqual([]);
    expect(end?.ways.map(({ label }) => label)).toEqual(["I hunted the fox."]);
    expect(end?.note).toMatch(/"Where is the fox\?" .*Old Ada/);
    expect(end?.journal).toEqual(["The fox will take no more geese."]);
    expect(optionsOf(page(members)).filter(({ note }) => note !== null)).toEqual([]);
  });

  test("replies with one result are no choice", () => {
    const members = goose();
    const { steps } = page({
      ...members,
      dialogues: [
        conversation("with ada", [
          BEGIN,
          TELL,
          { text: "Look at this feather.", when: inPhase(2), does: [doTask(2, 0)] },
        ]),
      ],
    });
    expect(steps.map(({ choice }) => choice)).toEqual([null, null]);
  });
});

describe("what is different afterwards", () => {
  const BRAMS = { kind: "dialogue" as const, id: "with bram" };
  /** Whoever tells on Bram also gets another reward, so that the two replies are a choice. */
  const withBram = (
    talkWith: Dialogue,
    extra: Partial<Snapshot> = {},
    shop: string | null = null,
  ) => {
    const members = goose({
      variables: switches("told"),
      rewardSets: [coins(0, 40), coins(1, 60, false)],
    });
    return page({
      ...members,
      ...extra,
      dialogues: [
        conversation("with ada", [
          BEGIN,
          { text: "She flew away.", when: inPhase(2), does: [doTask(2, 0)] },
          {
            text: "Bram has her.",
            when: inPhase(2),
            does: [turnOn("told"), PAY_MORE, doTask(2, 0)],
          },
        ]),
        talkWith,
      ],
      people: [
        ADA,
        {
          ...person("bram", "Bram the Miller", {
            dialogues: [BRAMS],
            ...(shop === null ? {} : { shop: { kind: "shop", id: shop } }),
          }),
          position: at(20, 5),
        },
      ],
    });
  };
  /** What changes after every good end, and after each reply. */
  const changesOf = ({ steps, changes }: QuestDocument) => ({
    all: changes.map(({ about }) => about),
    own: steps
      .flatMap(({ choice }) => choice?.options ?? [])
      .map(({ ways, changes: own }) => [ways[0]?.label, ...own.map(({ about }) => about)]),
  });

  test("someone who breaks with the player stands with the reply that brings it", () => {
    const refusing = talk("with bram", [
      { gameClass: "RefuseToSpeakFlowNode", condition: holds("told"), lines: ["Go away."] },
    ]);
    expect(changesOf(withBram(refusing))).toEqual({
      all: [],
      own: [["She flew away."], ["Bram has her.", { kind: "silence", who: "Bram the Miller" }]],
    });
  });

  test("someone who heals for money and then for nothing is told once, also when nobody chooses it", () => {
    const heals = action("changeHealth", { who: PLAYER, value: "Percentage", amount: 1 });
    const healing = talk(
      "with bram",
      [
        { role: "choice", replies: [reply("ask", { text: "Can you heal me?" })] },
        {
          entry: false,
          branches: [
            { port: "free", condition: isStarted("succeeded") },
            { port: "paid", condition: null },
          ],
        },
        { entry: false, actions: [heals] },
        {
          entry: false,
          role: "choice",
          replies: [
            reply("pay", {
              text: "Here you are.",
              condition: check({ kind: "money", who: PLAYER, amount: 10 }),
            }),
          ],
        },
        { entry: false, actions: [heals] },
      ],
      [edge(1, 2, "ask"), edge(2, 3, "free"), edge(2, 4, "paid"), edge(4, 5, "pay")],
    );
    const found = withBram(healing);
    expect(wordsOf(found.changes)).toEqual([
      expect.stringMatching(/^Bram the Miller heals you for free/),
    ]);
    expect(changesOf(found).own).toEqual([["She flew away."], ["Bram has her."]]);
  });

  test("prices rise or fall only in a shop that takes the discount", () => {
    const discount = (id: string, valueMultiplier: number) => ({
      id,
      name: null,
      tradeMenuName: null,
      valueMultiplier,
      appliesToBuying: true,
      appliesToSelling: false,
    });
    const switching = talk("with bram", [
      {
        condition: isStarted("succeeded"),
        actions: ["dearer", "nowhere", "same"].map((id) =>
          action("switchDiscount", { value: "True", subjects: [{ kind: "tradeDiscount", id }] }),
        ),
      },
    ]);
    const shop = {
      id: "mill",
      assetName: "mill",
      level: 1,
      gold: 100,
      buysIllegalItems: false,
      trades: [],
      stock: [],
      discounts: ["dearer", "same"].map((id) => ({ kind: "tradeDiscount" as const, id })),
    };
    const { afterwards, changes } = withBram(
      switching,
      {
        shops: [shop],
        tradeDiscounts: [discount("dearer", 1.2), discount("nowhere", 0.5), discount("same", 1)],
      },
      "mill",
    );
    expect(afterwards).toEqual([]);
    expect(wordsOf(changes)).toEqual([
      expect.stringMatching(/^Bram the Miller's prices rise by 20% .*talked to them/),
    ]);
  });
});

describe("a start", () => {
  const starting = (...rows: Parameters<typeof conversation>[1]) => {
    const members = goose({ rewardSets: [coins(0, 40), coins(1, 60, false)] });
    return page({
      ...members,
      traits: [trait("greedy", "Greedy")],
      dialogues: [conversation("with ada", [...rows, TELL])],
    });
  };
  const unstarted = isStarted("unstarted");

  test("at which a player can ask for more says what to say", () => {
    const isGreedy = check({ kind: "trait", subjects: [{ kind: "trait", id: "greedy" }] });
    const { bargains } = starting(BEGIN, {
      text: "That costs more.",
      when: unstarted,
      check: isGreedy,
      does: [PAY_MORE, setState("started")],
    });
    expect(bargains).toEqual([
      expect.stringMatching(/100 Pennies instead of 40 .*"That costs more" before .*Greedy trait/),
    ]);
  });

  test("that a people doesn't get says so", () => {
    const isDwarf = check({ kind: "race", who: PLAYER, names: ["Dwarf"] });
    const { needs } = starting({
      ...BEGIN,
      when: check({ kind: "all", checks: [unstarted, { ...isDwarf, negated: true }] }),
    });
    expect(wordsOf(needs)).toEqual([expect.stringMatching(/can't start .*Dwarf/)]);
  });

  test("that isn't needed for the end stands as a way of its own", () => {
    const { early } = starting(BEGIN, {
      text: "She sits behind you.",
      when: unstarted,
      does: [setState("succeeded")],
    });
    expect(
      early.map(({ ways, rewards }) => [ways[0]?.label, ...rewards.map(({ text }) => text)]),
    ).toEqual([["She sits behind you.", "40 Pennies"]]);
  });
});

describe("another quest", () => {
  test("that has to come to a certain step first is named with that step", () => {
    const first = goose({
      variables: switches("told"),
    });
    const rules = first.quests?.[0]?.graph;
    if (rules == null) throw new Error("The quest has no rules.");
    const nodes = rules.nodes.map((node) =>
      node.actions.some(({ kind }) => kind === "setObjective")
        ? { ...node, actions: [turnOn("told"), ...node.actions] }
        : node,
    );
    const { needs } = page(
      {
        ...first,
        quests: [
          ...(first.quests ?? []).map((one) => ({ ...one, graph: { ...rules, nodes } })),
          GRAIN,
        ],
        dialogues: [
          ...(first.dialogues ?? []),
          {
            ...conversation("with bram", [
              { text: "Any work?", when: holds("told"), does: [setState("started", "grain")] },
              {
                text: "Done.",
                when: isStarted("started", "grain"),
                does: [setState("succeeded", "grain")],
              },
            ]),
            quest: { kind: "quest", id: "grain" },
          },
        ],
        people: [ADA, talking("bram", "Bram the Miller", "with bram")],
      },
      "grain-for-bram",
    );
    expect(needs).toMatchObject([
      {
        text: expect.stringMatching(/"Find a trace of the goose" .*"The Lost Goose"/),
        about: { kind: "first", does: "reach" },
      },
    ]);
  });

  test("a branch for each standing asks for the lowest one that passes", () => {
    const at = (comparison: string, value: string) =>
      check({ kind: "relationship", comparison, value });
    const start = (text: string, asked: Check) => ({
      text,
      when: isStarted("unstarted"),
      check: asked,
      does: [setState("started")],
    });
    const needsOf = (...rows: Parameters<typeof conversation>[1]) =>
      page(goose({}, { dialogues: [conversation("with ada", [...rows, TELL])] })).needs.map(
        ({ text }) => text,
      );
    const good = [
      start("We are friends.", at("EqualTo", "Accepted")),
      start("We are good friends.", at("GreaterThan", "Accepted")),
    ];
    expect(needsOf(...good)).toEqual([expect.stringContaining("Accepted or better")]);
    expect(needsOf(...good, start("Hello.", at("EqualTo", "Neutral")))).toEqual([]);
  });

  test("that can't be finished beside another one closes what follows that one, and both say so", () => {
    const rules = goose().quests?.[0]?.graph;
    if (rules == null) throw new Error("The quest has no rules.");
    const nodes = rules.nodes.map((node) =>
      node.actions.some(({ kind, value }) => kind === "setQuestState" && value === "succeeded")
        ? { ...node, actions: [...node.actions, setState("failed", "grain")] }
        : node,
    );
    const small = (id: string, name: string, does: Action[], when: Check | null) => ({
      row: quest(id, {
        name,
        phases: [],
        graph: talk(`${id} rules`, [
          { role: "trigger", trigger: isStarted("succeeded", id), actions: does },
        ]).graph,
      }),
      talk: {
        ...conversation(`about ${id}`, [
          { text: `Tell me of ${id}.`, when, does: [setState("started", id)] },
          {
            text: `So much for ${id}.`,
            when: isStarted("started", id),
            does: [setState("succeeded", id)],
          },
        ]),
        quest: { kind: "quest" as const, id },
      },
    });
    const grain = small("grain", "Grain for Bram", [setState("failed")], null);
    const feast = small("feast", "A Feast of Goose", [], isStarted("succeeded"));
    const members = goose({ graph: { ...rules, nodes } });
    const all: Partial<Snapshot> = {
      ...members,
      quests: [...(members.quests ?? []), grain.row, feast.row],
      dialogues: [...(members.dialogues ?? []), grain.talk, feast.talk],
      people: [
        ADA,
        person("bram", "Bram the Miller", {
          dialogues: ["about grain", "about feast"].map((id) => ({ kind: "dialogue", id })),
        }),
      ],
    };
    expect(wordsOf(page(all).closes)).toContainEqual(
      expect.stringMatching(/either this quest or "Grain for Bram"/),
    );
    const rival = page(all, "grain-for-bram");
    expect(rival.blocks).toMatchObject([{ quest: { address: "a-feast-of-goose" } }]);
    // A player has to know it before the step that does it.
    expect(rival.steps.map(({ hints }) => wordsOf(hints)).at(-1)).toEqual([
      expect.stringMatching(/can't start "A Feast of Goose"/),
    ]);
    expect(wordsOf(page(all, "a-feast-of-goose").closes)).toEqual([
      expect.stringMatching(/can't start .*you complete .*"Grain for Bram"/),
    ]);
  });

  test("that has to end first is named with its page", () => {
    const first = goose();

    const members: Partial<Snapshot> = {
      ...first,
      quests: [...(first.quests ?? []), GRAIN],
      dialogues: [
        ...(first.dialogues ?? []),
        {
          ...talk("with bram", [
            {
              role: "choice",
              replies: [
                reply("said", {
                  text: "I brought feathers.",
                  condition: isStarted("succeeded"),
                  actions: [setState("started", "grain")],
                }),
                reply("done", {
                  text: "All of it is ground.",
                  condition: isStarted("started", "grain"),
                  actions: [setState("succeeded", "grain")],
                }),
              ],
            },
          ]),
          quest: { kind: "quest", id: "grain" },
        },
      ],
      people: [ADA, talking("bram", "Bram the Miller", "with bram")],
    };
    const { needs } = page(members, "grain-for-bram");
    expect(needs).toMatchObject([
      { quest: { address: "the-lost-goose" }, about: { kind: "first", does: "complete" } },
    ]);
    expect(page(members).leadsTo).toMatchObject([{ quest: { address: "grain-for-bram" } }]);
  });
});

describe("the whole site", () => {
  const site = () =>
    publishSite(
      indexSnapshot(snapshotOf({ ...WORLD, ...goose() })),
      NO_PLAYS,
      new Wording(new Map()),
    );

  test("a quest page holds nothing that must not be there", () => {
    expect(refusals(site())).toEqual([]);
  });

  test("a quest whose ways nobody knows for sure stops the publication by its name", () => {
    const published = site();
    const cut = new Map([["The Lost Goose", ["more than 9 states"]]]);
    const problems = refusals({ ...published, quests: { ...published.quests, cut } });
    expect(problems.join()).toContain("The Lost Goose");
  });
});

describe("what isn't certain", () => {
  test("a rule that nobody has read stops the quest by the name of the rule", () => {
    const members = goose();
    const [first] = members.dialogues ?? [];
    if (first === undefined) throw new Error("Nobody talks to Ada.");
    const strange = conversation("with ada", [
      {
        text: "Hm.",
        when: check({ kind: "other", name: "IsFullMoon" }),
        does: [setState("started")],
      },
    ]);
    const { documents: found, cut } = documents({ ...members, dialogues: [strange] });
    expect(found).toEqual([]);
    expect([...cut]).toEqual([["The Lost Goose", ["other IsFullMoon"]]]);
  });

  test("a quest whose search gives up is named and gets no page", () => {
    for (const limits of [
      { ...LIMITS, quest: 2 },
      { ...LIMITS, talk: 0 },
      { ...LIMITS, kept: 1 },
    ]) {
      const { documents: found, cut } = documents(goose(), {}, { limits });
      expect(found).toEqual([]);
      expect([...cut.keys()]).toEqual(["The Lost Goose"]);
    }
  });
});

test("a death that opens another reply for the same reward is told at the step", () => {
  const { steps } = page(
    goose(
      {},
      {
        dialogues: [
          conversation("with ada", [
            BEGIN,
            TELL,
            {
              text: "Bram is dead.",
              when: check({
                kind: "all",
                checks: [inPhase(2), check({ kind: "dead", who: IS_BRAM })],
              }),
              does: [doTask(2, 0)],
            },
          ]),
        ],
      },
    ),
  );
  const [step] = steps.slice(-1);
  expect(step?.choice).toBeNull();
  expect(wordsOf(step?.hints ?? [])).toEqual([expect.stringMatching(/killed Bram the Miller/)]);
});

describe("a rule that waits for something", () => {
  /** The quest ends well once something happens that no player starts in a talk. */
  const waiting = (trigger: Partial<Check>, does: Action[], port: string | null = null) => {
    const graph = rulesWith(
      [
        { role: "trigger", entry: true, trigger: check(trigger) },
        { entry: false, actions: does },
      ],
      [edge(7, 8, port)],
    );
    const { documents: found, cut } = documents(goose({ graph }));
    return { pages: found.length, problem: cut.get("The Lost Goose")?.join() };
  };
  const end = [setState("succeeded")];
  const note = [action("addJournalEntry", { questPart: part(LOST) })];
  test.each([
    ["an unknown wait for the end", { kind: "pickpocketed" }, end, "pickpocketed", null],
    [
      "a task after an unknown message",
      { kind: "message", name: "Sang" },
      [doTask(2, 0)],
      "Sang",
      null,
    ],
    ["someone who appears", { kind: "spawned", who: IS_BRAM }, end, "spawned", "On Spawn"],
  ] as [string, Partial<Check>, Action[], string, string | null][])(
    "%s stops the publication by the name of the quest",
    (_, trigger, does, named, port) => {
      const { pages, problem } = waiting(trigger, does, port);
      expect(pages).toBe(0);
      expect(problem).toContain(named);
    },
  );

  test("a page comes when nothing hangs on the wait, and when a player can bring it about", () => {
    expect(waiting({ kind: "pickpocketed" }, note).pages).toBe(1);
    expect(waiting({ kind: "spawned", who: IS_BRAM }, end, "On Death").pages).toBe(1);
  });
});

describe("a rule of the game", () => {
  const variable = (operation: Action["operation"], amount: number) =>
    action("setQuestVariable", { name: "geese", operation, amount, questPart: part(LOST) });
  const geese = (amount: number) =>
    check({
      kind: "questVariable",
      comparison: "EqualTo",
      name: "geese",
      amount,
      questPart: part(LOST),
    });
  const feather = { who: PLAYER, subjects: [itemRef("feather")] };
  const members = goose({
    requiredPeople: [requiring("bram", ["DuringQuest"])],
    variables: [{ name: "geese", valueType: "System.Int32", startValue: "0" }],
    // Every death in a group sets its rule off.
    graph: rulesWith(
      [
        { role: "trigger", entry: true, trigger: check({ kind: "spawned", who: IS_BRAM }) },
        { entry: false, actions: [variable("Add", 1)] },
      ],
      [edge(7, 8, "On Death")],
    ),
  });
  const loaded = indexSnapshot(snapshotOf({ ...WORLD, ...members }));
  const own = loaded.rows.quest.get(LOST);
  if (own?.graph == null) throw new Error("The quest has no rules.");
  const scope = { key: "test", quest: own, graph: own.graph };
  const after = (...deeds: (Action | "Bram dies")[]) => {
    const run = new QuestRun(new QuestRules(loaded, new Set([LOST]), () => true, true));
    for (const deed of deeds)
      if (deed === "Bram dies") run.happens({ kind: "death", people: ["bram"] });
      else run.acts([deed], scope);
    return run;
  };

  const begin = setState("started");

  test("a gift is there until someone takes it back", () => {
    const [gives, takes] = [action("giveItem", feather), action("takeItem", feather)];
    expect(after(gives).hasItem("feather")).toBe(true);
    expect(after(gives, takes).hasItem("feather")).toBe(false);
  });

  test("a death fails the quest only in the stage that needs someone", () => {
    expect(after("Bram dies").stateOf(LOST)).toBe("unstarted");
    expect(after(begin, "Bram dies").stateOf(LOST)).toBe("failed");
  });

  test("a death sets off the rule that counts it", () => {
    expect(after("Bram dies").holds(geese(1), scope)).toBe(true);
  });

  test("a task done before its phase counts at once", () => {
    expect(after(begin).phaseOf(LOST)).toBe(5);
    expect(after(doTask(5, 0), begin).phaseOf(LOST)).toBe(2);
  });

  test("a number passes for more than another only above it", () => {
    const more = (amount: number) => check({ ...geese(amount), comparison: "GreaterThan" });
    const run = after(variable("Add", 2));
    expect([1, 2, 3].map((amount) => run.holds(more(amount), scope))).toEqual([true, false, false]);
  });

  const paidWith = (gameClass: string) =>
    page(
      goose({
        rewardSets: [
          {
            ...coins(0, 40),
            rewards: [
              { gameClass, amount: 30, amountName: "Medium", faction: null, questObject: 1, items: [] }, // prettier-ignore
            ],
          },
        ],
      }),
    ).rewards.map(({ text }) => text);

  test("a reward can be the opinion of someone in the quest", () => {
    expect(paidWith("Ardenfall.Questing.CharacterRepQuestReward")).toEqual([
      expect.stringMatching(/^\+30 .*Old Ada$/),
    ]);
  });

  test("a reply can give experience of its own", () => {
    const { rewards } = page(
      goose(
        {},
        {
          dialogues: [
            conversation("with ada", [
              { text: "Yes.", when: isStarted("unstarted"), does: [setState("started")] },
              {
                text: "I found this feather.",
                when: inPhase(2),
                does: [doTask(2, 0), action("giveExperience", { who: PLAYER, amount: 35 })],
              },
            ]),
          ],
        },
      ),
    );
    expect(rewards.map(({ text }) => text)).toEqual(["40 Pennies", "35 XP"]);
  });

  test("a kind of reward that nobody has read stops the publication", () => {
    expect(() => paidWith("Ardenfall.Questing.TitleQuestReward")).toThrow("TitleQuestReward");
  });

  test("a page tells the money, the experience and the reputation of one reward", () => {
    const paid = (gameClass: string, amount: number) => ({
      gameClass,
      amount,
      amountName: null,
      faction: gameClass === "FactionRepQuestReward" ? { kind: "faction" as const, id: "Millers" } : null, // prettier-ignore
      questObject: null,
      items: [],
    });
    const set: RewardSet = {
      ...coins(0, 40),
      rewards: [
        ...coins(0, 40).rewards,
        paid("XPQuestReward", 150),
        paid("FactionRepQuestReward", -30),
      ],
    };
    const { rewards } = page(
      goose({ rewardSets: [set] }, { factions: [faction("Millers"), faction("Player")] }),
    );
    expect(rewards.map(({ text }) => text)).toEqual([
      "40 Pennies",
      "150 XP",
      expect.stringMatching(/^-30 .*Millers$/),
    ]);
  });
});

describe("states that a search takes for one", () => {
  const give = (id: string) => action("giveItem", { who: PLAYER, subjects: [itemRef(id)] });
  const owns = (id: string) => check({ kind: "item", who: PLAYER, subjects: [itemRef(id)] });
  const isCook = (negated: boolean) =>
    check({ kind: "trait", subjects: [{ kind: "trait", id: "cook" }], negated });
  const persuades = check({
    kind: "stat",
    comparison: "GreaterOrEqualTo",
    subjects: [{ kind: "stat", id: "stat speech" }],
    amount: 40,
  });
  const GIFTS = [item("ribbon", { name: "Ribbon" }), item("whistle", { name: "Whistle" })];

  interface Row {
    readonly text: string;
    readonly when: Check | null;
    readonly does: Action[];
    readonly asks?: Check | null;
    readonly isAside: boolean;
  }

  /** A conversation in which most replies lead back to the first question. */
  const hub = (id: string, rows: readonly Row[]): Dialogue =>
    talk(
      id,
      [
        {
          role: "choice",
          entry: true,
          replies: rows.map(({ text, when, does, asks = null }, index) =>
            reply(`${index}`, { text, condition: when, check: asks, actions: does }),
          ),
        },
      ],
      rows.flatMap(({ isAside }, index) => (isAside ? [edge(1, 1, `${index}`)] : [])),
      { quest: { kind: "quest", id: LOST } },
    );

  const world = (dialogues: Dialogue[], quests: Quest[], members: Partial<Quest>) => {
    const all = goose(
      {
        ...members,
        rewardSets: [coins(0, 40), coins(1, 60, false)],
        objects: [
          ...[
            ["ada", "with ada"],
            ["bram", "with bram"],
          ].map(([who = "", id = ""], index) =>
            questObject({
              number: index + 1,
              people: [{ kind: "person", id: who }],
              dialogues: [{ kind: "dialogue", id }],
            }),
          ),
          questObject({ number: 3, journalEntry: "The mill smells of goose." }),
        ],
      },
      {
        items: [COIN, FEATHER, ...GIFTS],
        traits: [trait("cook", "Cook")],
        stats: [stat("speech", "Speech")],
        dialogues,
      },
    );
    return { ...all, quests: [...(all.quests ?? []), ...quests] };
  };
  const begin = { ...BEGIN, isAside: false };
  const tell = { ...TELL, isAside: false };
  const both = (...checks: Check[]) => check({ kind: "all", checks });

  /** The pages of both searches. The second one takes no two states for one. */
  const pages = (dialogues: Dialogue[], quests: Quest[] = [], members: Partial<Quest> = {}) =>
    [false, true].map((keepsAll) => {
      // Far more than these quests need, and little enough for the memory.
      const limits = { talk: 3000, step: 3000, end: 3000, quest: 3000, kept: 10_000 };
      const { documents: found, cut } = documents(
        world(dialogues, quests, members),
        {},
        {
          keepsAll,
          limits,
        },
      );
      // Some of the random quests can only be lost, which both searches have to find.
      const isLost = (why: readonly string[]) => why.every((one) => one.startsWith("no known way"));
      expect([...cut].filter(([, why]) => !isLost(why))).toEqual([]);
      return found;
    });

  test("a gift that another conversation asks for later still leads to its own ending", () => {
    const [found, all] = pages([
      hub("with ada", [
        { text: "May I have the ribbon?", when: null, does: [give("ribbon")], isAside: true },
        begin,
        tell,
      ]),
      hub("with bram", [
        {
          text: "This ribbon was hers.",
          when: both(inPhase(2), owns("ribbon")),
          does: [PAY_MORE, doTask(2, 0)],
          isAside: false,
        },
      ]),
    ]);
    expect(found).toEqual(all);
    const labels = found?.flatMap(({ steps }) =>
      steps.flatMap(
        ({ choice }) => choice?.options.flatMap(({ ways }) => ways.map(({ label }) => label)) ?? [],
      ),
    );
    expect(labels).toContain("This ribbon was hers.");
  });

  test("what someone in the quest gives away need not be found elsewhere", () => {
    const [found, all] = pages([
      hub("with ada", [
        { text: "May I have the ribbon?", when: null, does: [give("ribbon")], isAside: true },
        begin,
        { ...tell, when: both(inPhase(2), owns("ribbon")) },
      ]),
      hub("with bram", []),
    ]);
    expect(found).toEqual(all);
    const needed = found?.flatMap(({ steps }) =>
      steps.flatMap(({ items }) => items.map(({ item: { name } }) => name)),
    );
    expect(needed).toEqual(["Goose Feather"]);
  });

  test("a flag that only another ending asks for still leads there", () => {
    const [found, all] = pages([
      hub("with ada", [
        { text: "Who is Bram?", when: null, does: [turnOn("knows")], isAside: true },
        begin,
        tell,
        {
          text: "It was Bram.",
          when: both(inPhase(2), holds("knows")),
          does: [setState("failed")],
          isAside: false,
        },
      ]),
      hub("with bram", []),
    ]);
    expect(found).toEqual(all);
    expect(JSON.stringify(found)).toContain("It was Bram.");
  });

  test("the pages are those of a search that tells every state apart", () => {
    // The same numbers in every run, so that a failure comes back. One row of them alone can miss a fault.
    const seeds = [11, 7919, 241_134, 280_729, 529_782];
    let seed = 0;
    const below = (count: number) => {
      seed = (seed * 48_271) % 2_147_483_647;
      return seed % count;
    };
    const pick = <T>(all: readonly T[]): T => {
      const one = all[below(all.length)];
      if (one === undefined) throw new Error("There is nothing to pick from.");
      return one;
    };
    const flags = ["one", "two", "three"];
    const gifts = GIFTS.map(({ id }) => id);
    /** Bram needs his grain, and with it done he knows more about the goose. */
    const grain = quest("grain", {
      name: "Grain for Bram",
      graph: talk("grain rules", [
        { role: "trigger", trigger: isStarted("succeeded", "grain"), actions: [turnOn("three")] },
      ]).graph,
    });
    const isBram = requiring("bram", ["DuringQuest"]);
    const wish = () =>
      pick([
        () => null,
        () => holds(pick(flags)),
        () => holds(pick(flags)),
        () => owns(pick(gifts)),
        () => ({ ...owns(pick(gifts)), negated: true }),
        () => inPhase(5),
        () => isCook(below(2) === 0),
        () => isStarted(pick(["unstarted", "started", "succeeded"]), "grain"),
        () => check({ kind: "dead", who: isBram.who, negated: below(2) === 0 }),
      ])();
    const gain = () =>
      pick([
        () => turnOn(pick(flags)),
        () => turnOn(pick(flags)),
        () => give(pick(gifts)),
        () => PAY_MORE,
        () => setState(pick(["started", "succeeded"]), "grain"),
        () => action("kill", { who: isBram.who }),
        () => action(pick(["startFight", "switchDiscount"]), { value: "True" }),
        () => action("addJournalEntry", { questPart: { ...part(LOST), questObject: 3 } }),
      ])();
    // What the pages have to show at least once, or the comparison would prove little.
    const shown = { choices: 0, traits: 0, skills: 0, deaths: 0, others: 0 };
    for (let round = 0; round < 300; round++) {
      if (round % 60 === 0) seed = seeds[round / 60] ?? 1;
      let count = 0;
      const row = (): Row => {
        const wanted = wish();
        const text = `Reply ${count++}.`;
        const asks = below(6) === 0 ? persuades : null;
        if (below(3) > 0)
          return { text, when: wanted, asks, does: [gain(), gain()], isAside: below(4) > 0 };
        const late = wanted === null ? inPhase(2) : both(inPhase(2), wanted);
        const last = pick([
          doTask(2, 0),
          doTask(2, 1),
          doTask(2, 2),
          setState("failed"),
          setState("succeeded"),
        ]);
        const does = below(2) === 0 ? [last] : [gain(), last];
        return { text, when: late, asks, does, isAside: false };
      };
      const rows = (most: number) => Array.from({ length: 1 + below(most) }, row);
      // Sometimes the usual end asks for something too.
      const wanted = below(2) === 0 ? wish() : null;
      const telling = wanted === null ? tell : { ...tell, when: both(inPhase(2), wanted) };
      const [found = [], all] = pages(
        [hub("with ada", [...rows(3), begin, telling]), hub("with bram", rows(3))],
        [grain],
        {
          requiredPeople: below(3) === 0 ? [isBram] : [],
          phases: [
            phase(2, [
              objective(0, "Tell Ada about it"),
              ...(below(2) === 0 ? [objective(1, "Ask around", { optional: true })] : []),
              ...(below(4) === 0 ? [objective(2, "Talk about the grain")] : []),
            ]),
            phase(5, [objective(0, "Find a trace of the goose.")]),
          ],
        },
      );
      expect({ round, found }).toEqual({ round, found: all ?? [] });
      const text = JSON.stringify(found);
      if (found.some(({ steps }) => steps.some(({ choice }) => choice !== null))) shown.choices++;
      if (text.includes("Cook")) shown.traits++;
      if (text.includes("Speech")) shown.skills++;
      if (found.some(({ closes }) => closes.some(({ pages: [who] }) => who?.name === "Bram the Miller"))) shown.deaths++; // prettier-ignore
      if (text.includes('"grain-for-bram"')) shown.others++;
    }
    for (const [kind, count] of Object.entries(shown))
      expect({ kind, isEnough: count >= 5, count }).toEqual({ kind, isEnough: true, count });
  }, 60_000);
});
