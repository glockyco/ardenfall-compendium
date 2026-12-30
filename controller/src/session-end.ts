import type { Footprint } from "./photos/memory";

/** Something outside the work ended the session. What the game has finished so far stays on disk. */
export class SessionEnded extends Error {
  override name = "SessionEnded";

  /** The same error with a sentence about what to do next. */
  advising(advice: string): this {
    this.message += ` ${advice}`;
    return this;
  }
}

/** The game no longer answers, so nothing that is still to do says anything about the game. */
export class ConnectionLost extends SessionEnded {
  constructor(cause: Error) {
    super(`The connection to the game is lost. ${cause.message}`, { cause });
  }
}

/** Someone told the controller to stop, for example with Ctrl+C. */
export class Stopped extends SessionEnded {
  constructor(signal: string) {
    super(`Stopped by ${signal}.`);
  }
}

export class TooMuchMemory extends SessionEnded {}

const MEASURE_EVERY_MS = 5_000;
/** A process can end between finding and measuring it. A minute without a number is no accident. */
const MOST_UNMEASURED = 12;

export interface WatchOptions {
  /** Megabytes of the game above which it is closed at once. It counts compressed and swapped memory too. */
  maxMemory: number;
  measure: () => Promise<Footprint>;
  /** Ends the session when it aborts. Its reason is the error. */
  stop?: AbortSignal | undefined;
}

/** Watches the memory of the game and the stop signal while the controller waits for a job. */
export class SessionWatch {
  private ended: SessionEnded | undefined;
  private measuring = false;
  private unmeasured = 0;
  private due = 0;

  constructor(private readonly options: WatchOptions) {}

  /** Throws when the session has to end. */
  check(): void {
    this.options.stop?.throwIfAborted();
    if (this.ended !== undefined) throw this.ended;
    if (!this.measuring && Date.now() >= this.due) void this.measure();
  }

  private async measure(): Promise<void> {
    this.measuring = true;
    const { maxMemory } = this.options;
    try {
      const { total, largest } = await this.options.measure();
      this.unmeasured = 0;
      if (total > maxMemory)
        this.ended = new TooMuchMemory(
          `The game needs ${total} MB, and the limit is ${maxMemory} MB. ` +
            `Its largest parts are ${JSON.stringify(largest)}.`,
        );
    } catch (error) {
      if (++this.unmeasured >= MOST_UNMEASURED)
        this.ended = new TooMuchMemory(
          `Nobody could measure the memory of the game ${this.unmeasured} times in a row. ${String(error)}`,
        );
    } finally {
      this.measuring = false;
      this.due = Date.now() + MEASURE_EVERY_MS;
    }
  }
}
