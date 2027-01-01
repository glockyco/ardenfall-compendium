import { expect, test } from "bun:test";
import { buildRefusal, fingerprint } from "../../src/snapshot/identity.ts";
import { snapshotOf } from "./support.ts";

const { build } = snapshotOf({});
const accepted = fingerprint(build);

test("only the recorded build may be exported, whatever the case of its hashes", () => {
  expect(buildRefusal({ ...build, gameAssemblySha256: "AA" }, accepted)).toBeNull();
  const other = { ...build, gameAssemblySha256: "cc", compiledAgainstSha256: "cc" };
  for (const strange of [
    { ...build, productName: "Other" },
    { ...build, gameVersion: "0.9" },
    other,
  ])
    expect(buildRefusal(strange, accepted)).toContain(fingerprint(strange));
});

test("a mod compiled against another assembly may not export", () => {
  expect(buildRefusal({ ...build, compiledAgainstSha256: "cc" }, accepted)).toContain("compiled");
});
