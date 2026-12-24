import { describe, expect, test } from "bun:test";
import {
  buildRefusal,
  fingerprint,
  PUBLIC_BUILDS,
  publicRefusal,
  refusalFor,
} from "../../src/snapshot/identity.ts";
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

describe("publicRefusal", () => {
  const allowed = [build];

  test("allows a build on the list and refuses one that differs in anything", () => {
    expect(publicRefusal(build, allowed)).toBeNull();
    expect(publicRefusal({ ...build, productName: "Other" }, allowed)).toContain("product");
    expect(publicRefusal({ ...build, gameVersion: "0.9" }, allowed)).toContain("version 0.9");
    const other = { ...build, gameAssemblySha256: "cc", compiledAgainstSha256: "cc" };
    expect(publicRefusal(other, allowed)).toContain("assembly cc");
    expect(publicRefusal({ ...build, compiledAgainstSha256: "cc" }, allowed)).toContain("compiled");
  });

  test("a build that may be exported isn't public for that reason", () => {
    expect(publicRefusal(build)).toContain("public builds");
  });
});

test("buildRefusal accepts every public build and no build that nobody recorded", () => {
  for (const known of PUBLIC_BUILDS) {
    const running = { ...known, compiledAgainstSha256: known.gameAssemblySha256 };
    expect(buildRefusal(running)).toBeNull();
    expect(buildRefusal({ ...running, gameVersion: "9" })).toContain("version 9");
  }
  expect(buildRefusal(build)).toContain("not the accepted build");
});
