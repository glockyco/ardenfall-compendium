import { afterEach, describe, expect, it } from "bun:test";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  captureMap,
  exportSnapshot,
  type CaptureOptions,
  type ExportOptions,
} from "../src/export-orchestrator";
import { deployedPlugin, Disk, FakeGame } from "./fake-game";

const PLUGIN = await deployedPlugin();
const READS_AND_WALK = [
  "export.begin",
  "export.plan",
  "export.read items",
  "export.read dialogues",
  "export.walk",
  "export.walk",
  "export.walk",
  "export.read recipes",
  "export.crossings",
  "export.crossings",
  "export.crossings",
  "export.finish",
];

function options(game: FakeGame, changes: Partial<ExportOptions> = {}): ExportOptions {
  return {
    client: game,
    url: "ws://127.0.0.1:18590",
    listHotReplProcesses: async () => [{ pid: 101, name: "ardenfall" }],
    pluginsDir: PLUGIN.pluginsDir,
    outputBaseDir: "/tmp/out",
    refusal: () => null,
    validate: async () => undefined,
    pollIntervalMs: 0,
    timeoutMs: 1_000,
    ...changes,
  };
}

function game(disk?: Disk): FakeGame {
  return new FakeGame(PLUGIN.sha256, disk);
}

describe("exportSnapshot", () => {
  it("reads, walks, reads the rest and publishes, all in the menu", async () => {
    const running = game();
    running.state = "booting";

    const result = await exportSnapshot(options(running));

    expect(running.steps).toEqual([...READS_AND_WALK, "game.quit"]);
    expect(result).toEqual({ runId: "run-1", publishedDir: "/snapshots/1.0-run-1" });
  });

  it.each([true, false])(
    "warns when the game no longer cleans up its memory: %p",
    async (stopped) => {
      const running = game();
      running.memory = stopped ? { managed: 900, collectorStopped: true } : { managed: 900 };
      const warned: unknown[] = [];

      await exportSnapshot(
        options(running, {
          log: ({ phase, status }) => status === "warning" && warned.push(phase),
        }),
      );

      expect(warned).toEqual(stopped ? ["export.memory", "export.memory", "export.memory"] : []);
    },
  );

  it("leaves the game running when asked", async () => {
    const running = game();
    await exportSnapshot(options(running, { noQuit: true }));
    expect(running.steps).toEqual(READS_AND_WALK);
  });

  it("discards the run and publishes nothing when a step fails", async () => {
    const running = game();
    running.failures.set("export.read dialogues", new Error("broken reader"));

    await expect(exportSnapshot(options(running))).rejects.toThrow("broken reader");

    expect(running.steps.slice(-2)).toEqual(["export.discard", "game.quit"]);
    expect(running.disk).toEqual(new Disk());
  });

  it("does not publish an export that the mod finds incomplete", async () => {
    const running = game();
    // A plan that reports no cells left while all are missing.
    const plan = running.call.bind(running);
    running.call = async (name, args) => {
      const result = await plan(name, args);
      return name === "export.plan"
        ? { ...result, output: { ...result.output, pendingCells: 0 } }
        : result;
    };

    await expect(exportSnapshot(options(running))).rejects.toThrow("exportIncomplete");

    expect(running.disk).toEqual(new Disk());
  });

  it("moves a snapshot that breaks the contract out of the published folder", async () => {
    const base = await mkdtemp(join(tmpdir(), "export-"));
    const running = game();
    running.publishedDir = join(base, "snapshots", "1.0-run-1");
    await mkdir(running.publishedDir, { recursive: true });

    await expect(
      exportSnapshot(
        options(running, { validate: () => Promise.reject(new Error("items/0: wrong type")) }),
      ),
    ).rejects.toThrow("items/0: wrong type");

    expect(existsSync(running.publishedDir)).toBe(false);
    expect(existsSync(join(base, "rejected", "1.0-run-1"))).toBe(true);
  });

  describe("the test of the crossings", () => {
    const trial = { cell: "cell_one", near: [1, 2, 3] } as const;

    it("tries one cell before the walk and goes on with the others", async () => {
      const running = game();
      await exportSnapshot(options(running, { trial }));
      expect(running.steps.indexOf("export.crossings")).toBe(
        running.steps.indexOf("export.walk") - 1,
      );
      expect(running.disk.published).toHaveLength(1);
    });

    it.each([
      { clear: 0, blocked: 1 },
      { clear: 2, blocked: 0 },
    ])("ends the export at once when the trial finds %j", async (found) => {
      const running = game();
      running.found = found;
      await expect(exportSnapshot(options(running, { trial }))).rejects.toThrow(
        "needs some of both",
      );
      expect(running.steps).not.toContain("export.walk");
      expect(running.steps.slice(-2)).toEqual(["export.discard", "game.quit"]);
    });

    it("publishes the rest when it fails and lets the next export repeat only the test", async () => {
      const disk = new Disk();
      const first = game(disk);
      first.failures.set("export.crossings", new Error("broken test"));
      await expect(exportSnapshot(options(first))).rejects.toThrow("/snapshots/partial");
      expect(first.steps).not.toContain("export.discard");

      const next = game(disk);
      await exportSnapshot(options(next, { unfinished: "resume" }));
      expect(next.steps).toEqual([
        "export.begin",
        "export.plan",
        ...Array(3).fill("export.crossings"),
        "export.finish",
        "game.quit",
      ]);
    });
  });

  describe("after a crash", () => {
    async function crashed(): Promise<Disk> {
      const disk = new Disk();
      const first = game(disk);
      // The game is gone, so neither the walk nor the cleanup reaches it.
      for (const name of ["export.walk", "export.discard", "game.quit"])
        first.failures.set(name, new Error("connection closed"));
      await expect(exportSnapshot(options(first))).rejects.toThrow("connection closed");
      expect(disk.unfinished?.read).toEqual(new Set(["items", "dialogues"]));
      return disk;
    }

    it("refuses to start over silently and leaves the unfinished run alone", async () => {
      const next = game(await crashed());
      await expect(exportSnapshot(options(next))).rejects.toThrow("unfinishedExport");
      expect(next.disk.unfinished).not.toBeNull();
    });

    it("resumes with the steps that are missing", async () => {
      const next = game(await crashed());
      await exportSnapshot(options(next, { unfinished: "resume" }));
      expect(next.steps).not.toContain("export.read items");
      expect(next.disk.published).toHaveLength(1);
    });

    it("starts over after discarding", async () => {
      const next = game(await crashed());
      await exportSnapshot(options(next, { unfinished: "discard" }));
      expect(next.steps).toEqual(["export.discard", ...READS_AND_WALK, "game.quit"]);
    });
  });

  describe("time limits", () => {
    it("cancels a step that stops moving and waits until it let go", async () => {
      const running = game();
      running.hanging.set("export.walk", () => ({ rows: 1 }));

      await expect(exportSnapshot(options(running, { jobStallMs: 20 }))).rejects.toThrow(
        "export.walk has not moved for 20 ms",
      );

      expect(running.steps.slice(-4)).toEqual([
        "cancel",
        "export.discard",
        "export.discard",
        "game.quit",
      ]);
      expect(running.disk.unfinished).toBeNull();
    });

    it("lets a step go on for as long as it moves", async () => {
      const running = game();
      let polls = 0;
      running.hanging.set("export.finish", () => {
        if (++polls === 3) throw new Error("ended by the test");
        return { rows: polls };
      });

      await expect(exportSnapshot(options(running, { jobStallMs: 300 }))).rejects.toThrow(
        "ended by the test",
      );
      // Three polls 250 ms apart outlast the limit, which only counts time without progress.
      expect(polls).toBe(3);
    });

    it("survives a poll that a long frame delays", async () => {
      const running = game();
      running.slowPolls = 1;
      await exportSnapshot(options(running));
      expect(running.disk.published).toHaveLength(1);
    });
  });
});

describe("what has to answer", () => {
  async function refused(running: FakeGame, changes: Partial<ExportOptions> = {}): Promise<string> {
    const error = await exportSnapshot(options(running, changes)).then(
      () => new Error("the export ran"),
      (reason: Error) => reason,
    );
    expect(running.steps).toEqual([]);
    return error.message;
  }

  // The real rule decides here, not a stand-in.
  const { refusal: _, ...withRealRule } = options(game());

  it("refuses another product", async () => {
    const running = game();
    running.identity.productName = "Another Game";
    const { client: __, ...rest } = withRealRule;
    await expect(exportSnapshot({ ...rest, client: running })).rejects.toThrow(
      'The product is "Another Game"',
    );
    expect(running.steps).toEqual([]);
  });

  it("refuses a mod compiled against another assembly", async () => {
    const running = game();
    running.identity.compiledAgainstSha256 = "older game";
    const { client: __, ...rest } = withRealRule;
    await expect(exportSnapshot({ ...rest, client: running })).rejects.toThrow(
      "compiled against assembly older game",
    );
    expect(running.steps).toEqual([]);
  });

  it("refuses a plugin other than the deployed one", async () => {
    const running = game();
    running.identity.pluginSha256 = "an earlier build";
    expect(await refused(running)).toContain("does not run the deployed plugin");
  });

  it("refuses an identity that the game leaves out", async () => {
    const running = game();
    delete running.identity.gameAssemblySha256;
    expect(await refused(running)).toContain("gameAssemblySha256");
  });

  it("refuses a port with two holders or none", async () => {
    const holders = [
      { pid: 101, name: "ardenfall" },
      { pid: 202, name: "other" },
    ];
    expect(await refused(game(), { listHotReplProcesses: async () => holders })).toContain(
      "other (pid 202)",
    );
    expect(await refused(game(), { listHotReplProcesses: async () => [] })).toContain(
      "No process holds",
    );
  });

  it("refuses a mod without the commands", async () => {
    const running = game();
    delete running.commands["export.walk"];
    expect(await refused(running)).toContain("export.walk");
  });

  it("does not wait for a menu that a loaded world has spoiled", async () => {
    const running = game();
    running.touched = true;
    expect(await refused(running)).toBe("untouchedWorld failed");
  });
});

describe("captureMap", () => {
  const area = {
    mapId: "overworld",
    minCellX: -3,
    minCellY: -9,
    maxCellX: -2,
    maxCellY: -8,
    pixelsPerUnit: 512 / 150,
  };
  const capture = (running: FakeGame): CaptureOptions => ({ ...options(running), area });

  it("loads the world and captures", async () => {
    const running = game();
    expect(await captureMap(capture(running))).toEqual({ publishedDir: "/captures/one" });
    expect(running.steps).toEqual(["compendium.continueFromMenu", "map.capture", "game.quit"]);
  });

  it("fails when the capture could not restore the game", async () => {
    const running = game();
    running.captured.restored = false;
    await expect(captureMap(capture(running))).rejects.toThrow("did not restore the game");
  });
});

describe("paths of the game", () => {
  const previous = process.env.ARDENFALL_GAME_DIR;
  afterEach(() => {
    if (previous === undefined) delete process.env.ARDENFALL_GAME_DIR;
    else process.env.ARDENFALL_GAME_DIR = previous;
  });

  it("finds a snapshot on the game's C: drive inside the Wine prefix", async () => {
    process.env.ARDENFALL_GAME_DIR = "/prefix/drive_c/Program Files/Game";
    const running = game();
    running.publishedDir = "C:\\live\\snapshots\\1.0-run-1";
    const { publishedDir } = await exportSnapshot(options(running, { outputBaseDir: "C:\\live" }));
    expect(publishedDir).toBe("/prefix/drive_c/live/snapshots/1.0-run-1");
  });
});
