import { copyFile, mkdir, readdir, rm, stat, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";

export interface DeployOptions {
  hotReplOutDir: string;
  ardenfallModOutDir: string;
  pluginsDir: string;
  bindHost?: string;
  allowRemoteRepl?: boolean;
  port?: number;
}

export interface DeployResult {
  copied: string[];
}

const REQUIRED_HOTREPL_DLLS = ["HotRepl.BepInEx.dll", "HotRepl.Core.dll", "mcs.dll"];
/** The mod and the assemblies of this repository that it needs at run time. */
const ARDENFALL_DLLS = ["ArdenfallCompendium.dll", "ArdenfallCompendium.Contract.dll"];

export async function deployPlugins(options: DeployOptions): Promise<DeployResult> {
  await requireLoader(options.pluginsDir);
  await removeObsoletePlugins(options.pluginsDir);

  for (const name of REQUIRED_HOTREPL_DLLS) await requireFile(join(options.hotReplOutDir, name));
  const hotReplSources = await hotReplDllSources(options.hotReplOutDir, options.pluginsDir);
  const jsonSource = hotReplSources.find((entry) => entry.name === "Newtonsoft.Json.dll");
  const sources = [
    ...hotReplSources,
    ...(jsonSource
      ? [
          {
            ...jsonSource,
            target: join(options.pluginsDir, "ArdenfallCompendium", jsonSource.name),
          },
          { ...jsonSource, target: join(dirname(options.pluginsDir), "core", jsonSource.name) },
        ]
      : []),
    ...ARDENFALL_DLLS.map((name) => ({
      name,
      source: join(options.ardenfallModOutDir, name),
      target: join(options.pluginsDir, "ArdenfallCompendium", name),
    })),
  ];

  for (const entry of sources) await requireFile(entry.source);

  for (const entry of sources) {
    await mkdir(dirname(entry.target), { recursive: true });
    await copyFile(entry.source, entry.target);
  }
  await writeHotReplConfig(options);

  return { copied: sources.map((entry) => entry.name) };
}

const OWN_FOLDERS = ["ArdenfallCompendium", "HotRepl"];
const HOTREPL_CONFIG = "hotrepl.bepinex.cfg";

/**
 * Takes out what `deployPlugins` puts in, so that a normal start of the game doesn't load it. The JSON library in
 * the loader's folder stays while another plugin is there, because that one may use it.
 */
export async function removePlugins(pluginsDir: string): Promise<{ left: string[] }> {
  await requireLoader(pluginsDir);
  for (const name of OWN_FOLDERS)
    await rm(join(pluginsDir, name), { recursive: true, force: true });
  const loader = dirname(pluginsDir);
  await rm(join(loader, "config", HOTREPL_CONFIG), { force: true });
  const left = await readdir(pluginsDir);
  if (left.length === 0) await rm(join(loader, "core", "Newtonsoft.Json.dll"), { force: true });
  return { left };
}

/**
 * A plugins directory only means something when the loader that reads it exists.
 * Copying into a game without BepInEx creates the whole tree, starts the game
 * normally, loads nothing, and surfaces later as a HotRepl connection failure
 * rather than as the missing loader it is.
 */
async function requireLoader(pluginsDir: string): Promise<void> {
  const preloader = join(dirname(pluginsDir), "core", "BepInEx.Preloader.dll");
  try {
    const info = await stat(preloader);
    if (info.isFile()) return;
  } catch {
    // Fall through to the same error as a non-file entry.
  }
  throw new Error(
    `BepInEx is not installed: ${preloader} is missing. Run \`bun run bepinex:install\` first.`,
  );
}

async function removeObsoletePlugins(pluginsDir: string): Promise<void> {
  await rm(join(pluginsDir, "ArdenfallArchives"), { recursive: true, force: true });
}

async function hotReplDllSources(hotReplOutDir: string, pluginsDir: string) {
  const entries = await readdir(hotReplOutDir);
  return entries
    .filter((name) => name.endsWith(".dll"))
    .map((name) => ({
      name,
      source: join(hotReplOutDir, name),
      target: join(pluginsDir, "HotRepl", name),
    }));
}

async function requireFile(path: string): Promise<void> {
  try {
    const info = await stat(path);
    if (!info.isFile()) throw new Error(`Missing deploy source: ${path}`);
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("Missing deploy source:")) throw error;
    throw new Error(`Missing deploy source: ${path}`, { cause: error });
  }
}

const DEFAULT_HOTREPL_PORT = 18590;
const SAFE_HOTREPL_BIND_HOSTS = new Set(["127.0.0.1", "::1", "localhost"]);
const REMOTE_REPL_WARNING =
  "WARNING: HotRepl has no authentication, so this non-loopback bind grants arbitrary code execution as the desktop user to any host that can reach the port. HOTREPL_BIND_HOST=127.0.0.1 is the safe loopback value.";

async function writeHotReplConfig(options: DeployOptions): Promise<void> {
  if (options.bindHost === undefined) return;
  if (!SAFE_HOTREPL_BIND_HOSTS.has(options.bindHost)) {
    if (!options.allowRemoteRepl) {
      throw new Error(
        "HotRepl has no authentication, so a non-loopback bind grants arbitrary code execution as the desktop user to any host that can reach the port. Set HOTREPL_BIND_HOST=127.0.0.1 for a loopback-only bind, or pass --allow-remote-repl for intentional remote access.",
      );
    }
    process.stdout.write(`${REMOTE_REPL_WARNING}\n`);
  }
  const configDir = join(dirname(options.pluginsDir), "config");
  await mkdir(configDir, { recursive: true });
  await writeFile(
    join(configDir, HOTREPL_CONFIG),
    `[Server]
Port = ${options.port ?? DEFAULT_HOTREPL_PORT}
BindHost = ${options.bindHost}
`,
  );
}

function parseArgs(args: string[]): DeployOptions {
  const values = new Map<string, string>();
  let allowRemoteRepl = false;
  for (let i = 0; i < args.length;) {
    const key = args[i];
    if (key === "--allow-remote-repl") {
      allowRemoteRepl = true;
      i += 1;
      continue;
    }
    const value = args[i + 1];
    if (!key?.startsWith("--") || value === undefined)
      throw new Error(`Invalid argument near ${key ?? "<end>"}`);
    values.set(key, value);
    i += 2;
  }

  const hotReplOutDir = values.get("--hotrepl-out");
  const ardenfallModOutDir = values.get("--mod-out");
  const pluginsDir = values.get("--plugins");
  const bindHost = values.get("--bind-host");
  const rawPort = values.get("--port");
  if (!hotReplOutDir) throw new Error("--hotrepl-out is required");
  if (!ardenfallModOutDir) throw new Error("--mod-out is required");
  if (!pluginsDir) throw new Error("--plugins is required");
  const options: DeployOptions = { hotReplOutDir, ardenfallModOutDir, pluginsDir, allowRemoteRepl };
  if (bindHost !== undefined) options.bindHost = bindHost;
  if (rawPort !== undefined) {
    const port = Number(rawPort);
    if (!Number.isInteger(port) || port < 1 || port > 65535)
      throw new Error(`--port must be an integer in 1-65535, got '${rawPort}'`);
    options.port = port;
  }
  return options;
}

if (import.meta.main) {
  deployPlugins(parseArgs(Bun.argv.slice(2)))
    .then((result) => {
      process.stdout.write(`${JSON.stringify({ status: "deployed", ...result })}\n`);
    })
    .catch((error: unknown) => {
      console.error(error instanceof Error ? error.message : String(error));
      process.exit(1);
    });
}
