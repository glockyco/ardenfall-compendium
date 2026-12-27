import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdir, mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { replaceDocuments } from "../../src/publish/replace.ts";

let above: string;
let output: string;
const put = (folder: string, name: string, text: string) => Bun.write(join(folder, name), text);
const held = async () => (await readdir(output, { recursive: true })).sort();
const release = { game: "demo" };

beforeEach(async () => {
  above = await mkdtemp(join(tmpdir(), "replace-"));
  output = join(above, "site");
  await mkdir(output);
  await put(output, "release.json", '"old"');
  await put(output, "items/cup.json", '"old cup"');
  await put(output, "achievements.json", "{}");
  await put(output, "photos/cup.webp", "a photo");
});
afterEach(() => rm(above, { recursive: true }));

test("new documents take the place of the old ones and leave what isn't theirs", async () => {
  const problems = await replaceDocuments(output, release, async (folder) => {
    await put(folder, "items/lamp.json", '"new lamp"');
    return [];
  });
  expect(problems).toEqual([]);
  expect(await held()).toEqual([
    "items",
    "items/lamp.json",
    "photos",
    "photos/cup.webp",
    "release.json",
  ]);
  expect(await Bun.file(join(output, "release.json")).json()).toEqual(release);
  expect(await readdir(above)).toEqual(["site"]);
});

test("the old documents stay when something is wrong with the new ones", async () => {
  const before = await held();
  const refused = await replaceDocuments(output, release, async (folder) => {
    await put(folder, "items/lamp.json", '"new lamp"');
    return ["lamp: no field is declared for it"];
  });
  expect(refused).toHaveLength(1);
  const broken = replaceDocuments(output, release, async (folder) => {
    await put(folder, "items/lamp.json", '"new lamp"');
    throw new Error("The capture is of another build.");
  });
  expect(broken).rejects.toThrow("another build");
  await broken.catch(() => undefined);
  // The next publication would never take it away again.
  const strange = replaceDocuments(output, release, async (folder) => {
    await put(folder, "notes.json", "{}");
    return [];
  });
  expect(strange).rejects.toThrow("notes.json");
  await strange.catch(() => undefined);
  expect(await held()).toEqual(before);
  expect(await Bun.file(join(output, "release.json")).json()).toBe("old");
  expect(await readdir(above)).toEqual(["site"]);
});

test("the first publication makes its folder", async () => {
  await rm(output, { recursive: true });
  await replaceDocuments(output, release, async (folder) => {
    await put(folder, "map.json", "{}");
    return [];
  });
  expect(await held()).toEqual(["map.json", "release.json"]);
});
