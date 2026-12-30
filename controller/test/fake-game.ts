import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  ControlCommandError,
  type CommandResult,
  type ControllerClient,
  type JobPollResult,
} from "../src/control-types";
import type { GameProcesses } from "../src/game-process";
import { OperationTimeoutError } from "../src/sdk-control-client";

/** The plugins folder a deploy left behind, with the hash of the plugin in it. */
export async function deployedPlugin(): Promise<{ pluginsDir: string; sha256: string }> {
  const pluginsDir = await mkdtemp(join(tmpdir(), "plugins-"));
  await mkdir(join(pluginsDir, "ArdenfallCompendium"));
  const bytes = new TextEncoder().encode("deployed plugin");
  await writeFile(join(pluginsDir, "ArdenfallCompendium", "ArdenfallCompendium.dll"), bytes);
  return { pluginsDir, sha256: new Bun.CryptoHasher("sha256").update(bytes).digest("hex") };
}

/** What stays on disk when the controller or the game goes away. */
export class Disk {
  unfinished: { runId: string; read: Set<string>; walked: number; crossed: number } | null = null;
  published: string[] = [];
}

const KINDS = {
  "compendium.preflight": "sync",
  "export.begin": "job",
  "export.plan": "sync",
  "export.read": "job",
  "export.walk": "job",
  "export.crossings": "job",
  "export.finish": "job",
  "export.discard": "sync",
  "map.capture": "job",
  "photos.enter": "job",
  "photos.take": "job",
  "photos.see": "job",
  "photos.render": "job",
  "game.quit": "sync",
} as const;

/** A game that keeps to the rules of the mod: what a step needs, what it leaves and what it refuses. */
export class FakeGame implements ControllerClient {
  static readonly CELLS = 5;
  static readonly MENU_MEMBERS = ["items", "dialogues"];
  static readonly AFTER_WALK = ["recipes"];

  readonly log: string[] = [];
  /** Cells that the build lists and can't load. */
  unloadable: string[] = [];
  /** What the cells left in memory. */
  memory: Record<string, unknown> = {};
  state: "booting" | "menu" | "world" = "menu";
  touched = false;
  /** What the mod says about the mods beside it. */
  otherMods: string | null = null;
  identity: Record<string, unknown>;
  commands: Partial<Record<keyof typeof KINDS, "sync" | "job">> = { ...KINDS };
  /** Commands that throw, by name, or by name and member. */
  failures = new Map<string, Error>();
  /** Jobs that never end, with what they report as progress. */
  hanging = new Map<string, () => unknown>();
  slowPolls = 0;
  /** What a test of the crossings finds. */
  found = { clear: 2, blocked: 1 };
  publishedDir = "/snapshots/1.0-run-1";

  /** Draws a cell of the map from above. */
  capture: (cell: Record<string, unknown>) => Record<string, unknown> = () => ({});

  /** Takes a picture and says what is in it. */
  photograph: (shot: Record<string, unknown>) => Record<string, unknown> = () => ({});

  /** Copies the screen of a player. */
  see: (stand: Record<string, unknown>) => Record<string, unknown> = () => ({});

  /** Draws a model on black and on white. */
  render: (model: Record<string, unknown>) => Record<string, unknown> = () => ({});

  private readonly results = new Map<string, () => CommandResult>();
  private readonly running = new Map<string, () => unknown>();
  private busyFor = 0;

  constructor(
    pluginSha256: string,
    readonly disk = new Disk(),
  ) {
    this.identity = {
      productName: "Ardenfall Alpha",
      gameVersion: "1.0",
      gameAssemblySha256: "game",
      compiledAgainstSha256: "game",
      pluginPath: "C:\\plugins\\ArdenfallCompendium.dll",
      pluginSha256,
      pluginModifiedAt: "2026-01-01T00:00:00Z",
    };
  }

  /** The commands sent, without the polling of readiness. */
  get steps(): string[] {
    return this.log.filter((name) => name !== "compendium.preflight");
  }

  async connect() {}

  async describeCommands() {
    return Object.entries(this.commands).map(([name, kind]) => ({
      name,
      version: 1,
      kind,
    }));
  }

  async call(name: string, args: Record<string, unknown>): Promise<CommandResult> {
    return this.execute(name, args);
  }

  async startJob(name: string, args: Record<string, unknown>) {
    const jobId = `job-${this.results.size + this.running.size + 1}`;
    const hanging = this.hanging.get(name);
    if (hanging) {
      this.log.push(name);
      this.running.set(jobId, hanging);
    } else {
      // The game runs the job at once. A failure reaches the controller with the first poll.
      let outcome: () => CommandResult;
      try {
        const result = this.execute(name, args);
        outcome = () => result;
      } catch (error) {
        outcome = () => {
          throw error;
        };
      }
      this.results.set(jobId, outcome);
    }
    return { jobId, state: "running" };
  }

  async jobStatus(jobId: string): Promise<JobPollResult> {
    if (this.slowPolls > 0) {
      this.slowPolls--;
      throw new OperationTimeoutError("status", 5_000);
    }
    const running = this.running.get(jobId);
    if (running) return { jobId, state: "running", progress: running() };
    return this.results.get(jobId)!();
  }

  async cancelJob(jobId: string) {
    this.log.push("cancel");
    // A cancelled step ends at its next pause, not at once.
    if (this.running.delete(jobId)) this.busyFor = 1;
    return { accepted: true, state: "running" };
  }

  async close() {}

  private execute(name: string, args: Record<string, unknown>): CommandResult {
    this.log.push(typeof args.member === "string" ? `${name} ${args.member}` : name);
    const failure =
      this.failures.get(name) ?? this.failures.get(`${name} ${String(args.member ?? "")}`);
    if (failure) throw failure;
    return { output: this.answer(name, args) };
  }

  private answer(name: string, args: Record<string, unknown>): Record<string, unknown> {
    const run = this.disk.unfinished;
    switch (name) {
      case "compendium.preflight": {
        const check = (checkName: string, ok: boolean, reason = `${checkName} failed`) => ({
          name: checkName,
          ok,
          reason: ok ? null : reason,
        });
        const answer = {
          ...this.identity,
          menu: {
            checks: [
              check("mainMenu", this.state === "menu"),
              check("untouchedWorld", !this.touched),
              check("otherMods", this.otherMods === null, this.otherMods ?? ""),
            ],
          },
        };
        if (this.state === "booting") this.state = "menu";
        return answer;
      }
      case "export.begin":
        if (args.resume === true && !run) throw refusal("nothingToResume");
        if (args.resume !== true && run) throw refusal("unfinishedExport");
        this.disk.unfinished ??= { runId: "run-1", read: new Set(), walked: 0, crossed: 0 };
        return { runId: this.disk.unfinished.runId };
      case "export.plan":
        return {
          pendingMembers: FakeGame.MENU_MEMBERS.filter((member) => !run!.read.has(member)),
          pendingMembersAfterWalk: FakeGame.AFTER_WALK.filter((member) => !run!.read.has(member)),
          cells: FakeGame.CELLS,
          pendingCells: FakeGame.CELLS - run!.walked,
          pendingCrossings: FakeGame.CELLS - run!.crossed,
          unloadableCells: this.unloadable,
        };
      case "export.read": {
        const member = String(args.member);
        if (this.state !== "menu") throw refusal("notReady");
        run!.read.add(member);
        return { member, rows: 1, problems: 0, longestHoldMs: 1 };
      }
      case "export.walk":
        if (this.state !== "menu") throw refusal("notReady");
        run!.walked = Math.min(FakeGame.CELLS, run!.walked + 2);
        return {
          walked: [],
          pendingCells: FakeGame.CELLS - run!.walked,
          longestHoldMs: 1,
          memory: this.memory,
        };
      case "export.crossings":
        if (this.state !== "menu") throw refusal("notReady");
        run!.crossed = Math.min(FakeGame.CELLS, run!.crossed + (args.cell === undefined ? 2 : 1));
        return { cells: [], pendingCells: FakeGame.CELLS - run!.crossed, near: [], ...this.found };
      case "export.finish":
        if (args.crossingsFailure !== undefined) return { publishedDir: "/snapshots/partial" };
        if (
          run!.crossed < FakeGame.CELLS ||
          run!.walked < FakeGame.CELLS ||
          run!.read.size < FakeGame.MENU_MEMBERS.length + FakeGame.AFTER_WALK.length
        )
          throw refusal("exportIncomplete");
        this.disk.unfinished = null;
        this.disk.published.push(this.publishedDir);
        return { publishedDir: this.publishedDir, rows: { items: 1 } };
      case "export.discard":
        if (this.busyFor-- > 0) throw refusal("exportBusy");
        this.disk.unfinished = null;
        return { discardedRunId: run?.runId ?? null };
      case "map.capture":
        if (this.state !== "world") throw refusal("notEntered");
        return this.capture(args);
      case "photos.enter":
        if (this.state !== "menu" || this.touched) throw refusal("worldLoaded");
        this.state = "world";
        this.touched = true;
        return { map: "overworld", weathers: ["clear"] };
      case "photos.render":
        if (this.state !== "menu" || this.touched) throw refusal("worldLoaded");
        return this.render(args.model as Record<string, unknown>);
      case "photos.see":
        if (this.state !== "world") throw refusal("notEntered");
        return this.see(args.stand as Record<string, unknown>);
      case "photos.take":
        if (this.state !== "world") throw refusal("notEntered");
        return this.photograph(args.shot as Record<string, unknown>);
      default:
        return {};
    }
  }
}

/** The process of a game that ends when it is asked to, or when someone ends it. */
export class FakeProcesses implements GameProcesses {
  static readonly PID = 4711;
  readonly killed: number[] = [];

  constructor(private readonly game: FakeGame) {}

  async running(): Promise<number[]> {
    const hasEnded = this.killed.length > 0 || this.game.log.includes("game.quit");
    return hasEnded ? [] : [FakeProcesses.PID];
  }

  kill(pid: number): void {
    this.killed.push(pid);
  }
}

export function refusal(code: string): ControlCommandError {
  return new ControlCommandError({
    kind: "precondition_failed",
    code,
    message: `refused: ${code}`,
    retryable: false,
  });
}
