import { existsSync } from "node:fs";
import { readdir } from "node:fs/promises";
import { join } from "node:path";
import Ajv2020 from "ajv/dist/2020";
import type { Door } from "../../../contract/generated/snapshot.ts";
import { DEMO_PRODUCT_NAME, type ReleasedBuild } from "../snapshot/identity.ts";
import type { LoadedSnapshot, RowOf } from "../snapshot/load.ts";
import { fingerprintOf, PLAYABLE_KINDS, type PlayableKind } from "./fingerprint.ts";

/** What a page says about the way to some ground that nobody finds by walking, such as by air or below the water. */
export interface WayThere {
  /** Whole sentences, such as "Fly there with a Potion of Flight.". */
  readonly text: string;
  /** The ids of the items that a player uses up on the way. What the text only names for direction stays out. */
  readonly items: readonly string[];
}

/** What someone or a script did in the running game, starting with a new character. */
export interface PlayRecord {
  readonly kind: PlayableKind;
  readonly id: string;
  /** `ground`: a player gets to where it is. `thing`: they also found it there. */
  readonly shows: "ground" | "thing";
  readonly by: "person" | "script";
  /** The id of a locked door on the only way there. Null when none was locked. */
  readonly behind: string | null;
  /** Null when a player only walks, jumps, swims on the surface or opens a door on the way. */
  readonly way: WayThere | null;
  /** Such as "Jumped over the gap from the pier". */
  readonly did: string;
  /** The day, such as `2026-12-24`. */
  readonly on: string;
  readonly build: ReleasedBuild;
  /** What `playFingerprint` gave at that time. */
  readonly fingerprint: string;
}

export interface FittingPlay extends PlayRecord {
  readonly row: RowOf<PlayableKind>;
  readonly door: Door | null;
}

export interface Plays {
  readonly fitting: readonly FittingPlay[];
  /** Records that no longer count, with the reason. */
  readonly expired: readonly { readonly record: PlayRecord; readonly reason: string }[];
}

export const NO_PLAYS: Plays = { fitting: [], expired: [] };

const text = { type: "string", minLength: 1 };
const SCHEMA = {
  type: "array",
  items: {
    type: "object",
    additionalProperties: false,
    required: ["kind", "id", "shows", "by", "behind", "way", "did", "on", "build", "fingerprint"],
    properties: {
      kind: { enum: PLAYABLE_KINDS },
      id: text,
      shows: { enum: ["ground", "thing"] },
      by: { enum: ["person", "script"] },
      behind: { anyOf: [text, { type: "null" }] },
      way: {
        anyOf: [
          {
            type: "object",
            additionalProperties: false,
            required: ["text", "items"],
            properties: { text, items: { type: "array", items: text } },
          },
          { type: "null" },
        ],
      },
      did: text,
      on: { type: "string", pattern: "^\\d{4}-\\d{2}-\\d{2}$" },
      build: {
        type: "object",
        additionalProperties: false,
        required: ["productName", "gameVersion", "gameAssemblySha256"],
        properties: { productName: text, gameVersion: text, gameAssemblySha256: text },
      },
      fingerprint: { type: "string", pattern: "^([0-9a-f]{16}){1,2}$" },
    },
  },
};

/** Every record in the JSON files of a folder. */
export async function readPlays(folder: string): Promise<PlayRecord[]> {
  const validate = new Ajv2020().compile<PlayRecord[]>(SCHEMA);
  const records: PlayRecord[] = [];
  for (const file of (await readdir(folder)).sort()) {
    if (!file.endsWith(".json")) continue;
    const content: unknown = await Bun.file(join(folder, file)).json();
    if (!validate(content)) {
      const [error] = validate.errors ?? [];
      throw new Error(`${join(folder, file)}${error?.instancePath}: ${error?.message}`);
    }
    records.push(...content);
  }
  return records;
}

/** The records of one game. Fails without any, because what only a play proves would then silently disappear. */
export async function playsOf(productName: string, folder: string): Promise<PlayRecord[]> {
  const records = existsSync(folder) ? await readPlays(folder) : [];
  if (records.some(({ build }) => build.productName === productName)) return records;
  const right = productName === DEMO_PRODUCT_NAME ? "pipeline/plays" : "snapshots/plays-main";
  throw new Error(`${folder} has no play of "${productName}". Its records are in ${right}.`);
}

/** What decides where the row and the door before it are and when. */
export function playFingerprint(
  loaded: LoadedSnapshot,
  kind: PlayableKind,
  row: RowOf<PlayableKind>,
  door: Door | null,
): string {
  return `${fingerprintOf(loaded, kind, row)}${door === null ? "" : fingerprintOf(loaded, "door", door)}`;
}

/** Tells the records that still fit the export from those that don't. */
export function fitPlays(loaded: LoadedSnapshot, records: readonly PlayRecord[]): Plays {
  const { productName } = loaded.snapshot.build;
  const fitting: FittingPlay[] = [];
  const expired: { record: PlayRecord; reason: string }[] = [];
  for (const record of records) {
    const row = loaded.rows[record.kind].get(record.id);
    const door = record.behind === null ? null : loaded.rows.door.get(record.behind);
    if (record.build.productName !== productName)
      expired.push({ record, reason: `It was played in "${record.build.productName}".` });
    else if (row === undefined || door === undefined)
      expired.push({ record, reason: "The game no longer has it." });
    else if (playFingerprint(loaded, record.kind, row, door) !== record.fingerprint)
      expired.push({ record, reason: "Its place, its lock or its conditions changed." });
    else if (record.way?.items.some((item) => !loaded.rows.item.has(item)))
      expired.push({ record, reason: "The game no longer has an item that its way takes." });
    else fitting.push({ ...record, row, door });
  }
  return { fitting, expired };
}
