import { describe, expect, it } from "bun:test";
import { connect, HotReplError, type RuntimeRequest, type RuntimeTransport } from "@hotrepl/sdk";
import type { HandshakeMessage, ServerMessage } from "@hotrepl/protocol";
import { ControlCommandError } from "../src/control-types";
import { OperationTimeoutError, SdkControllerClient } from "../src/sdk-control-client";
import { ConnectionLost } from "../src/session-end";

class FakeRuntimeTransport implements RuntimeTransport {
  /** Status requests that the game never answers. */
  unansweredPolls = 0;
  runningPolls = 0;
  /** What every request meets once the game is gone. */
  gone: Error | undefined;

  async handshake(): Promise<HandshakeMessage> {
    return {
      type: "handshake",
      protocolVersion: 2,
      host: { name: "fake", version: "1", platform: "test" },
      evaluator: {
        name: "fake-csharp",
        languageVersion: "12",
        persistentState: true,
        supportsCompletion: true,
        cancellation: "cooperative",
      },
      availableEvaluators: ["csharp"],
      defaultUsings: [],
      helpers: [],
      control: { supported: true, commandsListChanged: true, schemaValidation: true },
      limits: {
        maxMessageBytes: 1_000_000,
        maxQueuedCommands: 32,
        maxResultLength: 100_000,
        maxEnumerableElements: 100,
        defaultEvalTimeoutMs: 10_000,
        maxJobConcurrency: 1,
      },
      enforces: [],
    };
  }

  async request(request: RuntimeRequest): Promise<ServerMessage> {
    if (this.gone !== undefined) throw this.gone;
    if (request.type === "job_status" && this.unansweredPolls-- > 0)
      return new Promise<ServerMessage>(() => {});
    switch (request.type) {
      case "commands_list":
        return {
          type: "commands_list_result",
          id: request.id,
          commands: [
            { name: "compendium.info", majorVersion: 1, kind: "sync", mutatesState: false },
            { name: "compendium.fail", majorVersion: 1, kind: "sync", mutatesState: false },
            { name: "export.read", majorVersion: 1, kind: "job", mutatesState: true },
          ],
        };
      case "command_call":
        if (request.name === "compendium.fail") {
          return {
            type: "command_result",
            id: request.id,
            status: "failed",
            output: {},
            artifacts: {},
            durationMs: 0,
            error: {
              kind: "precondition_failed",
              code: "notReady",
              message: "world not ready",
              retryable: true,
              details: { scene: "menu" },
            },
          };
        }
        if (request.name === "export.read") {
          return { type: "job_accepted", id: request.id, jobId: "job-1", state: "running" };
        }
        return {
          type: "command_result",
          id: request.id,
          status: "ok",
          output: { ok: true },
          artifacts: {},
          durationMs: 0,
        };
      case "job_status":
        if (this.runningPolls-- > 0) {
          return {
            type: "job_status_result",
            id: request.id,
            jobId: request.jobId,
            state: "running",
            progress: { rows: 2 },
          };
        }
        return {
          type: "job_result",
          id: request.id,
          jobId: request.jobId,
          state: "done",
          status: "ok",
          output: { written: 3 },
          artifacts: {},
          durationMs: 1,
        };
      case "job_cancel":
        return {
          type: "job_cancel_result",
          id: request.id,
          jobId: request.jobId,
          accepted: true,
          state: "cancelled",
        };
      default:
        return {
          type: "error",
          id: request.id,
          error: {
            kind: "invalid_request",
            code: "unsupportedTestRequest",
            message: `unsupported ${request.type}`,
            retryable: false,
          },
        };
    }
  }

  async *watch() {}

  async readArtifact(): Promise<Uint8Array> {
    return new Uint8Array();
  }

  onSessionEvicted(): () => void {
    return () => {};
  }

  close(): void {}
}

async function testClient(runtime: FakeRuntimeTransport): Promise<SdkControllerClient> {
  const client = new SdkControllerClient("ws://fake", () => connect({ runtime }));
  await client.connect({ timeoutMs: 1, retryIntervalMs: 0 });
  return client;
}

describe("SdkControllerClient", () => {
  it("gives up a poll that the game doesn't answer, and can ask for the same job again", async () => {
    const runtime = new FakeRuntimeTransport();
    runtime.unansweredPolls = 1;
    const client = await testClient(runtime);
    const { jobId } = await client.startJob("export.read", {});

    await expect(client.jobStatus(jobId, { timeoutMs: 20 })).rejects.toBeInstanceOf(
      OperationTimeoutError,
    );
    expect(await client.jobStatus(jobId)).toEqual({ output: { written: 3 } });
  });

  it("keeps the code of a refusal, by which the controller decides how to go on", async () => {
    const client = await testClient(new FakeRuntimeTransport());

    const error = await client.call("compendium.fail", {}).catch((reason: unknown) => reason);

    expect(error).toBeInstanceOf(ControlCommandError);
    expect((error as ControlCommandError).error.code).toBe("notReady");
  });

  // A run of pictures goes on after a refusal, so a lost game must not look like one.
  it.each([
    [
      "a closed socket",
      new HotReplError({
        kind: "precondition_failed",
        code: "webSocketNotOpen",
        message: "HotRepl WebSocket is not open.",
        retryable: true,
      }),
    ],
    ["a socket that closes under a request", new Error("HotRepl WebSocket connection closed.")],
    [
      "another client in our place",
      new HotReplError({
        kind: "conflict",
        code: "sessionEvicted",
        message: "Session was evicted: replaced.",
        retryable: false,
      }),
    ],
  ])("tells %s from a refusal of the game", async (_, gone) => {
    const runtime = new FakeRuntimeTransport();
    const client = await testClient(runtime);
    const { jobId } = await client.startJob("export.read", {});
    runtime.gone = gone;
    for (const ask of [() => client.jobStatus(jobId), () => client.startJob("export.read", {})])
      await expect(ask()).rejects.toBeInstanceOf(ConnectionLost);
  });

  it("tells a job that still runs from one that has ended", async () => {
    const runtime = new FakeRuntimeTransport();
    runtime.runningPolls = 1;
    const client = await testClient(runtime);
    const { jobId } = await client.startJob("export.read", {});

    expect(await client.jobStatus(jobId)).toMatchObject({
      state: "running",
      progress: { rows: 2 },
    });
    expect(await client.jobStatus(jobId)).toEqual({ output: { written: 3 } });
  });

  it("cancels the job in the game", async () => {
    const runtime = new FakeRuntimeTransport();
    const client = await testClient(runtime);
    const { jobId } = await client.startJob("export.read", {});

    expect(await client.cancelJob(jobId)).toEqual({ accepted: true, state: "cancelled" });
  });
});
