import { parseArgs } from "node:util";
import { type OpenedExport, openExport } from "./open.ts";
import { checkAnswers } from "./snapshot/answers.ts";
import { checkCarried } from "./snapshot/carried.ts";
import { type Baseline, compareSnapshots, readBaseline } from "./snapshot/compare.ts";
import { type Finding, judge, subjectHash, type Verdict } from "./snapshot/findings.ts";
import { buildRefusal } from "./snapshot/identity.ts";
import { SnapshotError } from "./snapshot/load.ts";
import { checkProblems } from "./snapshot/problems.ts";

const USAGE = `usage: bun run pipeline/src/check.ts <snapshot folder> (--previous <folder> | --first)

  --previous  the last accepted snapshot to compare with
  --first     there is no accepted snapshot yet`;

/**
 * Runs every gate over an export, apart from the check of its build. The last snapshot is read as it was
 * written, so the comparison needs the rows as the mod exported them.
 */
export function checkSnapshot(
  { exported, ruled, accepted }: OpenedExport,
  previous: Baseline | null,
): Verdict {
  return judge(
    [
      ...checkProblems(ruled.snapshot),
      ...compareSnapshots(exported, previous),
      ...checkAnswers(ruled),
      ...checkCarried(ruled),
    ],
    accepted,
  );
}

export function passes(verdict: Verdict): boolean {
  return verdict.unexplained.length === 0 && verdict.stale.length === 0;
}

/** Why nobody may read this export as pages, with what the check found. Null for one that passes. */
export function uncheckedRefusal(opened: OpenedExport): string | null {
  const verdict = checkSnapshot(opened, null);
  return passes(verdict) ? null : `${report(verdict)}\nThis export doesn't pass its check.`;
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
  const opened = await openExport(folder);
  const refusal = buildRefusal(opened.exported.build);
  const previous = values.previous === undefined ? null : await readBaseline(values.previous);
  const verdict = checkSnapshot(opened, previous);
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
