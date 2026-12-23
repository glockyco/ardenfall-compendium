import { describe, expect, test } from "bun:test";
import { buildRefusal, fingerprint, refusalFor } from "../../src/snapshot/identity.ts";
import { snapshotOf } from "./support.ts";

const { build } = snapshotOf({});
const accepted = fingerprint(build);

describe("refusalFor", () => {
  test("accepts the recorded build, whatever the case of its hashes", () => {
    expect(refusalFor({ ...build, gameAssemblySha256: "AA" }, accepted)).toBeNull();
  });

  test("refuses another product, another version and another assembly", () => {
    expect(refusalFor({ ...build, productName: "Other" }, accepted)).toContain("product");
    expect(refusalFor({ ...build, gameVersion: "0.9" }, accepted)).toContain("0.9");
    const other = { ...build, gameAssemblySha256: "cc", compiledAgainstSha256: "cc" };
    expect(refusalFor(other, accepted)).toContain("not the accepted build");
  });

  test("refuses a mod compiled against another assembly", () => {
    expect(refusalFor({ ...build, compiledAgainstSha256: "cc" }, accepted)).toContain("compiled");
  });
});

test("buildRefusal refuses a build that is not the recorded one", () => {
  expect(buildRefusal(build)).toContain("not the accepted build");
});
