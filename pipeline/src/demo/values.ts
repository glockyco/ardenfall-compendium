import { readdir } from "node:fs/promises";
import { join } from "node:path";
import Ajv2020 from "ajv/dist/2020";
import schema from "../../../mod/demo/generated/values.schema.json";
import type { DemoValues, Ref } from "../../../mod/demo/generated/values.ts";
import type { AcceptedFinding } from "../snapshot/findings.ts";
import accepted from "./accepted.json";
import { type LoadedSnapshot, SnapshotError } from "../snapshot/load.ts";

// What the released Demo decides by other rules than the full game. It stands in the folder `demo` of a Demo
// snapshot. This folder of the pipeline is all that reads it. Delete it together with `mod/demo` once the
// full game is out.

/** The findings in a snapshot of the Demo that have a reason, in place of `snapshot/accepted.json`. */
export const ACCEPTED_IN_DEMO: readonly AcceptedFinding[] = accepted;

const FOLDER = "demo";
const MEMBERS = Object.keys(schema.$defs.DemoValues.properties) as (keyof DemoValues)[];

/** The files in the folder `demo` of a snapshot, and what is wrong with them. */
export async function readDemoValues(
  snapshotFolder: string,
): Promise<{ readonly values: Partial<DemoValues>; readonly issues: readonly string[] }> {
  const folder = join(snapshotFolder, FOLDER);
  const files = await readdir(folder).catch((): string[] => []);
  const known = new Set<string>(MEMBERS.map((member) => `${member}.json`));
  const issues = files
    .filter((file) => !known.has(file))
    .map((file) => `${FOLDER}/${file}: the Demo's values have no such member`);
  const values: Record<string, unknown> = {};
  const ajv = new Ajv2020({ allErrors: true });
  ajv.addSchema(schema, "values");
  for (const member of MEMBERS) {
    const file = `${member}.json`;
    if (!files.includes(file)) {
      issues.push(`${FOLDER}/${file} is missing`);
      continue;
    }
    values[member] = await Bun.file(join(folder, file)).json();
    const validate = ajv.compile({ $ref: `values#/$defs/DemoValues/properties/${member}` });
    if (validate(values[member])) continue;
    for (const { instancePath, message } of (validate.errors ?? []).slice(0, 20))
      issues.push(`${FOLDER}/${member}${instancePath}: ${message}`);
  }
  return { values: values as Partial<DemoValues>, issues };
}

/** The values, once every file is there, follows the schema and names only rows that the snapshot has. */
export async function loadDemoValues(
  snapshotFolder: string,
  { rows }: LoadedSnapshot,
): Promise<DemoValues> {
  const { values, issues } = await readDemoValues(snapshotFolder);
  if (issues.length > 0) throw new SnapshotError(issues);
  // Every member passed its schema.
  const all = values as DemoValues;
  const missing = new Set<string>();
  const check = ({ kind, id }: Ref, owner: string): void => {
    if (!rows[kind].has(id)) missing.add(`${FOLDER}/${owner}: no ${kind} row has the id ${id}`);
  };
  for (const { id, trades, stock, discounts } of all.merchants) {
    check({ kind: "person", id }, "merchants");
    const items = [...stock.map(({ item }) => item), ...trades.flatMap(({ only }) => only ?? [])];
    for (const ref of [...items, ...discounts]) check(ref, "merchants");
  }
  for (const { character } of all.creatures) check(character, "creatures");
  for (const { character, carries } of all.loadouts)
    for (const ref of [character, ...carries.map(({ item }) => item)]) check(ref, "loadouts");
  for (const { taughtBy, ingredients, drinkable, throwable } of all.brews) {
    const results = [...drinkable, ...throwable].map(({ item }) => item);
    for (const ref of [...taughtBy, ...ingredients.map(({ tag }) => tag), ...results])
      check(ref, "brews");
  }
  for (const { item, effect } of all.repeatedUses)
    for (const ref of [item, effect]) check(ref, "repeatedUses");
  for (const { source } of all.companions) check(source, "companions");
  if (missing.size > 0) throw new SnapshotError([...missing]);
  return all;
}
