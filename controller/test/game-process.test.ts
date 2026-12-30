import { expect, test } from "bun:test";
import { parseProcesses } from "../src/game-process";

test("finds the game of one folder and leaves Steam, the Demo and Wine's server alone", () => {
  const steam = "C:\\Program Files (x86)\\Steam";
  const list = [
    `  101 ${steam}\\steamapps\\common\\Ardenfall\\Ardenfall.exe -batchmode`,
    `  102 ${steam}\\steamapps\\common\\Ardenfall Demo\\Ardenfall.exe -batchmode`,
    `  103 ${steam}\\steam.exe`,
    "  104 /Applications/CrossOver.app/bin/wineserver",
    "  105 wine --workdir /games/common/Ardenfall /games/common/Ardenfall/Ardenfall.exe",
    "  106 bun run cli.ts export --plugins /games/common/Ardenfall/BepInEx/plugins",
    "",
  ].join("\n");
  expect(parseProcesses(list, "Ardenfall")).toEqual([101, 105]);
  expect(parseProcesses(list, "Ardenfall Demo")).toEqual([102]);
});
