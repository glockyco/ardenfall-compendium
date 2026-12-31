// Who pays the most for an item. A player walks to the merchant whom the page names.
import { expect, mock, test } from "bun:test";
import type { Version } from "../../pipeline/src/publish/document.ts";
import { textOf } from "../src/lib/full/links.ts";

const merchant = (name: string, takesStolen = false) => ({
  kind: "person" as const,
  name,
  address: name.toLowerCase(),
  buys: { money: 100, share: 30, otherShare: 10, takesStolen },
});
const people = new Map<string, ReturnType<typeof merchant>>();
mock.module("../src/lib/full/documents.server.ts", () => ({ people }));
mock.module("../src/lib/full/cast.server.ts", () => ({ castUrl: () => undefined }));

/** What a page says of the prices when these merchants trade and those with these names deal in the item. */
async function told(all: ReturnType<typeof merchant>[], dealers: string[], illegal = false) {
  people.clear();
  for (const one of all) people.set(one.address, one);
  // The module sorts the merchants once while it loads.
  const { offerOf } = (await import(`../src/lib/full/selling.server.ts?${Math.random()}`)) as typeof import("../src/lib/full/selling.server.ts"); // prettier-ignore
  const version = {
    facts: { value: 100, questItem: false, illegal },
    dealers: all.filter(({ name }) => dealers.includes(name)),
    sources: [{ conditions: [] }],
  } as unknown as Version;
  return offerOf("Clothing", version)!.best.map(textOf).join(" ");
}

test("only whoever pays more than another merchant pays the most", async () => {
  const [ann, bo, cid] = [merchant("Ann"), merchant("Bo"), merchant("Cid", true)];
  const some = await told([ann, bo, cid], ["Bo"]);
  expect(some).toMatch(/\bBo\b.*\bmost\b/);
  expect(some).not.toMatch(/Ann|Cid/);
  for (const same of [await told([ann, bo], []), await told([ann, bo], ["Ann", "Bo"])]) {
    expect(same).toMatch(/Ann.*Bo/);
    expect(same).not.toMatch(/\bmost\b/);
  }
  // Nobody else takes it, so there is no one who pays less.
  const illegal = await told([ann, bo, cid], ["Cid"], true);
  expect(illegal).toContain("Cid");
  expect(illegal).not.toMatch(/\bmost\b/);
});

test("many merchants with the same price stand as a group and not by name", async () => {
  const all = ["Ann", "Bo", "Cid", "Dee", "Eve"].map((name) => merchant(name));
  expect(await told(all, [])).toMatch(/^Every merchant pays\b/);
  expect(await told(all, ["Ann", "Bo", "Cid", "Dee"])).toMatch(/^Most merchants pay\b/);
});
