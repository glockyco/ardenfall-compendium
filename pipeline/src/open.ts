import type { Snapshot } from "../../contract/generated/snapshot.ts";
import { isDemo, withDemoRules, withDemoValues } from "./demo/export.ts";
import { ACCEPTED_IN_DEMO, loadDemoValues } from "./demo/values.ts";
import { ACCEPTED_FINDINGS, type AcceptedFinding } from "./snapshot/findings.ts";
import { type LoadedSnapshot, loadSnapshot } from "./snapshot/load.ts";

/** An export of either game, at each stage that something asks for. */
export interface OpenedExport {
  /** As the mod wrote it. */
  readonly exported: Snapshot;
  /** With the rules of its game. */
  readonly ruled: LoadedSnapshot;
  /** With all that the game decides by itself, so that everything after it reads both games alike. */
  readonly loaded: LoadedSnapshot;
  /** What the check finds in it and what has a reason. */
  readonly accepted: readonly AcceptedFinding[];
}

export async function openExport(folder: string): Promise<OpenedExport> {
  const loaded = await loadSnapshot(folder);
  const exported = loaded.snapshot;
  if (!isDemo(exported.build))
    return { exported, ruled: loaded, loaded, accepted: ACCEPTED_FINDINGS };
  const ruled = withDemoRules(loaded);
  const values = await loadDemoValues(folder, loaded);
  return {
    exported,
    ruled,
    loaded: withDemoValues(ruled, values),
    accepted: ACCEPTED_IN_DEMO,
  };
}
