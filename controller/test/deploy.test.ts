import { mkdir, mkdtemp, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { afterEach, describe, expect, it, spyOn } from "bun:test";
import { deployPlugins, removePlugins } from "../src/deploy";

describe("deployPlugins", () => {
  const roots: string[] = [];
  afterEach(async () => {
    await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
  });

  /** A game directory, with the BepInEx loader unless a test takes it away, beside two built mods. */
  const prepare = async ({ hasLoader = true, hasMods = true } = {}) => {
    const root = await mkdtemp(join(tmpdir(), "ardenfall-deploy-"));
    roots.push(root);
    const put = async (folder: string, ...names: string[]) => {
      await mkdir(join(root, folder), { recursive: true });
      for (const name of names) await writeFile(join(root, folder, name), name);
    };
    if (hasLoader) await put("BepInEx/core", "BepInEx.Preloader.dll");
    if (hasMods) {
      await put("hotrepl", "HotRepl.BepInEx.dll", "HotRepl.Core.dll", "mcs.dll", "Newtonsoft.Json.dll"); // prettier-ignore
      await put("mod", "ArdenfallCompendium.dll", "ArdenfallCompendium.Contract.dll");
    }
    return {
      plugins: join(root, "BepInEx", "plugins"),
      json: join(root, "BepInEx", "core", "Newtonsoft.Json.dll"),
      config: join(root, "BepInEx", "config", "hotrepl.bepinex.cfg"),
      options: {
        hotReplOutDir: join(root, "hotrepl"),
        ardenfallModOutDir: join(root, "mod"),
        pluginsDir: join(root, "BepInEx", "plugins"),
        bindHost: "127.0.0.1",
        port: 18591,
      },
    };
  };

  it("puts in both mods with the address of HotRepl, and takes all of it out again", async () => {
    const { plugins, json, config, options } = await prepare();
    await deployPlugins(options);
    const [compendium, hotrepl] = [join(plugins, "ArdenfallCompendium"), join(plugins, "HotRepl")];
    expect(await readdir(compendium)).toContain("ArdenfallCompendium.Contract.dll");
    expect(await readFile(join(compendium, "ArdenfallCompendium.dll"), "utf8")).toBe("ArdenfallCompendium.dll"); // prettier-ignore
    expect(await readdir(hotrepl)).toEqual(expect.arrayContaining(["HotRepl.BepInEx.dll", "HotRepl.Core.dll", "mcs.dll"])); // prettier-ignore
    const written = await readFile(config, "utf8");
    expect(written).toContain("BindHost = 127.0.0.1");
    expect(written).toContain("Port = 18591");

    expect(await removePlugins(plugins)).toEqual({ left: [] });
    expect(await readdir(plugins)).toEqual([]);
    expect(await readdir(join(plugins, "..", "config"))).toEqual([]);
    await expect(stat(json)).rejects.toThrow();
    await expect(stat(join(plugins, "..", "core", "BepInEx.Preloader.dll"))).resolves.toBeDefined();
  });

  it("leaves another plugin and the library that it may need", async () => {
    const { plugins, json, options } = await prepare();
    await deployPlugins(options);
    await writeFile(join(plugins, "Other.dll"), "other");
    expect(await removePlugins(plugins)).toEqual({ left: ["Other.dll"] });
    await expect(stat(json)).resolves.toBeDefined();
  });

  it("opens HotRepl to other hosts only when asked to, and warns", async () => {
    const { config, options } = await prepare();
    const open = { ...options, bindHost: "0.0.0.0" };
    await expect(deployPlugins(open)).rejects.toThrow("--allow-remote-repl");
    await expect(stat(config)).rejects.toThrow();

    const write = spyOn(process.stdout, "write").mockReturnValue(true);
    try {
      await deployPlugins({ ...open, allowRemoteRepl: true });
      expect(write.mock.calls.join("")).toContain("WARNING: HotRepl has no authentication");
    } finally {
      write.mockRestore();
    }
    expect(await readFile(config, "utf8")).toContain("BindHost = 0.0.0.0");
  });

  it("refuses a game that has no BepInEx loader, and writes nothing", async () => {
    const { plugins, options } = await prepare({ hasLoader: false });
    await expect(deployPlugins(options)).rejects.toThrow(/BepInEx is not installed/);
    await expect(stat(plugins)).rejects.toThrow();
  });

  it("refuses when a mod isn't built", async () => {
    const { options } = await prepare({ hasMods: false });
    await expect(deployPlugins(options)).rejects.toThrow(/Missing deploy source/);
  });
});
