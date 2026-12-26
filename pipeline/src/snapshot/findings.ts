import { createHash } from "node:crypto";
import accepted from "./accepted.json";

/** Something a check does not accept without a reason. */
export interface Finding {
  /** The gate, then what it found and where, such as `compare emptied items weight`. */
  readonly rule: string;

  /** What sets this finding apart from others of its rule, including the numbers it reports. */
  readonly subject: string;

  readonly message: string;
}

/**
 * Accepts findings of one rule. The repository becomes public one day, so the file holds a hash of each subject
 * instead of ids and names from the game, and a reason must not name them either.
 */
export interface AcceptedFinding {
  readonly rule: string;
  readonly subjects: readonly string[];
  readonly reason: string;
}

export const ACCEPTED_FINDINGS: readonly AcceptedFinding[] = accepted;

export interface Verdict {
  readonly unexplained: readonly Finding[];
  /** Accepted entries, or parts of them, that cover no finding. */
  readonly stale: readonly string[];
  readonly explained: number;
}

export function subjectHash(finding: Finding): string {
  return createHash("sha256").update(finding.subject).digest("hex").slice(0, 16);
}

export function judge(
  findings: readonly Finding[],
  acceptedFindings: readonly AcceptedFinding[],
): Verdict {
  const stale: string[] = [];
  const open = new Map<string, Set<string>>();
  for (const entry of acceptedFindings) {
    if (entry.reason.trim() === "") stale.push(`${entry.rule}: the entry gives no reason`);
    if (entry.subjects.length === 0) stale.push(`${entry.rule}: the entry lists no subject`);
    const subjects = open.get(entry.rule) ?? new Set();
    for (const subject of entry.subjects) subjects.add(subject);
    open.set(entry.rule, subjects);
  }

  const used = new Set<string>();
  const unexplained = findings.filter((finding) => {
    const hash = subjectHash(finding);
    if (!open.get(finding.rule)?.has(hash)) return true;
    used.add(`${finding.rule}\n${hash}`);
    return false;
  });
  for (const [rule, subjects] of open) {
    for (const subject of subjects) {
      if (!used.has(`${rule}\n${subject}`)) stale.push(`${rule} ${subject}: covers no finding`);
    }
  }
  return { unexplained, stale, explained: findings.length - unexplained.length };
}
