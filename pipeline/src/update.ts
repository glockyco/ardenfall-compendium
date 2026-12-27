import { parseArgs } from "node:util";
import { passes, report } from "./check.ts";
import { openExport } from "./open.ts";
import { playsOf } from "./reach/plays.ts";
import { judge } from "./snapshot/findings.ts";
import { SnapshotError } from "./snapshot/load.ts";
import { readDecisions } from "./update/decisions.ts";
import { compareExports } from "./update/compare.ts";

const USAGE = `usage: bun run pipeline/src/update.ts <snapshot folder> --previous <folder> --plays <folder> --decisions <file>

  --previous   the last accepted snapshot
  --plays      the play records of this game
  --decisions  what was decided about this update, in the format of accepted.json`;

async function main(): Promise<number> {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      previous: { type: "string" },
      plays: { type: "string" },
      decisions: { type: "string" },
    },
  });
  const [folder, ...rest] = positionals;
  const { previous, plays, decisions } = values;
  if (
    folder === undefined ||
    rest.length > 0 ||
    previous === undefined ||
    plays === undefined ||
    decisions === undefined
  ) {
    console.error(USAGE);
    return 2;
  }
  const decided = await readDecisions(decisions);
  const { loaded } = await openExport(folder);
  const findings = compareExports(
    (await openExport(previous)).loaded,
    loaded,
    await playsOf(loaded.snapshot.build.productName, plays),
  );
  const verdict = judge(findings, decided);
  process.stdout.write(`${report(verdict)}\n`);
  return passes(verdict) ? 0 : 1;
}

try {
  process.exitCode = await main();
} catch (error) {
  console.error(error instanceof SnapshotError ? error.message : error);
  process.exitCode = 1;
}
