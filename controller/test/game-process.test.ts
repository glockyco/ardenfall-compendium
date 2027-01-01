import { expect, test } from "bun:test";
import { parseProcesses } from "../src/game-process";

test("finds the game of one folder and leaves Steam, the Demo and Wine's server alone", () => {
  const steam = "C:\\Program Files (x86)\\Steam";
  const list = [
    `  101 ${steam}\\steamapps\\common\\Ardenfall\\Ardenfall.exe -batchmode`,
    `  102 ${steam}\\steamapps\\common\\Ardenfall Demo\\Ardenfall.exe -batchmode`,
    `  103 ${steam}\\steam.exe`,
    "  104 /Applications/CrossOver.app/bin/wineserver",
    "  105 wine --workdir /games/common/Ardenfall /games/common/Ardenfall/Ardenfall.exe -batchmode",
    "  106 bun run cli.ts export --plugins /games/common/Ardenfall/BepInEx/plugins",
    "",
  ].join("\n");
  expect(parseProcesses(list, "Ardenfall")).toEqual([101, 105]);
  expect(parseProcesses(list, "Ardenfall Demo")).toEqual([102]);
});

// The controller kills what this finds, and a player would lose what they haven't saved.
test("leaves the game of the player alone and finds each of our starts", () => {
  const game = "C:\\Program Files (x86)\\Steam\\steamapps\\common\\Ardenfall\\Ardenfall.exe";
  const list = [
    `  201 ${game}`,
    `  202 ${game} -screen-fullscreen 1`,
    `  203 ${game} -batchmode`,
    `  204 ${game} -screen-width 1280 -ardenfall-photos Z:\\saves`,
    `  205 ${game} -screen-width 1280 -ardenfall-compendium`,
  ].join("\n");
  expect(parseProcesses(list, "Ardenfall")).toEqual([203, 204, 205]);
});
