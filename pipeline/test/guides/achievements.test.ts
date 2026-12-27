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

const list = (
  points: string,
  step = "**Find a feather.** You get Light as Air. <!-- T: played -->",
) => `# Achievements\n\n## Achievements\n\n${points}\n\n## Way\n\n1. ${step}\n`;
const FEATHER = "- **Light as Air** <!-- key: FEATHER --> Find a feather <!-- T: played -->";
const own =
  "# Light as Air\n\nFind a Goose Feather. <!-- near -30, 0, 5: Goose Feather -->\n\n## Way\n\n1. **Look around.** <!-- T: played -->\n";
const told = (awards: Record<string, string>) => checkTexts({}, site, awards);

describe("the texts about achievements", () => {
  test("say what to do, and have a guide or lead to a page", () => {
    const goose = "- **Home** <!-- key: GOOSE --> <!-- in: demo-guide#goose --> Find the goose <!-- T: played -->"; // prettier-ignore
    const { achievements, problems } = told({
      "list.md": list(`${FEATHER}\n${goose}`),
      "light-as-air.md": own,
    });
    expect(problems).toEqual([]);
    expect(achievements?.all).toMatchObject([
      { address: "light-as-air", key: "FEATHER", action: "Find a feather", explained: null },
      { address: "home", key: "GOOSE", explained: "demo-guide#goose", guide: null },
    ]);
    const [step] = achievements!.steps;
    expect(step?.texts[0]?.links[0]?.achievement?.address).toBe("light-as-air");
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
    expect(problemsOf(FEATHER, { "light-as-air.md": own, "heavy.md": own })).toContain("heavy.md: the list has no such achievement"); // prettier-ignore
    expect(problemsOf(FEATHER, { "light-as-air.md": own.replace("5: Goose", "5: Duck") })).toContain("expected Duck Feather"); // prettier-ignore
  });
});
