import { isDemo, withDemoRules, withDemoValues } from "./demo/export.ts";
import { loadDemoValues } from "./demo/values.ts";
import { type LoadedSnapshot, loadSnapshot } from "./snapshot/load.ts";

/** Opens the export of either game, so that everything after it reads both alike. */
export async function openExport(folder: string): Promise<LoadedSnapshot> {
  const loaded = await loadSnapshot(folder);
  return isDemo(loaded.snapshot.build)
    ? withDemoValues(withDemoRules(loaded), await loadDemoValues(folder, loaded))
    : loaded;
}
