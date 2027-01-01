import { describe, expect, test } from "bun:test";
import { checkTexts } from "../../src/guides/check.ts";
import { person, publishedSite, reply, talk } from "../publish/support.ts";

// Old Ada and the miller Bert disagree about who took the goose.

const site = publishedSite({
  people: [
    person("ada", "Old Ada", { dialogues: [{ kind: "dialogue", id: "aa11.7755" }] }),
    person("bert", "Bert", { dialogues: [{ kind: "dialogue", id: "bb22.8866" }] }),
  ],
  dialogues: [
    talk(
      "aa11.7755",
      [
        {
          gameClass: "x.TopicFlowNode",
          replies: [reply("goose", { text: "Who took the goose?" })],
        },
        { entry: false, role: "speech", lines: ["The fox. *She sighs.* It always comes at night, and nobody stops it."] }, // prettier-ignore
        { entry: false, role: "speech", speakers: [{ role: "named", ref: { kind: "person", id: "bert" }, quest: null, questObject: null, name: null }], lines: ["Geese fly away."] }, // prettier-ignore
        // Nothing leads here, like the answer to a question that no step of the game opens.
        { entry: false, role: "speech", lines: ["I ate it."] },
      ],
      [
        { from: 1, port: "goose", to: 2 },
        { from: 2, port: null, to: 3 },
      ],
    ),
    talk("bb22.8866", [{ role: "speech", gameClass: "x.GreetingFlowNode", lines: ["Ada ate it herself."] }]), // prettier-ignore
  ],
});
const ADA = `### [Old Ada](/people/old-ada)

Lost her goose

> The fox. _She sighs._ It [the fox] always comes at night [...] <!-- talk 7755 #2 -->
`;
const LIST = `# Lore

<!-- description: Who took the goose. -->

- Westford
  - who-took-the-goose
`;
const OVERVIEW = `# Lore

<!-- picture: people/old-ada -->

A fox lives near Westford. <!-- talk 7755 #2: The fox. -->

## Who eats geese

<!-- part: powers -->

### [Old Ada](/people/old-ada)

She [asks about it](/lore/who-took-the-goose). <!-- talk 8866 #1: Ada ate it herself. -->

> She has an alibi. <!-- post: https://example.org/alibi | Geese | Blog | 2 May 2026 -->

## What happened

<!-- part: history -->

### In Westford

#### The goose goes missing

<!-- when: Last night -->
<!-- picture: people/old-ada -->

Nobody stops the fox. <!-- talk 7755 #2: nobody stops it -->

## More

<!-- part: subjects -->

- [Old Ada](/people/old-ada) | Her goose
`;
const PAGE = `<!-- page: people/old-ada -->

## Her goose

The fox takes geese at night. <!-- talk 7755 #2: It always comes at night -->

> Ada ate it herself. <!-- by: people/bert --> <!-- talk 8866 #1 -->
`;
const check = (voices: string, list = LIST, overview = OVERVIEW, page = PAGE) =>
  checkTexts({}, site, {
    lorePages: { "old-ada.md": page },
    lore: { "list.md": list, "overview.md": overview, "who-took-the-goose.md": `# Who took the goose?\n\n<!-- picture: people/old-ada -->\n\n${voices}` }, // prettier-ignore
  });
const bert = (words: string, source: string) =>
  `### [Bert](/people/bert)\n\nMiller\n\n> ${words} <!-- talk ${source} -->\n`;

describe("a question about the lore", () => {
  test("keeps the words of two who answer each other and knows which question they answer", () => {
    const { problems, lore } = check(`${ADA}\n${bert("Ada ate it herself.", "8866 #1")}`);
    expect(problems).toEqual([]);
    const [[ada, other] = []] = lore!.questions[0]!.exchanges;
    expect(ada?.quote).toBe("The fox. *She sighs.* It [the fox] always comes at night [...]");
    expect(ada?.answer).toEqual({ talk: 0, ask: "Who took the goose?" });
    expect(other?.person?.address).toBe("bert");
  });

  test("stops the publication when the game says something else", () => {
    expect(check(ADA.replace("at night", "at noon")).problems.join()).toContain("Old Ada doesn't say this"); // prettier-ignore
    expect(check(ADA.replace("The fox. _She sighs._ It [the fox] always comes at night [...]", "It always comes at night [...] The fox.")).problems.join()).toContain("Old Ada doesn't say this"); // prettier-ignore
  });

  test("stops the publication when somebody else says it", () => {
    expect(check(bert("The fox.", "7755 #2")).problems.join()).toContain("Old Ada says talk 7755 #2, not Bert"); // prettier-ignore
    // Bert joins in on her conversation.
    const during = (voice: string) =>
      voice.replace("#3 -->", "#3 --> <!-- during: people/old-ada -->");
    expect(check(during(bert("Geese fly away.", "7755 #3"))).problems).toEqual([]);
    expect(check(during(ADA.replace(/> .* <!--/, "> Geese fly away. <!--").replace("#2", "#3"))).problems.join()).toContain("Bert says talk 7755 #3, not Old Ada"); // prettier-ignore
  });

  test("stops the publication at words that the game never lets a player hear", () => {
    const unheard = ADA.replace(/> .* <!--/, "> I ate it. <!--").replace("#2", "#4");
    expect(check(unheard).problems.join()).toContain("no player can hear talk 7755 #4");
  });

  test("tells the overview with what the developers add, and only from what the game says", () => {
    const { problems, lore } = check(ADA);
    expect(problems).toEqual([]);
    const { powers, history } = lore!.overview;
    expect(powers.all[0]).toMatchObject({ name: "Old Ada", post: { quote: "She has an alibi." } });
    expect(history.lines[0]?.events[0]).toMatchObject({ when: "Last night", text: { text: "Nobody stops the fox." } }); // prettier-ignore
    const wrong = OVERVIEW.replace("nobody stops it", "a dog stops it");
    expect(check(ADA, LIST, wrong).problems.join()).toContain("expected a dog stops it");
    expect(check(ADA, LIST, OVERVIEW.replace("lore/who-took-the-goose", "lore/who-took-the-hen")).problems.join()).toContain("there is no question"); // prettier-ignore
  });

  test("stops the publication at a link to nothing and at a question that no list has", () => {
    expect(check(ADA.replace("her goose", "[her goose](/items/goose)")).problems.join()).toContain("there is no page items/goose"); // prettier-ignore
    expect(check(ADA, LIST.replace("who-took-the-goose", "")).problems.join()).not.toBe("");
  });

  test("tells the lore of a page only with what the game says and with who says it", () => {
    const { problems, lore } = check(ADA);
    expect(problems).toEqual([]);
    const [{ blocks } = { blocks: [] }] = lore!.pages[0]!.sections;
    expect(blocks[1]?.said?.person?.address).toBe("bert");
    const wrong = (from: string, to: string) => check(ADA, LIST, OVERVIEW, PAGE.replace(from, to)).problems.join(); // prettier-ignore
    expect(wrong("always comes at night", "always comes at noon")).toContain("expected It always comes at noon"); // prettier-ignore
    expect(wrong("people/bert", "people/old-ada")).toContain("Bert says talk 8866 #1, not Old Ada");
    expect(wrong("people/old-ada", "people/nobody")).not.toBe("");
  });

  test("gives a subject without a page one of its own, and others can link to it", () => {
    const geese = `# Geese\n\n<!-- picture: people/old-ada -->\n\nAda has one goose.\n\n## Foxes\n\nThe fox comes at night. <!-- talk 7755 #2: It always comes at night -->\n`; // prettier-ignore
    const linked = OVERVIEW.replace("lore/who-took-the-goose", "lore/geese");
    const files = { "list.md": LIST, "overview.md": linked, "who-took-the-goose.md": `# Who took the goose?\n\n<!-- picture: people/old-ada -->\n\n${ADA}` }; // prettier-ignore
    const { problems, lore } = checkTexts({}, site, {
      lore: files,
      lorePages: { "geese.md": geese },
    });
    expect(problems).toEqual([]);
    expect(lore!.pages[0]).toMatchObject({ page: "/lore/geese", head: { title: "Geese", intro: { text: "Ada has one goose." } } }); // prettier-ignore
    const without = checkTexts({}, site, { lore: files });
    expect(without.problems.join()).toContain("there is no question /lore/geese");
  });
});
