import { describe, expect, test } from "bun:test";
import { checkTexts } from "../../src/guides/check.ts";
import { item, quest } from "../snapshot/support.ts";
import { action, at, COIN, person, placed, publishedSite, talk } from "../publish/support.ts";

// The game gives an achievement for a feather and one for the goose of Old Ada.

const gives = (id: string, key: string) =>
  talk(id, [{ role: "action", actions: [action("giveAchievement", { name: key })] }]);
const site = publishedSite({
  items: [COIN, item("feather", { name: "Goose Feather" })],
  placedItems: [placed("feather", { position: at(-30, 5) })],
  people: [person("ada", "Old Ada")],
  quests: [quest("awards", { name: "awards", hiddenInJournal: true, graph: gives("rules", "FEATHER").graph })], // prettier-ignore
  dialogues: [gives("aa11.7755", "GOOSE")],
});

const list = (points: string) =>
  `# Achievements\n\n## Achievements\n\n${points}\n\n## Way\n\n1. **Find a feather.** You get Light as Air. <!-- T: played -->\n`;
const FEATHER = "- **Light as Air** <!-- key: FEATHER --> Find a feather <!-- T: played -->";
const own =
  "# Light as Air\n\nFind a Goose Feather. <!-- near -30, 0, 5: Goose Feather -->\n\n## Way\n\n1. **Look around.** <!-- T: played -->\n";
const told = (achievements: Record<string, string>) => checkTexts({}, site, { achievements });

describe("the texts about achievements", () => {
  test("say what to do, and have a guide or lead to a page", () => {
    const goose = "- **Home** <!-- key: GOOSE --> <!-- in: demo-guide#goose --> Find the goose <!-- T: played -->"; // prettier-ignore
    const { achievements, problems } = told({
      "list.md": list(`${FEATHER}\n${goose}`),
      "light-as-air.md": own,
    });
    expect(problems).toEqual([]);
    expect(achievements?.all).toMatchObject([
      {
        address: "light-as-air",
        key: "FEATHER",
        texts: [{ text: "Find a feather" }],
        explained: [],
      },
      { address: "home", key: "GOOSE", explained: ["demo-guide#goose"], guide: null },
    ]);
    const [step] = achievements!.steps;
    expect(step?.texts[0]?.links[0]?.achievement?.address).toBe("light-as-air");
  });

  test("can stand in groups without a way to all of them", () => {
    const goose = "- **Home** <!-- key: GOOSE --> <!-- in: places/pond --> Find the goose. <!-- T: played --> Old Ada lost it. <!-- T: played -->"; // prettier-ignore
    const { achievements, problems } = told({
      "list.md": `# Achievements\n\n## Achievements\n\n- **Birds** Look up. <!-- T: played -->\n  ${goose}\n`,
    });
    expect(problems).toEqual([]);
    expect(achievements).toMatchObject({
      groups: [{ id: "birds", heading: "Birds", texts: [{ text: "Look up." }] }],
      all: [{ address: "home", group: "birds", texts: [{}, { links: [{ text: "Old Ada" }] }] }],
      steps: [],
    });
  });

  test("don't exist without a list", () => {
    expect(told({}).achievements).toBeNull();
    expect(told({ "light-as-air.md": own }).problems).toEqual(["achievements: list.md is missing"]);
  });

  test("stop the publication when the game or the folder has something else", () => {
    const problemsOf = (points: string, more: Record<string, string> = {}) =>
      told({ "list.md": list(points), ...more }).problems.join("\n");
    expect(problemsOf(FEATHER.replace("FEATHER", "FETHER"))).toContain('never gives an achievement "FETHER"'); // prettier-ignore
    expect(problemsOf(FEATHER)).toContain("needs either a text of its own or a page");
    expect(problemsOf(FEATHER.replace("Find", "<!-- in: quests/lost --> Find"))).toContain("no quest has the address lost"); // prettier-ignore
    // The site keeps a secret below the quest that explains it, so any other would stand open or be lost.
    expect(problemsOf(FEATHER.replace("Find", "<!-- secret --> <!-- in: places/pond --> Find"))).toContain("the page of a quest has to explain it"); // prettier-ignore
    expect(problemsOf(`${FEATHER}\n- **Birds**\n  ${FEATHER}`, { "light-as-air.md": own })).toContain("stands in no group"); // prettier-ignore
    expect(problemsOf(FEATHER, { "light-as-air.md": own, "heavy.md": own })).toContain("heavy.md: the list has no such achievement"); // prettier-ignore
    expect(problemsOf(FEATHER, { "light-as-air.md": own.replace("5: Goose", "5: Duck") })).toContain("expected Duck Feather"); // prettier-ignore
  });
});
