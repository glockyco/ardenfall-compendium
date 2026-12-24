import type { Graph, Problem, Ref, Snapshot } from "../../../contract/generated/snapshot.ts";
import type { Finding } from "./findings.ts";
import { isRecord, isRef } from "./load.ts";

/** Every problem the mod reported, and every unread node it kept without reporting it. */
export function checkProblems(snapshot: Snapshot): Finding[] {
  const unreachable = unreachableOwners(snapshot);
  const findings = snapshot.problems
    .filter((problem) => !isCutReference(problem, unreachable))
    .map(({ kind, owner, member, detail }) => ({
      rule: `problem ${kind} ${owner?.kind ?? "none"} ${member}`,
      subject: `${owner?.id ?? ""}\n${lasting(detail)}`,
      message: `${owner === null ? "no row" : key(owner)}, ${member}: ${detail}`,
    }));

  const reported = new Set(
    snapshot.problems.flatMap(({ kind, owner }) =>
      (kind === "unreadNode" || kind === "readFailed") && owner !== null ? [key(owner)] : [],
    ),
  );
  const visit = (owner: Ref, graph: Graph | null): void => {
    if (graph === null) return;
    if (reported.has(key(owner))) return;
    for (const node of graph.nodes) {
      if (node.role !== "unread") continue;
      findings.push({
        rule: `problem unreportedNode ${owner.kind} ${node.gameClass}`,
        subject: `${owner.id}\n${node.id}`,
        message: `${key(owner)}, node ${node.id}: ${node.gameClass} is not read`,
      });
    }
  };
  for (const quest of snapshot.quests) visit({ kind: "quest", id: quest.id }, quest.graph);
  for (const dialogue of snapshot.dialogues) {
    visit({ kind: "dialogue", id: dialogue.id }, dialogue.graph);
  }
  return findings;
}

/**
 * What a problem says without what differs between two builds of the mod. Of an exception that is the
 * first line and the method that threw. The callers below it, the offsets and the module ids change.
 */
function lasting(detail: string): string {
  const [first = "", ...frames] = detail.split("\n");
  const thrower = frames.find((line) => /^\s+at /.test(line));
  if (thrower === undefined) return detail;
  return `${first}\n${thrower.replace(/ \[0x[0-9a-f]+\] in <[0-9a-f]+>:\d+/, "").trim()}`;
}

const key = ({ kind, id }: Ref): string => `${kind} ${id}`;

/**
 * The build still carries quests and conversations that were cut, and what they name was deleted. No
 * page shows them, so a reference that leads nowhere is no finding there. Everything else about them
 * is, because the same reader reads the live ones.
 */
function isCutReference({ kind, owner }: Problem, unreachable: ReadonlySet<string>): boolean {
  return kind === "unresolvedReference" && owner !== null && unreachable.has(key(owner));
}

/** The quests that the game never creates, and the conversations that nothing outside them holds. */
function unreachableOwners(snapshot: Snapshot): Set<string> {
  const disabled = snapshot.quests.filter((quest) => quest.disabled);
  const held = new Set<string>();
  const visit = (value: unknown): void => {
    if (Array.isArray(value)) value.forEach(visit);
    else if (isRef(value)) held.add(key(value));
    else if (isRecord(value)) Object.values(value).forEach(visit);
  };
  const { problems: _, gameAnswers: __, grounds: ___, crossings: ____, quests, ...rest } = snapshot;
  visit(rest);
  visit(quests.filter((quest) => !quest.disabled));
  return new Set([
    ...disabled.map(({ id }) => key({ kind: "quest", id })),
    ...snapshot.dialogues
      .filter(
        ({ id, speakers }) => speakers.length === 0 && !held.has(key({ kind: "dialogue", id })),
      )
      .map(({ id }) => key({ kind: "dialogue", id })),
  ]);
}
