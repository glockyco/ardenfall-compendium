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
  `# Achievements\n\n## Achievements\n\n- **Birds** <!-- id: birds --> Look up. <!-- T: played -->\n  ${points}\n`;
const FEATHER =
  "- **Light as Air** <!-- key: FEATHER --> <!-- in: places/pond --> Find a feather <!-- T: played -->";
const told = (achievements: Record<string, string>) => checkTexts({}, site, { achievements });

describe("the texts about achievements", () => {
  test("stand in groups, say what to do and lead to a page", () => {
    const goose = "- **Home** <!-- key: GOOSE --> <!-- in: places/pond --> Find the goose. <!-- T: played --> Old Ada lost it. <!-- T: played -->"; // prettier-ignore
    const { achievements, problems } = told({ "list.md": list(goose) });
    expect(problems).toEqual([]);
    expect(achievements).toMatchObject({
      groups: [{ id: "birds", heading: "Birds", texts: [{ text: "Look up." }] }],
      all: [{ address: "home", group: "birds", explained: ["places/pond"], texts: [{}, { links: [{ text: "Old Ada" }] }] }], // prettier-ignore
    });
  });

  test("don't exist without a list", () => {
    expect(told({}).achievements).toBeNull();
    expect(told({ "home.md": "" }).problems).toEqual(["achievements: list.md is missing"]);
  });

  test("stop the publication when the game or the folder has something else", () => {
    const problemsOf = (points: string, more: Record<string, string> = {}) =>
      told({ "list.md": list(points), ...more }).problems.join("\n");
    const EXPLAINED = "<!-- in: places/pond -->";
    expect(problemsOf(FEATHER.replace("FEATHER", "FETHER"))).toContain('never gives an achievement "FETHER"'); // prettier-ignore
    expect(problemsOf(FEATHER.replace(EXPLAINED, ""))).toContain("needs a page that explains it");
    expect(problemsOf(FEATHER.replace(EXPLAINED, "<!-- in: quests/lost -->"))).toContain("no quest has the address lost"); // prettier-ignore
    // The site keeps a secret below the quest that explains it, so any other would stand open or be lost.
    expect(problemsOf(FEATHER.replace("Find", "<!-- secret --> Find"))).toContain("the page of a quest has to explain it"); // prettier-ignore
    expect(problemsOf(`${FEATHER}\n${FEATHER.replace("Light as Air", "Heavy")}`)).toContain("Heavy stands in no group"); // prettier-ignore
    expect(problemsOf(FEATHER, { "heavy.md": "" })).toContain("only list.md tells of achievements");
  });
});
