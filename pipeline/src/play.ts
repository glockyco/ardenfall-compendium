import { join } from "node:path";
import { PLAYABLE_KINDS, type PlayableKind } from "./reach/fingerprint.ts";
import { playFingerprint, type PlayRecord, readPlays, type WayThere } from "./reach/plays.ts";
import { loadSnapshot, SnapshotError } from "./snapshot/load.ts";

const USAGE = `usage: bun run pipeline/src/play.ts <snapshot folder> <plays folder> <kind> <id> <ground | thing> <person | script> <door id | open> <way | -> <what was done>

  ground  a new character got to where it is
  thing   they also found it there
  door    the locked door on the only way there, or "open" when none was locked
  way     what a page says when nobody can walk or swim there, such as "Fly there with a Potion of Flight.", then
          a bar and the ids of the items that it names, with commas between them. "-" when there is nothing to say
  kind    ${PLAYABLE_KINDS.join(", ")}`;

/** Adds a record of something that was tried in the game of the snapshot. */
async function main(): Promise<number> {
  const [folder, playsFolder, kind, id, shows, by, behind, way, did, ...rest] =
    process.argv.slice(2);
  if (
    folder === undefined ||
    playsFolder === undefined ||
    !isPlayable(kind) ||
    id === undefined ||
    (shows !== "ground" && shows !== "thing") ||
    (by !== "person" && by !== "script") ||
    behind === undefined ||
    way === undefined ||
    did === undefined ||
    rest.length > 0
  ) {
    console.error(USAGE);
    return 2;
  }
  const loaded = await loadSnapshot(folder);
  const row = loaded.rows[kind].get(id);
  if (row === undefined) throw new Error(`The snapshot has no ${kind} with the id ${id}.`);
  const door = behind === "open" ? null : loaded.rows.door.get(behind);
  if (door === undefined) throw new Error(`The snapshot has no door with the id ${behind}.`);

  const { productName, gameVersion, gameAssemblySha256 } = loaded.snapshot.build;
  const on = new Date().toISOString().slice(0, 10);
  const record: PlayRecord = {
    kind,
    id,
    shows,
    by,
    behind: door?.id ?? null,
    way: way === "-" ? null : wayOf(way),
    did,
    on,
    build: { productName, gameVersion, gameAssemblySha256 },
    fingerprint: playFingerprint(loaded, kind, row, door),
  };
  // The whole folder is read first, so that a broken file is noticed before one is added.
  const other = (await readPlays(playsFolder)).find(
    ({ build }) => build.productName !== productName,
  );
  if (other !== undefined)
    throw new Error(
      `${playsFolder} holds the plays of "${other.build.productName}", not of "${productName}".`,
    );
  const file = Bun.file(join(playsFolder, `${on}.json`));
  const known = (await file.exists()) ? ((await file.json()) as PlayRecord[]) : [];
  await file.write(`${JSON.stringify([...known, record], null, 2)}\n`);
  return 0;
}

function wayOf(words: string): WayThere {
  const [text = "", items = ""] = words.split("|");
  return { text: text.trim(), items: items.split(",").flatMap((id) => id.trim() || []) };
}

function isPlayable(kind: string | undefined): kind is PlayableKind {
  return PLAYABLE_KINDS.some((known) => known === kind);
}

try {
  process.exitCode = await main();
} catch (error) {
  console.error(error instanceof SnapshotError ? error.message : error);
  process.exitCode = 1;
}
