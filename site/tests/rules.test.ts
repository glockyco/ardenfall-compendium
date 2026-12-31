// The page about the rules in the full site from invented documents. `bun run build:test` makes it.
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { expect, test } from "bun:test";
import type { RulesDocument } from "../../pipeline/src/publish/document.ts";
import { fullBuild } from "../playwright.config.ts";
import { rulesRoute } from "../src/lib/site.ts";
import { saidIn } from "./pages.ts";

test("the page tells the numbers of its own game and not those of the Demo", async () => {
  const load = (path: string) => readFile(join(import.meta.dirname, path), "utf8");
  const { saving, bounties, blocking, moving, growth } = JSON.parse(await load("full/documents/basics.json")) as RulesDocument; // prettier-ignore
  const text = saidIn(await load(`../${fullBuild}${rulesRoute}.html`)).replace(/[|\s]+/g, " ");
  for (const [rule, said] of [
    ["enemies that stop a save", `${saving.enemies} m`],
    ["the last level", `level is ${growth.lastLevel}`],
    ["the bounty for a killing", `${bounties.kill} Killing`],
    ["the time for a parry", `${blocking.parrySeconds} seconds`],
    ["a fall without damage", `fall ${moving.fall.free} m`],
  ] as const)
    expect(text, rule).toContain(said);
});
