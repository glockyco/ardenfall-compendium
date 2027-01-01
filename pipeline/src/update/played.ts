import type { Dialogue, Graph, Quest } from "../../../contract/generated/snapshot.ts";
import { dialoguesWith } from "../guides/sources.ts";

/** What an export says that a play depends on. */
export interface Played {
  readonly version: string;
  readonly dialogues: readonly Dialogue[];
  readonly quests: readonly Quest[];
}
/** A line of a guide that somebody has played in an older version and has to play again. */
export interface Replay {
  /** Such as `pipeline/guides-full/lost-goose.md:12`. */
  readonly at: string;
  readonly text: string;
  /** Whether what the line quotes has changed itself, and not only something else in the same conversation or quest. */
  readonly isQuoted: boolean;
  /** Such as `talk 7755` and `the rules of "Lost Goose"`. */
  readonly changed: readonly string[];
}

/** A test in the running game, as `<!-- G: played in 0.8.3.22 -->`. */
const MARK = /<!-- G: [^>]*?\b(\d+(?:\.\d+){2,3})\b[^>]*-->/g;
const TALK = /<!-- talk ([\w.]+)((?: #\d+)+)/g;
const RULE = /<!-- rule(?: of "([^"]+)")?((?: #\d+)+)/g;
const numbersIn = (text: string) => text.match(/\d+/g)!.map(Number);

/**
 * The played lines that the newer version can have made wrong. A conversation or the rules of a quest count as the same
 * when only the numbers of their nodes moved. A line that quotes neither depends on all of its quest. A line that was
 * played in the newer version already is left out, so the list gets shorter as somebody plays.
 */
export function playedAgain(
  files: ReadonlyMap<string, readonly string[]>,
  old: Played,
  now: Played,
): Replay[] {
  const talks = changesIn(old.dialogues, now.dialogues, ({ speakers, quest }) => [speakers, quest]);
  const rules = changesIn(old.quests, now.quests, ({ objects, phases, variables, rewardSets, requiredPeople }) => [objects, phases, variables, rewardSets, requiredPeople]); // prettier-ignore
  const all = [...old.dialogues, ...now.dialogues];
  const named = (name: string) => [...old.quests, ...now.quests].filter((quest) => quest.name === name); // prettier-ignore
  const questTalks = (name: string) => {
    const ids = new Set(named(name).map(({ id }) => id));
    return all.filter(({ quest }) => quest !== null && ids.has(quest.id));
  };
  return [...files].flatMap(([path, lines]) => {
    const own = lines[0]?.replace(/^# /, "") ?? "";
    return lines.flatMap((line, index): Replay[] => {
      const versions = [...line.matchAll(MARK)].map(([, version]) => version!);
      if (versions.length === 0 || versions.includes(now.version)) return [];
      const changed = new Map<string, boolean>();
      const add = (
        what: string,
        rows: readonly { id: string }[],
        from: typeof talks,
        numbers: readonly number[],
      ) => {
        // prettier-ignore
        for (const { id } of rows) {
          const nodes = from.get(id);
          if (nodes) changed.set(what, changed.get(what) || numbers.some((one) => nodes.has(one)));
        }
      };
      const [spoken, ruled] = [[...line.matchAll(TALK)], [...line.matchAll(RULE)]];
      for (const [, digits, numbers] of spoken) add(`talk ${digits}`, dialoguesWith(digits!, all), talks, numbersIn(numbers!)); // prettier-ignore
      for (const [, name = own, numbers] of ruled) add(`the rules of "${name}"`, named(name), rules, numbersIn(numbers!)); // prettier-ignore
      if (spoken.length + ruled.length === 0) {
        add(`the rules of "${own}"`, named(own), rules, []);
        add(`a conversation of "${own}"`, questTalks(own), talks, []);
      }
      if (changed.size === 0) return [];
      const text = line.replace(/<!--.*?-->/g, "").replace(/\s+/g, " ").trim(); // prettier-ignore
      return [{ at: `${path}:${index + 1}`, text, isQuoted: [...changed.values()].includes(true), changed: [...changed.keys()] }]; // prettier-ignore
    });
  });
}

/**
 * The rows that differ, each with the numbers of its changed nodes. The guide still holds those of the old version until
 * somebody corrects it, so both count.
 */
function changesIn<T extends { readonly id: string; readonly graph: Graph | null }>(
  old: readonly T[],
  now: readonly T[],
  restOf: (row: T) => unknown,
): Map<string, ReadonlySet<number>> {
  // prettier-ignore
  const before = new Map(old.map((row) => [row.id, row]));
  const after = new Map(now.map((row) => [row.id, row]));
  return new Map(
    [...new Set([...before.keys(), ...after.keys()])].flatMap((id) => {
      const [a, b] = [before.get(id), after.get(id)];
      const [nodesOfA, nodesOfB] = [nodesIn(a?.graph), nodesIn(b?.graph)];
      const nodes = new Set([...without(nodesOfA, nodesOfB), ...without(nodesOfB, nodesOfA)]);
      const isSame = a && b && JSON.stringify(restOf(a)) === JSON.stringify(restOf(b));
      return nodes.size === 0 && isSame ? [] : [[id, nodes] as const];
    }),
  );
}
const without = (some: ReadonlyMap<number, string>, others: ReadonlyMap<number, string>) => {
  const known = new Set(others.values());
  return [...some].flatMap(([id, node]) => (known.has(node) ? [] : [id]));
};
/** What each node says and does and what follows it, without the numbers that an update gives anew. */
function nodesIn(graph: Graph | null | undefined): Map<number, string> {
  const { nodes, edges } = graph ?? { nodes: [], edges: [] };
  const own = new Map(nodes.map(({ id, ...node }) => [id, JSON.stringify(node)]));
  const next = Map.groupBy(edges, ({ from }) => from);
  return new Map(
    nodes.map(({ id }) => [id, JSON.stringify([own.get(id), (next.get(id) ?? []).map(({ port, to }) => `${port} ${own.get(to)}`).toSorted()])]), // prettier-ignore
  );
}
