import { afterEach, describe, expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Check, Snapshot } from "../../../contract/generated/snapshot.ts";
import { OLDER_MOD } from "../../src/snapshot/awaited.ts";
import { indexSnapshot, loadSnapshot, SnapshotError } from "../../src/snapshot/load.ts";
import { door } from "../publish/support.ts";
import { check, dialogue, faction, item, itemRef, recipe, snapshotOf } from "./support.ts";

const folders: string[] = [];

afterEach(async () => {
  for (const folder of folders.splice(0)) await rm(folder, { recursive: true });
});

async function write(snapshot: Snapshot | Record<string, unknown>): Promise<string> {
  const folder = await mkdtemp(join(tmpdir(), "snapshot-"));
  folders.push(folder);
  for (const [member, value] of Object.entries(snapshot)) {
    await Bun.write(join(folder, `${member}.json`), JSON.stringify(value));
  }
  return folder;
}

async function issuesOf(load: () => unknown): Promise<string> {
  try {
    await load();
  } catch (error) {
    if (error instanceof SnapshotError) return error.issues.join("\n");
    throw error;
  }
  return "";
}

describe("loadSnapshot", () => {
  test("indexes the rows of a complete folder", async () => {
    const { rows } = await loadSnapshot(await write(snapshotOf({ items: [item("a")] })));
    expect(rows.item.get("a")?.name).toBe("Name of a");
  });

  test("names a missing file, a file without a member and a null for a required value", async () => {
    const members: Record<string, unknown> = {
      ...snapshotOf({}),
      items: [{ ...item("a"), value: null }],
      leftovers: [],
    };
    delete members.shops;
    const folder = await write(members);
    const issues = await issuesOf(() => loadSnapshot(folder));
    expect(issues).toContain("shops.json is missing");
    expect(issues).toContain("leftovers.json");
    expect(issues).toContain("items/0/value");
  });

  test("reads an export that was accepted before the contract grew, and refuses what it lacks", async () => {
    const complete = snapshotOf({});
    const { things: _, ...older } = complete;
    const build = { ...complete.build, modSha256: OLDER_MOD };
    const { isOwned: _owned, ...theirs } = door("theirs", {
      owners: [{ kind: "faction", id: "guard" }],
    });
    const { snapshot } = await loadSnapshot(
      await write({
        ...older,
        build,
        factions: [faction("guard")],
        doors: [{ ...theirs, position: { ...theirs.position, cell: null } }],
      }),
    );
    // An empty list would say that the world holds nothing to use.
    expect(() => snapshot.things).toThrow("older than the member things");
    expect(snapshot.doors[0]?.isOwned).toBe(true);

    const issues = await issuesOf(async () => loadSnapshot(await write(older)));
    expect(issues).toBe("things.json is missing");
  });

  test("names an image whose file is missing", async () => {
    const folder = await write(
      snapshotOf({ images: [{ sha256: "c", path: "images/c.png", width: 1, height: 1 }] }),
    );
    expect(await issuesOf(() => loadSnapshot(folder))).toContain("images/c.png is missing");
    await Bun.write(join(folder, "images/c.png"), "image");
    expect(await issuesOf(() => loadSnapshot(folder))).toBe("");
  });
});

describe("indexSnapshot", () => {
  test("names the row and member of a reference without a row", async () => {
    const teaching = item("book", { teachesRecipe: { kind: "recipe", id: "tea" } });
    const broken = snapshotOf({ items: [teaching] });
    expect(await issuesOf(() => indexSnapshot(broken))).toContain(
      "items[book].teachesRecipe: no recipe row has the id tea",
    );
    expect(
      await issuesOf(() => indexSnapshot({ ...broken, recipes: [recipe("tea", "Tea")] })),
    ).toBe("");
  });

  test("names an icon without an image", async () => {
    const items = [item("a", { icon: { sha256: "c", tint: null } })];
    expect(await issuesOf(() => indexSnapshot(snapshotOf({ items })))).toContain(
      "items[a].icon.sha256",
    );
  });

  test("names a duplicate id", async () => {
    expect(
      await issuesOf(() => indexSnapshot(snapshotOf({ items: [item("a"), item("a")] }))),
    ).toContain("item a: two rows");
  });

  test("takes a switch and its copy in another scene as one, unless they do different things", async () => {
    const swap = (x: number, speaker: string): Snapshot["switches"][number] => ({
      id: "boat",
      hasSavedId: true,
      gameClass: "Swapper",
      position: {
        map: { kind: "map", id: "map" },
        cell: { kind: "cell", id: "cell" },
        x,
        y: 0,
        z: 0,
      },
      presentAtStart: true,
      when: null,
      turnsOn: [],
      turnsOff: [],
      speakersOn: [],
      speakersOff: [speaker],
    });
    const issues = (second: string) =>
      issuesOf(() => indexSnapshot(snapshotOf({ switches: [swap(1, "sign"), swap(900, second)] })));
    expect(await issues("other")).toContain("switch boat: two rows");
    expect(await issues("sign")).not.toContain("two rows");
  });

  test("refuses a check for any of its parts that has none", async () => {
    const condition = (checks: readonly Check[]) => ({
      dialogues: [
        {
          ...dialogue("talk", "speech"),
          graph: {
            nodes: dialogue("talk", "speech").graph.nodes.map((node) => ({
              ...node,
              condition: check({ kind: "any", checks }),
            })),
            edges: [],
            variables: [],
          },
        },
      ],
    });
    const refused = await issuesOf(() => indexSnapshot(snapshotOf(condition([]))));
    expect(refused).toContain("dialogues[talk].graph.nodes[0].condition");
    const held = snapshotOf(condition([check({ kind: "started" })]));
    expect(await issuesOf(() => indexSnapshot(held))).toBe("");
  });

  test("lets a problem belong to the row that could not be read", async () => {
    const problems = [
      { kind: "readFailed", owner: itemRef("gone"), member: "ItemData.icon", detail: "" },
    ] as const;
    expect(await issuesOf(() => indexSnapshot(snapshotOf({ problems })))).toBe("");
  });
});
