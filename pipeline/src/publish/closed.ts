import type {
  Check,
  Dialogue,
  Node,
  Person,
  TimeRange,
} from "../../../contract/generated/snapshot.ts";
import { canRun, covers, marksOf } from "./days.ts";

/**
 * The hours in which someone doesn't open their shop, from 0 to 24. There are some only when every way to the shop
 * in their conversations asks whether they are at work (`CheckPackageDialogFlagNode`). An hour counts when none of
 * their routines is work then, because someone who finds nothing free to use goes on to their next routine.
 * Null for someone who has no shop to open.
 */
export function closedHours(
  { routines, facts }: Person,
  dialogues: ReadonlyMap<string, Dialogue>,
): TimeRange[] | null {
  const own = facts.dialogues.flatMap(({ id }) => dialogues.get(id) ?? []);
  if (!own.some((dialogue) => opensShop(dialogue, () => false))) return null;
  if (own.some((dialogue) => opensShop(dialogue, asksForWork))) return [];
  const work = routines.filter((each) => canRun(each) && each.activity === "Working");
  const closed: TimeRange[] = [];
  for (const { from, to } of marksOf(work)) {
    if (work.some(({ during }) => during === null || covers(during, from))) continue;
    const last = closed.at(-1);
    if (last?.to === from) last.to = to;
    else closed.push({ from, to });
  }
  // Someone without work never opens it. That a shop is out of reach is for the rules in `reach` to say.
  return work.length === 0 ? [] : closed;
}

/** Whether a check only passes while the speaker works. */
function asksForWork(check: Check | null): boolean {
  if (check === null || check.negated) return false;
  if (check.kind === "packageFlag")
    return check.who?.role === "speaker" && check.value === "Working";
  if (check.kind === "any") return check.checks.length > 0 && check.checks.every(asksForWork);
  return check.kind === "all" && check.checks.some(asksForWork);
}

/** Whether a conversation gets to the shop without passing a check that is closed. */
function opensShop(
  { graph: { nodes, edges } }: Dialogue,
  isClosed: (check: Check | null) => boolean,
): boolean {
  const known = new Map(nodes.map((node) => [node.id, node]));
  const reached = new Set<Node>();
  for (const node of nodes) if (node.entry && !isClosed(node.condition)) reached.add(node);
  // A set also visits what is added while it is walked.
  for (const node of reached) {
    const open = node.replies.filter(({ condition }) => !isClosed(condition));
    const actions = [...node.actions, ...open.flatMap((reply) => reply.actions)];
    if (actions.some(({ kind }) => kind === "openShop")) return true;
    const closed = new Set(
      [...node.replies, ...node.branches]
        .filter(({ condition }) => isClosed(condition))
        .map(({ port }) => port),
    );
    for (const { from, to, port } of edges) {
      const next = known.get(to);
      if (from !== node.id || next === undefined) continue;
      if (!closed.has(port ?? "") && !isClosed(next.condition)) reached.add(next);
    }
  }
  return false;
}
