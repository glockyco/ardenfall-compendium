import type { Graph, Ref, Snapshot } from "../../../contract/generated/snapshot.ts";
import type { Finding } from "./findings.ts";

/** Every problem the mod reported, and every unread node it kept without reporting it. */
export function checkProblems(snapshot: Snapshot): Finding[] {
  const findings = snapshot.problems.map(({ kind, owner, member, detail }) => ({
    rule: `problem ${kind} ${owner?.kind ?? "none"} ${member}`,
    subject: `${owner?.id ?? ""}\n${detail}`,
    message: `${owner === null ? "no row" : `${owner.kind} ${owner.id}`}, ${member}: ${detail}`,
  }));

  const reported = new Set(
    snapshot.problems
      .filter((problem) => problem.kind === "unreadNode" && problem.owner !== null)
      .map((problem) => `${problem.owner?.kind} ${problem.owner?.id}`),
  );
  const visit = (owner: Ref, graph: Graph | null): void => {
    if (graph === null) return;
    if (reported.has(`${owner.kind} ${owner.id}`)) return;
    for (const node of graph.nodes) {
      if (node.role !== "unread") continue;
      findings.push({
        rule: `problem unreportedNode ${owner.kind} ${node.gameClass}`,
        subject: `${owner.id}\n${node.id}`,
        message: `${owner.kind} ${owner.id}, node ${node.id}: ${node.gameClass} is not read`,
      });
    }
  };
  for (const quest of snapshot.quests) visit({ kind: "quest", id: quest.id }, quest.graph);
  for (const dialogue of snapshot.dialogues) {
    visit({ kind: "dialogue", id: dialogue.id }, dialogue.graph);
  }
  return findings;
}
