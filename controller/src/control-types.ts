export interface ControlError {
  kind: string;
  code: string;
  message: string;
  retryable: boolean;
  details?: unknown;
}

export class ControlCommandError extends Error {
  readonly error: ControlError;

  constructor(error: ControlError) {
    super(error.message);
    this.name = "ControlCommandError";
    this.error = error;
  }
}

export interface ControlCommandDescriptor {
  name: string;
  version: number;
  kind: "sync" | "job";
  mutatesState: boolean;
  inputSchema?: unknown;
  outputSchema?: unknown;
  artifactsSchema?: unknown;
}

export interface ArtifactRef {
  logicalName: string;
  uri: string;
  path?: string;
  contentType: string;
  byteSize: number;
  sha256: string;
  finalized: boolean;
}

export type ArtifactMap = Record<string, ArtifactRef>;

export interface CommandResult {
  status: string;
  output: Record<string, unknown>;
  artifacts: ArtifactMap;
}

export interface CommandAccepted {
  jobId: string;
  state: string;
}

export interface JobStatus {
  jobId: string;
  state: string;
  progress?: unknown;
}

export type JobPollResult = JobStatus | CommandResult;

export interface JobCancelResult {
  accepted: boolean;
  state: string;
}

export interface ControllerConnectOptions {
  timeoutMs?: number;
  retryIntervalMs?: number;
}

export interface ControllerCallOptions {
  timeoutMs?: number;
}

export interface ControllerClient {
  connect(options?: ControllerConnectOptions): Promise<void>;
  describeCommands(options?: ControllerCallOptions): Promise<ControlCommandDescriptor[]>;
  call(
    name: string,
    args: Record<string, unknown>,
    options?: ControllerCallOptions,
  ): Promise<CommandResult>;
  startJob(
    name: string,
    args: Record<string, unknown>,
    options?: ControllerCallOptions,
  ): Promise<CommandAccepted>;
  jobStatus(jobId: string, options?: ControllerCallOptions): Promise<JobPollResult>;
  cancelJob(jobId: string, options?: ControllerCallOptions): Promise<JobCancelResult>;
  close(): Promise<void>;
}

export interface PhaseEvent {
  phase: string;
  status: string;
  [key: string]: unknown;
}

export const CONTROLLER_TIMEOUTS = {
  // A local HotRepl handshake should be available quickly. Retries cannot hide a dead port.
  connectMs: 30_000,
  // Command metadata is in memory.
  commandCatalogMs: 10_000,
  // A sync command checks something or deletes a run. Anything longer is a job.
  commandMs: 30_000,
  // One status request. The game answers between two frames, so a long frame delays it.
  jobPollMs: 5_000,
  // A job that reports nothing new for this long is stuck. A long job that moves goes on.
  jobStallMs: 300_000,
  // The game boots into the menu, or loads the newest save from there.
  waitForGameMs: 120_000,
  // Retry pacing while the game starts.
  retryIntervalMs: 1_000,
} as const;
