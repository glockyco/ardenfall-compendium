// Whether the invented documents have the shape that the pipeline writes. The other tests only cast them to their types,
// so a member that is missing or renamed would let them judge pages that no real document makes.
import { join } from "node:path";
import { expect, test } from "bun:test";
import * as declared from "../../pipeline/src/publish/fields.ts";
import type { Fields } from "../../pipeline/src/publish/fields.ts";
import { walk, walkValue } from "../../pipeline/src/publish/shape.ts";
import { documentsIn } from "./pages.ts";

const documents = join(import.meta.dirname, "full/documents");
const kinds: Record<string, Fields> = {
  items: declared.ITEM_FIELDS,
  places: declared.PLACE_FIELDS,
  people: declared.PERSON_FIELDS,
  creatures: declared.CREATURE_FIELDS,
  spells: declared.SPELL_FIELDS,
  factions: declared.FACTION_FIELDS,
  quests: declared.QUEST_FIELDS,
};
const single: Record<string, Fields> = {
  character: declared.CHARACTER_FIELDS,
  creation: declared.CREATION_FIELDS,
  map: declared.MAP_FIELDS,
  places: declared.INDEX_FIELDS,
  standings: declared.STANDINGS_FIELDS,
  basics: declared.RULES_FIELDS,
  lore: declared.LORE_FIELDS,
  start: declared.WRITTEN_FIELDS,
  islands: declared.WRITTEN_FIELDS,
};

test("the invented documents have every member that the pipeline writes, and no other", async () => {
  const problems: string[] = [];
  const to = { misfit: (problem: string) => void problems.push(problem) };
  for (const [kind, fields] of Object.entries(kinds))
    for (const document of documentsIn<{ address: string }>(join(documents, kind)))
      walk(document, fields, `${kind}/${document.address}`, to);
  const load = async (name: string) => (await Bun.file(join(documents, `${name}.json`)).json()) as object; // prettier-ignore
  for (const [name, fields] of Object.entries(single)) walk(await load(name), fields, name, to);
  walkValue(await load("interiors"), { list: declared.INTERIOR_FIELDS }, "interiors", to);
  for (const [name, fields] of [
    ["effects", declared.STATE_FIELDS],
    ["words", declared.WORD_FIELDS],
    ["bugs", declared.BUG_FIELDS],
    ["enchantments", declared.ENCHANTMENT_FIELDS],
  ] as const)
    walkValue(await load(name), { list: { fields: fields as Fields } }, name, to);
  expect(problems).toEqual([]);
});
