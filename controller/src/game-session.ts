import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { buildRefusal, type BuildIdentity } from "../../pipeline/src/snapshot/identity";
import {
  ControlCommandError,
  CONTROLLER_TIMEOUTS,
  type CommandResult,
  type ControllerClient,
} from "./control-types";
import { isRecord, requireString } from "./values";

/** Plugin assembly the deploy step copies into the game's plugin directory. */
export const DEPLOYED_PLUGIN = join("ArdenfallCompendium", "ArdenfallCompendium.dll");

/** The two states the mod works in, as `compendium.preflight` names them. */
export type GameState = "menu" | "world";

export interface WaitOptions {
  /** The folder the deploy step writes, so that the running plugin can be compared with it. */
  pluginsDir: string;
  /** Decides whether a build may be used. Null when it may. */
  refusal?: typeof buildRefusal;
  timeoutMs?: number;
  pollIntervalMs?: number;
}

/**
 * Waits until the game is in a state and proves on the way that the right game and mod answer.
 *
 * The world is reached with the menu's own Continue button, so it needs a save. Gives the build that runs.
 */
export async function waitForGame(
  client: ControllerClient,
  state: GameState,
  options: WaitOptions,
): Promise<BuildIdentity> {
  const pollIntervalMs = options.pollIntervalMs ?? CONTROLLER_TIMEOUTS.retryIntervalMs;
  const deadline = Date.now() + (options.timeoutMs ?? CONTROLLER_TIMEOUTS.waitForGameMs);
  for (;;) {
    const { output } = await call(client, "compendium.preflight");
    const build = await assertIdentity(output, options);
    const failures = failedChecks(output[state], state);
    if (failures.size === 0) return build;

    // Only a restart brings back a world that no save has touched.
    const touched = failures.get("untouchedWorld");
    if (touched !== undefined) throw new Error(touched);
    let reason = [...failures].map(([name, why]) => `${name}: ${why}`).join("; ");
    if (state === "world") {
      try {
        await call(client, "compendium.continueFromMenu");
      } catch (error) {
        // The button appears after the intro and is gone while the world loads.
        if (!hasCode(error, "continueButtonMissing")) throw error;
        reason = `${reason}; ${error.message}`;
      }
    }

    if (Date.now() > deadline) throw new Error(`Timed out waiting for the ${state}: ${reason}`);
    if (pollIntervalMs > 0) await Bun.sleep(pollIntervalMs);
  }
}

export function hasCode(error: unknown, code: string): error is ControlCommandError {
  return error instanceof ControlCommandError && error.error.code === code;
}

function call(client: ControllerClient, name: string): Promise<CommandResult> {
  return client.call(name, {}, { timeoutMs: CONTROLLER_TIMEOUTS.commandMs });
}

/** Fails unless the accepted build of the right game runs the plugin that was deployed last. */
async function assertIdentity(
  preflight: Record<string, unknown>,
  options: WaitOptions,
): Promise<BuildIdentity> {
  const field = (name: string) => requireString(preflight[name], `compendium.preflight ${name}`);
  const build = {
    productName: field("productName"),
    gameVersion: field("gameVersion"),
    gameAssemblySha256: field("gameAssemblySha256"),
    compiledAgainstSha256: field("compiledAgainstSha256"),
  };
  const refusal = (options.refusal ?? buildRefusal)(build);
  if (refusal !== null) throw new Error(`This game cannot be exported. ${refusal}`);

  const running = field("pluginSha256");
  const deployed = await deployedPluginSha256(options.pluginsDir);
  if (running !== deployed) {
    throw new Error(
      `The game does not run the deployed plugin. ${field("pluginPath")} has sha256 ${running}, ` +
        `modified ${field("pluginModifiedAt")}, and the deployed one has ${deployed}. ` +
        "Restart the game after `bun run hotrepl:setup`.",
    );
  }
  return build;
}

/** The game names a Windows path for the same file, so the contents are compared. */
async function deployedPluginSha256(pluginsDir: string): Promise<string> {
  const path = join(pluginsDir, DEPLOYED_PLUGIN);
  let bytes: Uint8Array;
  try {
    bytes = await readFile(path);
  } catch (error) {
    throw new Error(
      `Cannot read the deployed plugin at ${path}. Run \`bun run hotrepl:setup\` to deploy it.`,
      { cause: error },
    );
  }
  return new Bun.CryptoHasher("sha256").update(bytes).digest("hex");
}

function failedChecks(readiness: unknown, state: GameState): Map<string, string> {
  if (!isRecord(readiness) || !Array.isArray(readiness.checks) || readiness.checks.length === 0)
    throw new Error(`compendium.preflight reports no checks for the ${state}.`);
  const failures = new Map<string, string>();
  for (const check of readiness.checks as unknown[]) {
    if (!isRecord(check)) throw new Error("compendium.preflight reports a malformed check.");
    if (check.ok !== true) failures.set(String(check.name), String(check.reason));
  }
  return failures;
}
