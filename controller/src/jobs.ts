import {
  ControlCommandError,
  CONTROLLER_TIMEOUTS,
  type CommandResult,
  type ControllerClient,
  type JobPollResult,
  type PhaseEvent,
} from "./control-types";
import { hasCode } from "./game-session";
import { OperationTimeoutError } from "./sdk-control-client";
import type { SessionWatch } from "./session-end";

const POLL_INTERVAL_MS = 250;
const BUSY_ATTEMPTS = 40;

/** Runs jobs one after another and can cancel the one that still runs. */
export class JobRunner {
  private active: { id: string; name: string } | undefined;

  constructor(
    private readonly client: ControllerClient,
    private readonly log: (event: PhaseEvent) => void,
    private readonly watch: Pick<SessionWatch, "check">,
    private readonly stallMs: number = CONTROLLER_TIMEOUTS.jobStallMs,
  ) {}

  /** Whether the game may still work on a job. */
  get isActive(): boolean {
    return this.active !== undefined;
  }

  /** Waits as long as the job reports progress and nothing ends the session. */
  async run(name: string, args: Record<string, unknown>): Promise<CommandResult> {
    this.watch.check();
    const { jobId } = await this.client.startJob(name, args, {
      timeoutMs: CONTROLLER_TIMEOUTS.commandMs,
    });
    this.active = { id: jobId, name };
    let progress = "";
    let deadline = Date.now() + this.stallMs;
    for (;;) {
      const status = await this.poll(jobId);
      if (status !== undefined) {
        if ("output" in status) {
          this.active = undefined;
          return status;
        }
        const reported = JSON.stringify(status.progress ?? null);
        if (reported !== progress) {
          progress = reported;
          deadline = Date.now() + this.stallMs;
        }
      }
      if (Date.now() >= deadline)
        throw new Error(
          `${name} has not moved for ${this.stallMs} ms. Last progress: ${progress}.`,
        );
      this.watch.check();
      await Bun.sleep(Math.min(POLL_INTERVAL_MS, Math.max(0, deadline - Date.now())));
    }
  }

  async cancelActive(): Promise<void> {
    if (this.active === undefined) return;
    const { id, name } = this.active;
    this.active = undefined;
    const result = await this.client.cancelJob(id, { timeoutMs: CONTROLLER_TIMEOUTS.commandMs });
    this.log({ phase: name, status: result.accepted ? "cancelled" : "not cancelled" });
  }

  /** Undefined when a long frame kept the game from answering in time. */
  private async poll(jobId: string): Promise<JobPollResult | undefined> {
    try {
      return await this.client.jobStatus(jobId, { timeoutMs: CONTROLLER_TIMEOUTS.jobPollMs });
    } catch (error) {
      if (error instanceof OperationTimeoutError) return undefined;
      // The job has ended, so there is nothing left to cancel.
      if (error instanceof ControlCommandError) this.active = undefined;
      throw error;
    }
  }
}

/** Repeats a call while a cancelled step still writes its last rows. */
export async function onceIdle<T>(call: () => Promise<T>): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await call();
    } catch (error) {
      if (!hasCode(error, "exportBusy") || attempt >= BUSY_ATTEMPTS) throw error;
      await Bun.sleep(POLL_INTERVAL_MS);
    }
  }
}
