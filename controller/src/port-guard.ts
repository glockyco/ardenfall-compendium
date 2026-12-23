export interface HotReplProcess {
  pid: number;
  name: string;
}

export type ListHotReplProcesses = (port: number) => Promise<HotReplProcess[]>;

/** Two games can listen on one port without an error, and either could answer. */
export async function requireSingleGame(
  url: string,
  list: ListHotReplProcesses = listHotReplProcesses,
): Promise<{ port: number; processes: HotReplProcess[] }> {
  const port = readHotReplPort(url);
  const processes = await list(port);
  assertSingleHotReplProcess(port, processes);
  return { port, processes };
}

function readHotReplPort(url: string): number {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch (error) {
    throw new Error(`HotRepl URL is invalid and has no readable port: ${url}`, { cause: error });
  }
  if (parsed.port.length === 0)
    throw new Error(`HotRepl URL must include an explicit port: ${url}`);
  const port = Number(parsed.port);
  if (!Number.isInteger(port) || port < 1 || port > 65_535)
    throw new Error(`HotRepl URL has an invalid port ${parsed.port}: ${url}`);
  return port;
}

export async function listHotReplProcesses(port: number): Promise<HotReplProcess[]> {
  let processList: Bun.Subprocess<"ignore", "pipe", "pipe">;
  try {
    processList = Bun.spawn(["lsof", "-nP", "-a", `-iTCP:${port}`, "-sTCP:LISTEN", "-Fpcn"], {
      stdout: "pipe",
      stderr: "pipe",
    });
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error(`Unable to read the process list for HotRepl port ${port}: ${reason}`, {
      cause: error,
    });
  }
  const [stdout, stderr, exitCode] = await Promise.all([
    new Response(processList.stdout).text(),
    new Response(processList.stderr).text(),
    processList.exited,
  ]);
  if (
    exitCode !== 0 &&
    !(exitCode === 1 && stdout.trim().length === 0 && stderr.trim().length === 0)
  ) {
    const detail = stderr.trim().length > 0 ? `: ${stderr.trim()}` : "";
    throw new Error(
      `Unable to read the process list for HotRepl port ${port}: lsof exited ${exitCode}${detail}`,
    );
  }
  return parseLsofProcesses(stdout, port);
}

function parseLsofProcesses(output: string, port: number): HotReplProcess[] {
  const processes = new Map<number, HotReplProcess>();
  let pid: number | undefined;
  let name = "<unknown>";
  for (const line of output.split("\n")) {
    if (line.startsWith("p")) {
      const value = Number(line.slice(1));
      if (!Number.isInteger(value) || value < 1)
        throw new Error(`Unable to read the process list for HotRepl port ${port}: invalid PID`);
      pid = value;
      name = "<unknown>";
    } else if (line.startsWith("c")) {
      name = line.slice(1) || "<unknown>";
    } else if (line.startsWith("n") && pid !== undefined) {
      processes.set(pid, { pid, name });
    }
  }
  return [...processes.values()];
}

function assertSingleHotReplProcess(port: number, processes: HotReplProcess[]): void {
  if (processes.length === 0)
    throw new Error(`No process holds HotRepl port ${port}; cannot prove which game answered.`);
  if (processes.length > 1) {
    const names = processes.map(({ name, pid }) => `${name} (pid ${pid})`).join(", ");
    throw new Error(`HotRepl port ${port} is held by multiple processes: ${names}`);
  }
}
