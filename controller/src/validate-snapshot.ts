import { stat } from "node:fs/promises";
import { join } from "node:path";
import { gapIssues } from "../../contract/gaps";
import { readDemoValues } from "../../pipeline/src/demo/values";
import {
  readMembers,
  SNAPSHOT_MEMBERS,
  SnapshotError,
  validateMember,
} from "../../pipeline/src/snapshot/load";
import { isRecord } from "./values";

/** The released Demo writes the folder `demo` as well. This goes together with `mod/demo` when the full game is out. */
const DEMO_PRODUCT = "Ardenfall Demo 2025";

/**
 * Checks the files of a finished export against the contract: every member is there, each has the shape of
 * the schema and each image has its file. Whether the content is right is for the release checks.
 */
export async function validateSnapshot(folder: string): Promise<void> {
  const { members, unknownFiles } = await readMembers(folder);
  const issues = unknownFiles.map((file) => `${file}: the contract has no such member`);
  for (const member of SNAPSHOT_MEMBERS) {
    if (members.has(member)) issues.push(...validateMember(member, members.get(member)));
    else issues.push(`${member}.json is missing`);
  }
  const build = members.get("build");
  if (isRecord(build) && build.productName === DEMO_PRODUCT)
    issues.push(...(await readDemoValues(folder)).issues);
  if (issues.length === 0) {
    issues.push(...gapIssues(members));
    for (const image of members.get("images") as unknown[]) {
      if (!isRecord(image)) continue;
      const file = await stat(join(folder, String(image.path))).catch(() => null);
      if (!file?.isFile()) issues.push(`${String(image.path)} is missing`);
    }
  }
  if (issues.length > 0) throw new SnapshotError(issues);
}
