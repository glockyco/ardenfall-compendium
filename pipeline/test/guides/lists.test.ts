import { describe, expect, test } from "bun:test";
import { checkTexts } from "../../src/guides/check.ts";
import type { EnchantmentDocument, WordDocument } from "../../src/publish/document.ts";
import { person, publishedSite, talk } from "../publish/support.ts";

// Old Ada greets a player in a language that the game explains, and two enchantments share a name.

const word = (name: string, ...meanings: string[]): WordDocument => ({ name, others: [], meanings, language: "Goose Language", group: null, quotes: [] }); // prettier-ignore
const enchantment = (name: string, when: string | null): EnchantmentDocument => ({ name, when, called: [], icon: null, group: null }); // prettier-ignore
const site = {
  ...publishedSite({
    people: [person("ada", "Old Ada", { dialogues: [{ kind: "dialogue", id: "aa11.7755" }] })],
    dialogues: [talk("aa11.7755", [{ lines: ["Honka, stranger!"] }])],
  }),
  words: [word("Honka", "'Hello'", "'Hello' or 'Goodbye'"), word("Plimbo", "'Goose'")],
  enchantments: [enchantment("Honk", "On Hit"), enchantment("Quack", null), enchantment("Honk", null)], // prettier-ignore
};
const list = (heading: string, points: string) => `# ${heading}\n\n## ${heading}\n\n${points}\n`;
const words = (points: string) => checkTexts({}, site, { words: { "list.md": list("Words", points) } }); // prettier-ignore
const enchantments = (points: string) => checkTexts({}, site, { enchantments: { "list.md": list("Enchantments", points) } }); // prettier-ignore

describe("a list that sorts what the game doesn't", () => {
  test("gives each thing its group, also two of one name", () => {
    const { problems, enchantments: sorted } = enchantments("- **Birds**\n  - **Quack**\n- **Noise** <!-- id: loud -->\n  - **Honk**"); // prettier-ignore
    expect(problems).toEqual([]);
    expect(sorted?.map(({ name, group }) => [name, group?.id])).toEqual([["Quack", "birds"], ["Honk", "loud"], ["Honk", "loud"]]); // prettier-ignore
  });

  test("stops the publication when a thing is missing, unknown or in two groups", () => {
    expect(enchantments("- **Birds**\n  - **Quack**").problems.join()).toContain('no group has the enchantment "Honk"'); // prettier-ignore
    expect(enchantments("- **Birds**\n  - **Quack**\n  - **Honk**\n  - **Moo**").problems.join()).toContain('no enchantment "Moo"'); // prettier-ignore
    expect(enchantments("- **Birds**\n  - **Quack**\n- **Noise**\n  - **Quack**").problems.join()).toContain("stands in two groups"); // prettier-ignore
  });

  test("puts only words into quotation marks that someone says", () => {
    const quote = (text: string, source = "Honka, stranger!") => words(`- **Greetings**\n  - **Honka** ${text} <!-- talk 7755 #1: ${source} --> <!-- page people/old-ada: Old Ada -->\n  - **Plimbo**`); // prettier-ignore
    expect(quote("Honka, stranger!").problems).toEqual([]);
    expect(quote("Honka, friend!").problems.join()).toContain("no source has these words: Honka, friend!"); // prettier-ignore
    expect(quote("Honka, friend!", "Honka, friend!").problems).not.toEqual([]);
  });

  test("quotes the version of a line that fits the speaker", () => {
    const line = 'Honka at <npc_age = adult ? "my pond" : "an old bird\'s pond">!';
    const site = (age: string) => ({
      ...publishedSite({
        people: [
          person("ada", "Old Ada", { age, dialogues: [{ kind: "dialogue", id: "aa11.7755" }] }),
        ],
        dialogues: [talk("aa11.7755", [{ lines: [line] }])],
      }),
      words: [word("Honka", "'Hello'")],
    });
    const problems = (age: string) => checkTexts({}, site(age), { words: { "list.md": list("Words", "- **Greetings**\n  - **Honka** Honka at my pond! <!-- page people/old-ada: Old Ada --> <!-- talk 7755 #1: Honka at my pond! -->") } }).problems; // prettier-ignore
    expect(problems("Adult")).toEqual([]);
    expect(problems("Elder").join()).toContain("an old bird's pond");
  });

  test("takes the meaning that says more only when the game gives it", () => {
    const meant = (value: string) => words(`- **Greetings**\n  - **Honka** <!-- word Honka: ${value} -->\n  - **Plimbo**`); // prettier-ignore
    expect(meant("'Hello' or 'Goodbye'").words?.[0]?.meanings).toEqual(["'Hello' or 'Goodbye'"]);
    expect(meant("'Farewell'").problems).not.toEqual([]);
  });
});
