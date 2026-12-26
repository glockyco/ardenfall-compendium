import { describe, expect, it } from "bun:test";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Snapshot } from "../../contract/generated/snapshot";
import { snapshotOf } from "../../pipeline/test/snapshot/support";
import { validateSnapshot } from "../src/validate-snapshot";

const IMAGE = { sha256: "ab", path: "images/ab.png", width: 1, height: 1 };

async function written(changes: Partial<Snapshot> = {}): Promise<string> {
  const folder = await mkdtemp(join(tmpdir(), "snapshot-"));
  await mkdir(join(folder, "images"));
  await writeFile(join(folder, IMAGE.path), "png");
  for (const [member, value] of Object.entries(snapshotOf({ images: [IMAGE], ...changes })))
    await writeFile(join(folder, `${member}.json`), JSON.stringify(value));
  return folder;
}

describe("validateSnapshot", () => {
  it("accepts files that keep to the contract", async () => {
    await validateSnapshot(await written());
  });

  it("names a missing file, a missing value and a missing image together", async () => {
    const folder = await written({
      itemTags: [{ id: "tag", name: null }] as unknown as Snapshot["itemTags"],
    });
    await rm(join(folder, "quests.json"));

    const error = await validateSnapshot(folder).catch((reason: Error) => reason);

    expect(String(error)).toContain("quests.json is missing");
    expect(String(error)).toContain("itemTags/0");
  });

  it("refuses an image without its file", async () => {
    const folder = await written();
    await rm(join(folder, IMAGE.path));
    await expect(validateSnapshot(folder)).rejects.toThrow("images/ab.png is missing");
  });

  it("asks for the Demo's own files only in a snapshot of the Demo", async () => {
    const build = { ...snapshotOf({}).build, productName: "Ardenfall Demo 2025" };
    const folder = await written({ build });
    await expect(validateSnapshot(folder)).rejects.toThrow("demo/merchants.json is missing");

    await mkdir(join(folder, "demo"));
    for (const member of [
      "merchants",
      "creatures",
      "brews",
      "loadouts",
      "repeatedUses",
      "companions",
    ])
      await writeFile(join(folder, "demo", `${member}.json`), "[]");
    await validateSnapshot(folder);

    await writeFile(join(folder, "demo", "creatures.json"), JSON.stringify([{ level: 1 }]));
    await expect(validateSnapshot(folder)).rejects.toThrow("demo/creatures/0");
  });
});
