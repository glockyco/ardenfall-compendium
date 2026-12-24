import { parseArgs } from "node:util";
import type { Snapshot } from "../../contract/generated/snapshot.ts";
import { isDemo, withDemoRules } from "./demo/export.ts";
import { ACCEPTED_IN_DEMO, loadDemoValues } from "./demo/values.ts";
import { checkAnswers } from "./snapshot/answers.ts";
import { checkCarried } from "./snapshot/carried.ts";
import { type Baseline, compareSnapshots, readBaseline } from "./snapshot/compare.ts";
import {
  ACCEPTED_FINDINGS,
  type AcceptedFinding,
  type Finding,
  judge,
  subjectHash,
  type Verdict,
} from "./snapshot/findings.ts";
import { buildRefusal } from "./snapshot/identity.ts";
import { type LoadedSnapshot, loadSnapshot, SnapshotError } from "./snapshot/load.ts";
import { checkProblems } from "./snapshot/problems.ts";

const USAGE = `usage: bun run pipeline/src/check.ts <snapshot folder> (--previous <folder> | --first)

  --previous  the last accepted snapshot to compare with
  --first     there is no accepted snapshot yet`;

/**
 * Runs every gate over a loaded snapshot, apart from the check of its build. The last snapshot is read as it
 * was written, so the comparison needs the rows as the mod exported them.
 */
export function checkSnapshot(
  exported: Snapshot,
  loaded: LoadedSnapshot,
  previous: Baseline | null,
  accepted: readonly AcceptedFinding[],
): Verdict {
  return judge(
    [
      ...checkProblems(loaded.snapshot),
      ...compareSnapshots(exported, previous),
      ...checkAnswers(loaded),
      ...checkCarried(loaded),
    ],
    accepted,
  );
}

export function passes(verdict: Verdict): boolean {
  return verdict.unexplained.length === 0 && verdict.stale.length === 0;
}

/** The findings by rule, each with the hash that `accepted.json` needs to accept it. */
export function report(verdict: Verdict): string {
  const byRule = new Map<string, Finding[]>();
  for (const finding of verdict.unexplained) {
    const group = byRule.get(finding.rule);
    if (group === undefined) byRule.set(finding.rule, [finding]);
    else group.push(finding);
  }
  const lines: string[] = [];
  for (const [rule, findings] of byRule) {
    lines.push(`${rule} (${findings.length})`);
    for (const finding of findings) lines.push(`  ${subjectHash(finding)}  ${finding.message}`);
  }
  if (verdict.stale.length > 0) {
    lines.push("Reasons to remove or repair in accepted.json");
    for (const stale of verdict.stale) lines.push(`  ${stale}`);
  }
  lines.push(
    `${verdict.unexplained.length} unexplained findings, ${verdict.explained} explained, ` +
      `${verdict.stale.length} stale reasons`,
  );
  return lines.join("\n");
}

async function main(): Promise<number> {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { previous: { type: "string" }, first: { type: "boolean" } },
  });
  const [folder, ...rest] = positionals;
  // Leaving out the comparison has to be a decision, because it switches most of a gate off.
  if (
    folder === undefined ||
    rest.length > 0 ||
    (values.previous !== undefined) === (values.first === true)
  ) {
    console.error(USAGE);
    return 2;
  }
  const loaded = await loadSnapshot(folder);
  const refusal = buildRefusal(loaded.snapshot.build);
  const previous = values.previous === undefined ? null : await readBaseline(values.previous);
  const isOfDemo = isDemo(loaded.snapshot.build);
  if (isOfDemo) await loadDemoValues(folder, loaded);
  const accepted = isOfDemo ? ACCEPTED_IN_DEMO : ACCEPTED_FINDINGS;
  const verdict = checkSnapshot(
    loaded.snapshot,
    isOfDemo ? withDemoRules(loaded) : loaded,
    previous,
    accepted,
  );
  if (refusal !== null) process.stdout.write(`${refusal}\n`);
  process.stdout.write(`${report(verdict)}\n`);
  return refusal === null && passes(verdict) ? 0 : 1;
}

if (import.meta.main) {
  try {
    process.exitCode = await main();
  } catch (error) {
    console.error(error instanceof SnapshotError ? error.message : error);
    process.exitCode = 1;
  }
}
