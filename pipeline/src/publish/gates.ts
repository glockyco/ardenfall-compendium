import type { Check, Graph, Node } from "../../../contract/generated/snapshot.ts";
import type { Standings } from "../rules/standings.ts";

/** Whether a check can pass and whether it can fail. Whatever isn't known can do both. */
interface Chance {
  readonly pass: boolean;
  readonly fail: boolean;
}
const OPEN: Chance = { pass: true, fail: true };
const PASSED: Chance = { pass: true, fail: false };

/** Which checks ask for the standing that is looked at. */
export type Asks = (check: Check) => boolean;

/** One step of the standing that `asks` tells of. */
export interface AtStep {
  readonly asks: Asks;
  readonly standings: Standings;
  readonly step: number;
}

function chanceOf(check: Check | null, at: AtStep): Chance {
  if (check === null) return PASSED;
  const found = ((): Chance => {
    if (at.asks(check)) {
      const passes = at.standings.passesAt(check, at.step);
      return passes === null ? OPEN : { pass: passes, fail: !passes };
    }
    const parts = check.checks.map((part) => chanceOf(part, at));
    if (check.kind === "never") return { pass: false, fail: true };
    if (check.kind === "all")
      return { pass: parts.every(({ pass }) => pass), fail: parts.some(({ fail }) => fail) };
    if (check.kind === "any")
      return { pass: parts.some(({ pass }) => pass), fail: parts.every(({ fail }) => fail) };
    return OPEN;
  })();
  return check.negated ? { pass: found.fail, fail: found.pass } : found;
}

/** The nodes that a conversation can come to at one step of a standing. */
export function reachedAt({ nodes, edges }: Graph, at: AtStep): Set<number> {
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const leaving = Map.groupBy(edges, ({ from }) => from);
  const chance = (check: Check | null) => chanceOf(check, at);
  const reached = new Set<number>();
  const open = nodes.filter(({ entry }) => entry);
  for (let node = open.pop(); node !== undefined; node = open.pop()) {
    if (reached.has(node.id) || !chance(node.condition).pass) continue;
    reached.add(node.id);
    const ports = openPorts(node, chance);
    for (const { to, port } of leaving.get(node.id) ?? []) {
      const next = byId.get(to);
      if (next !== undefined && (port === null || ports.get(port) !== false)) open.push(next);
    }
  }
  return reached;
}

/** Which ways out of a node are open. A port that isn't in it is always open. */
function openPorts(node: Node, chance: (check: Check | null) => Chance): Map<string, boolean> {
  const ports = new Map<string, boolean>();
  const add = (port: string | null, isOpen: boolean): void => {
    if (port !== null) ports.set(port, isOpen || ports.get(port) === true);
  };
  for (const { port, failurePort, condition, check } of node.replies) {
    const isThere = chance(condition).pass;
    add(port, isThere && chance(check).pass);
    add(failurePort, isThere && chance(check).fail);
  }
  // The game takes the first branch whose condition holds.
  let isLeft = true;
  for (const { port, condition } of node.branches) {
    const { pass, fail } = chance(condition);
    add(port, isLeft && pass);
    isLeft &&= fail || condition === null;
  }
  return ports;
}
