import { readdir, stat } from "node:fs/promises";
import { join } from "node:path";
import { isDeepStrictEqual } from "node:util";
import Ajv2020, { type ValidateFunction } from "ajv/dist/2020";
import schema from "../../../contract/generated/snapshot.schema.json";
import { gapIssues, isGap, refuseGaps } from "../../../contract/gaps.ts";
import type { Kind, Ref, Snapshot, Switch } from "../../../contract/generated/snapshot.ts";
import { type GameRules, rulesOf } from "../rules/game.ts";
import { isOlder, withKnown, withoutAwaited } from "./awaited.ts";
import { withoutStrays } from "./copies.ts";

export type Member = keyof Snapshot;

/** Where the rows of each kind live. */
const MEMBER_OF_KIND = {
  item: "items",
  itemCategory: "itemCategories",
  itemTag: "itemTags",
  lootList: "lootLists",
  shop: "shops",
  tradeDiscount: "tradeDiscounts",
  recipe: "recipes",
  spell: "spells",
  effect: "effects",
  enchantment: "enchantments",
  character: "characters",
  person: "people",
  race: "races",
  playableRace: "playableRaces",
  stat: "stats",
  perk: "perks",
  trait: "traits",
  faction: "factions",
  map: "maps",
  cell: "cells",
  place: "places",
  crimeRegion: "crimeRegions",
  regionArea: "regionAreas",
  door: "doors",
  portal: "portals",
  barrier: "barriers",
  bubbleLift: "bubbleLifts",
  entryArea: "entryAreas",
  switch: "switches",
  container: "containers",
  vines: "vines",
  placedItem: "placedItems",
  plant: "plants",
  craftingStation: "craftingStations",
  usableObject: "usableObjects",
  spawner: "spawners",
  encounter: "encounters",
  quest: "quests",
  dialogue: "dialogues",
  knowledge: "knowledge",
  rumour: "rumours",
  tutorial: "tutorials",
} as const satisfies Record<Kind, Member>;

export type RowOf<K extends Kind> = Snapshot[(typeof MEMBER_OF_KIND)[K]][number];
export type RowIndex = { readonly [K in Kind]: ReadonlyMap<string, RowOf<K>> };

const KINDS = Object.keys(MEMBER_OF_KIND) as Kind[];
export const SNAPSHOT_MEMBERS = Object.keys(schema.$defs.Snapshot.properties) as Member[];

export interface LoadedSnapshot {
  readonly snapshot: Snapshot;
  readonly rows: RowIndex;
  readonly rules: GameRules;
}

export class SnapshotError extends Error {
  constructor(readonly issues: readonly string[]) {
    super(`The snapshot cannot be used:\n${issues.join("\n")}`);
    this.name = "SnapshotError";
  }
}

const ajv = new Ajv2020({ allErrors: true });
ajv.addSchema(schema, "snapshot");
ajv.addSchema(withoutAwaited(schema), "older");
const validators = new Map<string, ValidateFunction>();
const SHOWN_ERRORS = 20;

/** The violations of the contract in one member of a snapshot. */
export function validateMember(
  member: Member,
  value: unknown,
  contract: "snapshot" | "older" = "snapshot",
): string[] {
  const reference = `${contract}#/$defs/Snapshot/properties/${member}`;
  let validate = validators.get(reference);
  if (validate === undefined) {
    validate = ajv.compile({ $ref: reference });
    validators.set(reference, validate);
  }
  if (validate(value)) return [];
  const errors = validate.errors ?? [];
  const shown = errors
    .slice(0, SHOWN_ERRORS)
    .map(
      (error) => `${member}${error.instancePath}: ${error.message} ${JSON.stringify(error.params)}`,
    );
  if (errors.length > SHOWN_ERRORS) {
    shown.push(`${member}: ${errors.length - SHOWN_ERRORS} more violations`);
  }
  return shown;
}

/** Reads the member files of a folder without checking them. Members without a file are left out. */
export async function readMembers(folder: string): Promise<{
  readonly members: ReadonlyMap<Member, unknown>;
  readonly unknownFiles: readonly string[];
}> {
  const files = (await readdir(folder)).filter((file) => file.endsWith(".json"));
  const known = new Set<string>(SNAPSHOT_MEMBERS);
  const members = new Map<Member, unknown>();
  const unknownFiles: string[] = [];
  for (const file of files.sort()) {
    const member = file.slice(0, -".json".length);
    if (known.has(member)) members.set(member as Member, await Bun.file(join(folder, file)).json());
    else unknownFiles.push(file);
  }
  return { members, unknownFiles };
}

export async function loadSnapshot(folder: string): Promise<LoadedSnapshot> {
  const { members, unknownFiles } = await readMembers(folder);
  const older = isOlder(members.get("build"));
  const required = new Set(
    (older ? withoutAwaited(schema) : schema).$defs.Snapshot.required as Member[],
  );
  const issues = unknownFiles.map((file) => `${file}: the contract has no such member`);
  for (const member of SNAPSHOT_MEMBERS) {
    if (members.has(member))
      issues.push(...validateMember(member, members.get(member), older ? "older" : "snapshot"));
    else if (required.has(member)) issues.push(`${member}.json is missing`);
  }
  if (issues.length === 0) issues.push(...gapIssues(members));
  if (issues.length > 0) throw new SnapshotError(issues);

  // Every member passed its schema.
  const indexed = indexSnapshot(Object.fromEntries(members) as unknown as Snapshot);
  const loaded = older ? { ...indexed, snapshot: withKnown(indexed.snapshot) } : indexed;
  const missingImages = await Promise.all(
    loaded.snapshot.images.map(async (image) => {
      const file = await stat(join(folder, image.path)).catch(() => null);
      return file?.isFile() ? null : `images ${image.sha256}: ${image.path} is missing`;
    }),
  );
  const missing = missingImages.filter((issue) => issue !== null);
  if (missing.length > 0) throw new SnapshotError(missing);
  return loaded;
}

/**
 * The developers copied some objects with their ids into another scene, such as the boat of a quest. For the game both
 * are one object, and a switch that asks the same for the same things tells nothing new.
 */
function isCopy(one: Switch, other: Switch): boolean {
  return isDeepStrictEqual({ ...one, position: null }, { ...other, position: null });
}

/** Indexes the rows and checks that ids are unique and that every reference has its row. */
export function indexSnapshot(exported: Snapshot): LoadedSnapshot {
  const snapshot = withoutStrays(exported);
  const issues: string[] = [];
  const index = {} as Record<Kind, Map<string, unknown>>;
  for (const kind of KINDS) {
    const rows = new Map<string, unknown>();
    for (const row of snapshot[MEMBER_OF_KIND[kind]]) {
      const known = rows.get(row.id);
      if (known !== undefined && kind === "switch" && isCopy(known as Switch, row as Switch))
        continue;
      if (known !== undefined) issues.push(`${kind} ${row.id}: two rows have this id`);
      rows.set(row.id, row);
    }
    index[kind] = rows;
  }

  const images = new Set<string>();
  for (const image of snapshot.images) {
    if (images.has(image.sha256)) issues.push(`images ${image.sha256}: two rows have this hash`);
    images.add(image.sha256);
  }

  const visit = (value: unknown, path: string): void => {
    if (Array.isArray(value)) {
      // Rows go by their id, which finds them again after another export.
      for (const [position, entry] of value.entries()) {
        // The ground alone holds millions of numbers.
        if (typeof entry !== "object") continue;
        const id = isRecord(entry) && typeof entry.id === "string" ? entry.id : position;
        visit(entry, `${path}[${id}]`);
      }
    } else if (isRef(value)) {
      // A quest can name a shop or a recipe of a game whose export can't hold them.
      if (!index[value.kind].has(value.id) && !isGap(snapshot, MEMBER_OF_KIND[value.kind])) {
        issues.push(`${path}: no ${value.kind} row has the id ${value.id}`);
      }
    } else if (isRecord(value)) {
      // The mod writes `never` for a choice without parts, because the game lets it fail.
      if (value.kind === "any" && Array.isArray(value.checks) && value.checks.length === 0)
        issues.push(`${path}: a check for any of its parts has no parts`);
      for (const [key, entry] of Object.entries(value)) {
        if ((key === "sha256" || key === "imageSha256") && typeof entry === "string") {
          if (!images.has(entry)) issues.push(`${path}.${key}: no image has the hash ${entry}`);
        } else visit(entry, `${path}.${key}`);
      }
    }
  };
  for (const member of SNAPSHOT_MEMBERS) {
    // A problem may belong to the very row that could not be read. The build and the images hold
    // no references.
    if (member === "problems" || member === "build" || member === "images") continue;
    visit(snapshot[member], member);
  }

  if (issues.length > 0) throw new SnapshotError(issues);
  const rows = index as unknown as RowIndex;
  return { snapshot: refuseGaps(snapshot), rows, rules: rulesOf(snapshot) };
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isRef(value: unknown): value is Ref {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.kind === "string" &&
    value.kind in MEMBER_OF_KIND &&
    Object.keys(value).length === 2
  );
}
