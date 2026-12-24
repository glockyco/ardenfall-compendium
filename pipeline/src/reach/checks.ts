import type { Build, Check } from "../../../contract/generated/snapshot.ts";
import type { LoadedSnapshot } from "../snapshot/load.ts";

type Answer = "yes" | "no" | "unknown";

/** What a check can come to over a game. */
export interface Outlook {
  /** For a new character. Null when nothing says so. */
  readonly atStart: boolean | null;
  readonly canHold: Answer;
  readonly canFail: Answer;
}

export const ALWAYS: Outlook = { atStart: true, canHold: "yes", canFail: "no" };
const NEVER: Outlook = { atStart: false, canHold: "no", canFail: "yes" };
/** It depends on what happens in the game. */
export const OPEN: Outlook = { atStart: null, canHold: "yes", canFail: "yes" };
const LATER: Outlook = { atStart: false, canHold: "yes", canFail: "yes" };
const UNREAD: Outlook = { atStart: null, canHold: "unknown", canFail: "unknown" };

/** Checks whose meaning the export doesn't hold. */
const UNREAD_KINDS = new Set<Check["kind"]>(["script", "other", "unread", "message", "constant"]);
const QUEST_KINDS = new Set<Check["kind"]>([
  "questState",
  "questPhase",
  "questObjective",
  "questVariable",
  "questEvent",
  "rewardsEnabled",
]);

const fixed = (holds: boolean): Outlook => (holds ? ALWAYS : NEVER);

export function not({ atStart, canHold, canFail }: Outlook): Outlook {
  return { atStart: atStart === null ? null : !atStart, canHold: canFail, canFail: canHold };
}

export function every(parts: readonly Outlook[]): Outlook {
  const starts = parts.map(({ atStart }) => atStart);
  return {
    atStart: starts.includes(false) ? false : starts.includes(null) ? null : true,
    canHold: worst(parts.map(({ canHold }) => canHold)),
    canFail: best(parts.map(({ canFail }) => canFail)),
  };
}

/** One of several is enough. */
export function some(parts: readonly Outlook[]): Outlook {
  return not(every(parts.map(not)));
}

function worst(answers: readonly Answer[]): Answer {
  return answers.includes("no") ? "no" : answers.includes("unknown") ? "unknown" : "yes";
}

function best(answers: readonly Answer[]): Answer {
  return answers.includes("yes") ? "yes" : answers.includes("unknown") ? "unknown" : "no";
}

/**
 * What the checks of this build can come to. It takes each one alone, so it finds that a disabled quest
 * never succeeds, but not that nothing sets the variable of a live one.
 */
export class Checks {
  readonly #build: Build;

  constructor(private readonly loaded: LoadedSnapshot) {
    this.#build = loaded.snapshot.build;
  }

  of(check: Check): Outlook {
    const outlook = this.#plain(check);
    return check.negated ? not(outlook) : outlook;
  }

  /** Of a check that can be missing, which then stands in the way of nothing. */
  ofAny(check: Check | null): Outlook {
    return check === null ? ALWAYS : this.of(check);
  }

  /** The quests that the game never creates among those that a check asks about. */
  disabledQuests({ questPart, checks }: Check): string[] {
    const id = questPart?.quest.id;
    const own = id !== undefined && this.loaded.rows.quest.get(id)?.disabled === true ? [id] : [];
    return [...own, ...checks.flatMap((part) => this.disabledQuests(part))];
  }

  #plain(check: Check): Outlook {
    const { kind, name, value, comparison, checks, questPart } = check;
    if (kind === "never") return NEVER;
    if (kind === "all") return every(checks.map((part) => this.of(part)));
    if (kind === "any") return checks.length === 0 ? ALWAYS : some(checks.map((c) => this.of(c)));
    if (kind === "program") {
      if (name !== "buildProfile" || (comparison !== null && comparison !== "EqualTo"))
        return UNREAD;
      return fixed(value === this.#build.buildProfile);
    }
    if (UNREAD_KINDS.has(kind)) return UNREAD;
    if (!QUEST_KINDS.has(kind) || questPart === null) return OPEN;
    const quest = this.loaded.rows.quest.get(questPart.quest.id);
    const isUnstarted = kind === "questState" && value === "unstarted";
    if (quest?.disabled === true) return fixed(isUnstarted);
    if (kind === "questState" && value !== null)
      return { ...LATER, atStart: value === (quest?.startsByItself ? "started" : "unstarted") };
    // `QuestInstance` starts without a phase.
    if (kind === "questPhase" && quest?.startsByItself === false) return LATER;
    if (kind === "questVariable" && comparison === "EqualTo") {
      const start = quest?.variables.find((variable) => variable.name === name)?.startValue;
      const wanted = value ?? (check.amount === null ? null : String(check.amount));
      if (start != null && wanted !== null)
        return { ...LATER, atStart: start.toLowerCase() === wanted.toLowerCase() };
    }
    return kind === "questEvent" ? LATER : OPEN;
  }
}
