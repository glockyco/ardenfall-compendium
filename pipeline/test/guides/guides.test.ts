import { describe, expect, test } from "bun:test";
import type { Node } from "../../../contract/generated/snapshot.ts";
import { checkTexts } from "../../src/guides/check.ts";
import { character, check, faction, facts, item, quest, questObject } from "../snapshot/support.ts";
import {
  action,
  applied,
  at,
  COIN,
  effect,
  part,
  person,
  placed,
  PLAYER,
  potion,
  publishedSite,
  reply,
  spawner,
  talk,
  written,
} from "../publish/support.ts";

// Old Ada of Westford sends whoever talks her into it to look for her goose.

const GOOSE = "lost-goose";
const state = (value: string) => action("setQuestState", { value, questPart: part(GOOSE) });

const siteWith = (aim: number) =>
  publishedSite({
    items: [COIN, item("feather", { name: "Goose Feather" })],
    placedItems: [placed("feather", { position: at(-30, 5) })],
    people: [person("ada", "Old Ada")],
    quests: [
      quest(GOOSE, {
        name: "The Lost Goose",
        journalOnStart: "Ada's goose is gone.",
        objects: [
          questObject({
            number: 1,
            people: [{ kind: "person", id: "ada" }],
            dialogues: [{ kind: "dialogue", id: "aa11.7755" }],
          }),
        ],
        phases: [
          {
            number: 0,
            name: null,
            journalEntry: null,
            completedJournalEntry: null,
            objectives: [],
          },
        ],
        graph: talk("rules", [
          {
            gameClass: "QuestStartFlowNode",
            role: "trigger",
            trigger: check({ kind: "questState", value: "started", questPart: part(GOOSE) }),
          },
        ]).graph,
      }),
    ],
    dialogues: [
      talk(
        "aa11.7755",
        [
          {
            entry: true,
            role: "choice",
            replies: [
              reply("asked", {
                text: "I'll look for her.",
                condition: check({
                  kind: "questState",
                  value: "unstarted",
                  questPart: part(GOOSE),
                }),
              }),
              reply("said", {
                text: "[Lie] I’m a <b>hunter</b>.",
                check: check({
                  kind: "stat",
                  comparison: "GreaterOrEqualTo",
                  who: PLAYER,
                  subjects: [{ kind: "stat", id: "stat marksman" }],
                  amount: aim,
                }),
              }),
            ],
          },
          { entry: false, role: "action", actions: [state("started")] },
          { entry: true, role: "choice", replies: [reply("found", { text: "I found her." })] },
          { entry: false, role: "action", actions: [state("succeeded")] },
        ] satisfies Partial<Node>[],
        [
          { from: 1, to: 2, port: "asked" },
          { from: 1, to: 2, port: "said" },
          { from: 3, to: 4, port: "found" },
        ],
        { quest: { kind: "quest", id: GOOSE } },
      ),
    ],
  });
const site = siteWith(30);

/** A text whose only step rests on this. */
const guide = (source: string, name = "The Lost Goose") => ({
  "the-lost-goose.md": `# ${name}\n\n## Way\n\n1. **Talk to Ada.** Lie to her. ${source}\n`,
});
const problemsWith = (source: string, of = site) => checkTexts(guide(source), of).problems;

describe("what a written text rests on", () => {
  test("holds when it is a part of a line there", () => {
    for (const source of [
      "talk 7755 #1: [Lie] I'm a hunter.",
      "talk 7755 #1: Aim 30",
      "talk aa11.7755 #2: setQuestState The Lost Goose started",
      "near -30, 0, 5: Goose Feather",
      "quest: Ada's goose is gone.",
      "page: Old Ada",
    ])
      expect(problemsWith(`<!-- ${source} -->`)).toEqual([]);
  });

  test("stops the publication when an update changes it, with the line and the new value", () => {
    expect(problemsWith("<!-- talk 7755 #1: Aim 30 -->", siteWith(35))).toEqual([
      expect.stringMatching(/line 5\b.*Aim 35/),
    ]);
    expect(problemsWith("<!-- quest: Ada's gander is gone. -->")).toEqual([
      expect.stringMatching(/line 5\b.*goose is gone/),
    ]);
  });

  test("isn't found in a longer number", () => {
    expect(problemsWith("<!-- talk 7755 #1: Aim 3 -->")).toHaveLength(1);
  });

  test("has to exist", () => {
    for (const [where, missing] of [
      ["talk 7755 #9", "#9"],
      ["talk 88 #1", "88 #1"],
      ["near 500, 0, 500", "near 500, 0, 500"],
      ["person Old Bram", "Old Bram"],
    ])
      expect(problemsWith(`<!-- ${where}: Aim 30 -->`)).toEqual([
        expect.stringContaining(missing!),
      ]);
  });

  test("is listed for a person when the build can't look it up", () => {
    const { problems, byHand } = checkTexts(guide("<!-- I: she sounds gullible -->"), site);
    expect(problems).toEqual([]);
    expect(byHand).toEqual(["the-lost-goose.md, line 5: I: she sounds gullible"]);
  });
});

describe("what a quest gives and changes", () => {
  const text = "+5 reputation with Westford";
  const documents = site.quests.documents.map((one) => ({
    ...one,
    changes: [{ text, quest: null, pages: [], about: null }],
  }));
  const costly = { ...site, quests: { ...site.quests, documents } };

  test("stops the publication when the text leaves it out", () => {
    expect(problemsWith("<!-- page: Old Ada -->", costly)).toEqual([expect.stringContaining(text)]);
  });

  test("isn't told by the name of whoever it is about", () => {
    const whose = site.quests.documents.map((one) => ({
      ...one,
      changes: [{ text: "+50 reputation with Old Ada", quest: null, pages: [], about: null }],
    }));
    const kind = { ...site, quests: { ...site.quests, documents: whose } };
    expect(problemsWith("<!-- page: Old Ada -->", kind)).toHaveLength(1);
  });

  test("is told when a sentence rests on it", () => {
    expect(problemsWith(`<!-- page: ${text} -->`, costly)).toEqual([]);
  });
});

describe("the step that gets a quest item", () => {
  const documents = site.items.documents.map((one) => ({
    ...one,
    versions: one.versions.map((own) => ({ ...own, facts: { ...own.facts, questItem: true } })),
  }));
  const needed = { ...site, items: { ...site.items, documents } };
  const step = (setting: string) => checkTexts({ "the-lost-goose.md": `# The Lost Goose\n\n## Way\n\n1. **Go to the pond.** ${setting} Look down. <!-- page: Old Ada -->\n` }, needed); // prettier-ignore

  test("stands in the document, and its text names an item that exists", () => {
    const { guides, problems } = step("<!-- gets: goose-feather -->");
    expect(problems).toEqual([]);
    expect(guides.get("the-lost-goose")?.steps[0]?.gets).toEqual(["goose-feather"]);
    expect(step("<!-- gets: gander-feather -->").problems[0]).toMatch(/line 5\b.*gander-feather/);
  });

  test("stops the publication when no text says it", () => {
    expect(step("").problems).toEqual([expect.stringContaining("Goose Feather")]);
  });
});

describe("the form of a written text", () => {
  test("a sentence without a source stops the publication", () => {
    expect(problemsWith("")).toEqual([expect.stringMatching(/line 5\b.*Lie to her/)]);
    expect(problemsWith("<!-- page: Old Ada --> She is old.")).toHaveLength(1);
    expect(problemsWith("<!-- somewhere in the talk -->")).toHaveLength(1);
  });

  test("the name has to be that of the quest with this address", () => {
    const texts = guide("<!-- page: Old Ada -->", "The Last Goose");
    expect(checkTexts(texts, site).problems).toHaveLength(1);
  });

  test("an unknown heading stops the publication", () => {
    const texts = { "the-lost-goose.md": "# The Lost Goose\n\n## Trivia\n" };
    expect(checkTexts(texts, site).problems).toEqual([expect.stringMatching(/line 3\b.*Trivia/)]);
  });

  test("points keep their place below others, and a part its sentences around the list", () => {
    const source = "<!-- page: Old Ada -->";
    const text = [
      "# The Lost Goose",
      "",
      "## Endings",
      "",
      "- **The goose comes home**",
      `  - Needs: Aim 30 ${source}`,
      "",
      `Both pay the same. ${source}`,
      "",
      "## Way",
      "",
      `1. **Talk to Ada.** She is old. ${source} Lie to her. ${source}`,
      `   - **The goose comes home:** ${source}`,
      `     1. "I'm a hunter." ${source}`,
      `2. **Go home.** ${source}`,
    ].join("\n");
    const { guides, problems } = checkTexts({ "the-lost-goose.md": text }, site);
    expect(problems).toEqual([]);
    const { endings, shared, steps } = guides.get("the-lost-goose")!;
    expect(endings[0]?.facts[0]).toMatchObject({ label: "Needs", value: { text: "Aim 30" } });
    expect(shared.map((one) => one.text)).toEqual(["Both pay the same."]);
    expect(steps.map(({ title }) => title?.text)).toEqual(["Talk to Ada", "Go home"]);
    const [first] = steps;
    expect(first?.texts.map((one) => one.text)).toEqual(["She is old.", "Lie to her."]);
    expect(first?.parts[0]?.parts[0]?.texts[0]?.text).toBe('"I\'m a hunter."');
  });
});

/** The page of a creature that lives near Westford. */
const { cast } = publishedSite({
  characters: [character("wolf", { facts: facts({ name: "Grey Wolf" }) })],
  spawners: [
    spawner("den", {
      stages: [
        {
          weight: null,
          during: null,
          size: null,
          spawns: [{ character: { kind: "character", id: "wolf" }, rule: null }],
        },
      ],
    }),
  ],
});

describe("the roles in a written text", () => {
  const source = "<!-- page: Old Ada -->";
  const withRoles = (...roles: string[]) => {
    const text = guide(source)["the-lost-goose.md"];
    return checkTexts(
      { "the-lost-goose.md": `${text}\n## Roles\n\n${roles.join("\n")}\n` },
      { ...site, cast: { ...site.cast, creatures: cast.creatures } },
    );
  };

  test("belong to the pages that they name", () => {
    const { guides, problems } = withRoles(`- **people/old-ada:** She lost the goose. ${source}`);
    expect(problems).toEqual([]);
    expect(guides.get("the-lost-goose")?.roles).toMatchObject([
      { page: "people/old-ada", text: { text: "She lost the goose." } },
    ]);
  });

  test("say what a fight does to the quest, on the page of a creature only", () => {
    const fight = `  - **Fight:** Hitting it ends the quest. ${source}`;
    const [creature, person] = ["creatures/grey-wolf", "people/old-ada"].map((page) =>
      withRoles(`- **${page}:** It is lost. ${source}`, fight),
    );
    expect(creature!.problems).toEqual([]);
    expect(creature!.guides.get("the-lost-goose")?.roles[0]?.fight?.text).toBe(
      "Hitting it ends the quest.",
    );
    expect(person!.problems).toEqual([expect.stringMatching(/line 10\b.*Fight/)]);
  });

  test("stop the publication when there is no such page", () => {
    expect(withRoles(`- **people/old-bram:** He took it. ${source}`).problems).toEqual([
      expect.stringMatching(/line 9\b.*people\/old-bram/),
    ]);
  });
});

describe("the names in a written text", () => {
  const page = "<!-- page: Old Ada -->";
  const told = (text: string) => {
    const { guides, problems } = checkTexts(
      { "the-lost-goose.md": `# The Lost Goose\n\n${text}` },
      site,
    );
    const links = (one: { links: readonly { text: string }[] } | null | undefined) =>
      one?.links.map((link) => link.text) ?? [];
    const steps = guides.get("the-lost-goose")?.steps ?? [];
    return { problems, links: steps.map((step) => [links(step.title), step.texts.flatMap(links)]) };
  };

  test("lead to their pages once in each step, also in their short form", () => {
    const text = `## Way\n\n1. **Talk to Ada.** Old Ada is home. ${page}\n2. **Leave.** Ada waves. ${page}\n`;
    expect(told(text).links).toEqual([
      [["Ada"], []],
      [[], ["Ada"]],
    ]);
  });

  test("lead there from what a reader sees at once and not from a fold", () => {
    const text = `## Way\n\n1. **Go to the farm.** ${page}\n   1. **Knock.** Ada opens. ${page}\n   - **Nobody opens** <!-- folded --> Ada sleeps. ${page}\n`;
    const { guides } = checkTexts({ "the-lost-goose.md": `# The Lost Goose\n\n${text}` }, site);
    const [step] = guides.get("the-lost-goose")!.steps;
    expect(step?.parts[0]?.texts[0]?.links).toHaveLength(1);
    expect(step?.folds[0]?.texts[0]?.links).toEqual([]);
  });

  test("lead to the version of an item that the text names, also when it speaks of several", () => {
    const small = potion("p1", "Potion of Lesser Luck", "Raises Luck by 2.", [applied("luck", 2)]);
    const great = potion("p2", "Potion of Greater Luck", "Raises Luck by 9.", [applied("luck", 9)]);
    const { items } = publishedSite({
      items: [small.row, great.row],
      effects: [effect("luck")],
      gameAnswers: [
        small.tooltip,
        great.tooltip,
        ...written("effect", "luck", "Raises Luck by 1.", "Raises Luck by 10."),
      ],
      placedItems: [placed("p1"), placed("p2")],
    });
    const text = `## Way\n\n1. **Get two Potions of Greater Luck.** ${page}\n2. **Drink a Potion of Luck.** ${page}\n`;
    const { guides, problems } = checkTexts(
      { "the-lost-goose.md": `# The Lost Goose\n\n${text}` },
      { ...site, items },
    );
    expect(problems).toEqual([]);
    expect(guides.get("the-lost-goose")!.steps.map(({ title }) => title!.links)).toMatchObject([
      [
        {
          text: "Potions of Greater Luck",
          item: { address: "potion-of-luck" },
          version: "Greater",
        },
      ],
      [{ text: "Potion of Luck", item: { address: "potion-of-luck" }, version: null }],
    ]);
  });

  test("lead to a faction where a text tells of its opinion, and to the village of its name elsewhere", () => {
    const { factions } = publishedSite({
      factions: [faction("Westford"), faction("Eastern Snorfs")],
      people: ["Westford", "Eastern Snorfs"].map((id) =>
        person(id, `Ann of ${id}`, { factions: [{ kind: "faction", id }] }),
      ),
    });
    const text = `## Way\n\n1. **Ask in Westford.** You get +5 reputation with the Snorfs, and -3 with Westford. ${page}\n`;
    const { guides } = checkTexts(
      { "the-lost-goose.md": `# The Lost Goose\n\n${text}` },
      { ...site, factions },
    );
    const [step] = guides.get("the-lost-goose")!.steps;
    expect(step!.title!.links).toMatchObject([{ place: { address: "westford" }, faction: null }]);
    expect(step!.texts.flatMap(({ links }) => links)).toMatchObject([
      { text: "Snorfs", faction: { address: "eastern-snorfs" } },
      { text: "Westford", place: null, faction: { address: "westford" } },
    ]);
  });

  test("stop the publication when a text names a page that doesn't exist", () => {
    const text = `<!-- name: Miller = people/miller-grim -->\n\n## Way\n\n1. **Ask Miller.** ${page}\n`;
    expect(told(text).problems.join()).toContain('"Miller" has no page people/miller-grim');
  });
});
