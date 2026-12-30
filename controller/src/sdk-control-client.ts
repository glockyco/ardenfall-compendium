import {
  connect,
  HotReplError,
  type ConnectOptions,
  type JobHandle,
  type Session,
} from "@hotrepl/sdk";
import type {
  CommandAccepted,
  CommandResult,
  ControlCommandDescriptor,
  ControllerCallOptions,
  ControllerClient,
  ControllerConnectOptions,
  JobCancelResult,
  JobPollResult,
} from "./control-types";
import { ControlCommandError, CONTROLLER_TIMEOUTS } from "./control-types";
import { ConnectionLost } from "./session-end";

type ConnectSession = (options: ConnectOptions) => Promise<Session>;

export class SdkControllerClient implements ControllerClient {
  private session: Session | undefined;
  private readonly jobs = new Map<string, JobHandle>();

  constructor(
    private readonly url: string,
    private readonly connectSession: ConnectSession = connect,
  ) {}

  async connect(options: ControllerConnectOptions = {}): Promise<void> {
    const timeoutMs = options.timeoutMs ?? CONTROLLER_TIMEOUTS.connectMs;
    const retryIntervalMs = options.retryIntervalMs ?? CONTROLLER_TIMEOUTS.retryIntervalMs;
    const deadline = Date.now() + timeoutMs;

    for (;;) {
      try {
        this.session = await withTimeout(
          this.connectSession({ url: this.url }),
          Math.max(1, deadline - Date.now()),
          "HotRepl connection",
        );
        return;
      } catch (error) {
        // Nothing was connected yet that could be lost.
        if (Date.now() >= deadline) throw error;
        if (retryIntervalMs > 0) await Bun.sleep(retryIntervalMs);
      }
    }
  }

  async describeCommands(options: ControllerCallOptions = {}): Promise<ControlCommandDescriptor[]> {
    try {
      const commands = await withTimeout(
        this.requireSession().listCommands(),
        options.timeoutMs ?? CONTROLLER_TIMEOUTS.commandCatalogMs,
        "HotRepl command catalog",
      );
      return commands.map((command) => ({
        name: command.name,
        version: command.majorVersion,
        kind: command.kind,
      }));
    } catch (error) {
      throw wrapError(error);
    }
  }

  async call(
    name: string,
    args: Record<string, unknown>,
    options: ControllerCallOptions = {},
  ): Promise<CommandResult> {
    try {
      const timeoutMs = options.timeoutMs ?? CONTROLLER_TIMEOUTS.commandMs;
      const result = await withTimeout(
        this.requireSession().run<Record<string, unknown>>(name, args, { timeoutMs }),
        timeoutMs,
        `HotRepl command '${name}'`,
      );
      return { output: result.output };
    } catch (error) {
      throw wrapError(error);
    }
  }

  async startJob(
    name: string,
    args: Record<string, unknown>,
    options: ControllerCallOptions = {},
  ): Promise<CommandAccepted> {
    try {
      const timeoutMs = options.timeoutMs ?? CONTROLLER_TIMEOUTS.commandMs;
      const handle = await withTimeout(
        this.requireSession().run<Record<string, unknown>>(name, args, {
          wait: false,
          timeoutMs,
        }),
        timeoutMs,
        `HotRepl job '${name}' start`,
      );
      this.jobs.set(handle.jobId, handle);
      return { jobId: handle.jobId, state: "running" };
    } catch (error) {
      throw wrapError(error);
    }
  }

  async jobStatus(jobId: string, options: ControllerCallOptions = {}): Promise<JobPollResult> {
    const handle = this.jobs.get(jobId);
    if (!handle) throw unknownJobError(jobId);

    const timeoutMs = options.timeoutMs ?? CONTROLLER_TIMEOUTS.jobPollMs;
    const label = `HotRepl job '${jobId}' status`;
    try {
      // `result` polls until the job ends, so asking a running job for it would leave a loop behind.
      const status = await withTimeout(handle.status(), timeoutMs, label);
      if (status.state === "running") return status;
      const result = await withTimeout(handle.result<Record<string, unknown>>(), timeoutMs, label);
      this.jobs.delete(jobId);
      return { output: result.output };
    } catch (error) {
      if (!(error instanceof OperationTimeoutError)) this.jobs.delete(jobId);
      throw wrapError(error);
    }
  }

  async cancelJob(jobId: string, options: ControllerCallOptions = {}): Promise<JobCancelResult> {
    const handle = this.jobs.get(jobId);
    if (!handle) return { accepted: false, state: "unknown" };

    try {
      const result = await withTimeout(
        handle.cancel(),
        options.timeoutMs ?? CONTROLLER_TIMEOUTS.commandMs,
        `HotRepl job '${jobId}' cancellation`,
      );
      this.jobs.delete(jobId);
      return { accepted: result.accepted, state: result.state };
    } catch (error) {
      if (!(error instanceof OperationTimeoutError)) this.jobs.delete(jobId);
      throw wrapError(error);
    }
  }

  async close(): Promise<void> {
    this.session?.close();
    this.session = undefined;
    this.jobs.clear();
  }

  private requireSession(): Session {
    if (this.session) return this.session;
    throw new ControlCommandError({
      kind: "invalid_request",
      code: "notConnected",
      message: "HotRepl controller client is not connected.",
      retryable: false,
    });
  }
}

function withTimeout<T>(operation: Promise<T>, timeoutMs: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new OperationTimeoutError(label, timeoutMs)), timeoutMs);
    operation.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

export class OperationTimeoutError extends Error {
  constructor(label: string, timeoutMs: number) {
    super(`${label} timed out after ${timeoutMs} ms.`);
    this.name = "OperationTimeoutError";
  }
}

/** What HotRepl's client says once the game or its place in the session is gone. */
const LOST = new Set(["webSocketNotOpen", "sessionEvicted"]);

/** Tells a refusal of the game from a game that no longer answers. */
function wrapError(error: unknown): unknown {
  // The client has no class for a socket that closes under a request.
  if (!(error instanceof HotReplError))
    return error instanceof Error && error.message.startsWith("HotRepl WebSocket")
      ? new ConnectionLost(error)
      : error;
  if (LOST.has(error.code)) return new ConnectionLost(error);
  return new ControlCommandError({
    kind: error.kind,
    code: error.code,
    message: error.message,
    retryable: error.retryable,
    ...(error.details === undefined ? {} : { details: error.details }),
  });
}

function unknownJobError(jobId: string): ControlCommandError {
  return new ControlCommandError({
    kind: "invalid_request",
    code: "unknownJob",
    message: `Unknown HotRepl job '${jobId}'.`,
    retryable: false,
  });
}
