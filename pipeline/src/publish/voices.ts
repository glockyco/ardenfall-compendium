import type { Check, Dialogue, Person } from "../../../contract/generated/snapshot.ts";

// One line that someone says about themselves, for their page. The rule prefers a line in which they say who they
// are, what they do or what they care about, and it only reads what a stranger can hear before any quest.

/** What a player has to have done or be to hear a line. It would give away how something ends. */
const LATER = new Set<Check["kind"]>([
  "questState",
  "questPhase",
  "questObjective",
  "questVariable",
  "questEvent",
  "dead",
  "bounty",
  "relationship",
  "factionStanding",
  "factionStance",
  "hostility",
  "enemy",
  "rumour",
  "areaCleared",
  "pickpocketed",
  "damaged",
  "globalVariable",
  "never",
]);

function isLater(check: Check | null): boolean {
  if (check === null || check.negated) return false;
  if (LATER.has(check.kind)) return check.value !== "False" && check.value !== "unstarted";
  if (check.kind === "any") return check.checks.length > 0 && check.checks.every(isLater);
  return check.checks.some(isLater);
}

/** The lines that a stranger can hear, with the number of steps to each. */
function* heardBy({ graph: { nodes, edges } }: Dialogue): Iterable<readonly [string, number]> {
  const known = new Map(nodes.map((node) => [node.id, node]));
  const steps = new Map<number, number>();
  const queue = nodes.filter(({ entry, condition }) => entry && !isLater(condition));
  for (const { id } of queue) steps.set(id, 0);
  // A queue also visits what is added while it is walked.
  for (const node of queue) {
    const step = steps.get(node.id) ?? 0;
    const closed = new Set(
      [...node.replies, ...node.branches]
        .filter(({ condition }) => isLater(condition))
        .map(({ port }) => port),
    );
    if (node.speakers.every(({ role }) => role === "speaker"))
      for (const line of node.lines) yield [line, step];
    for (const { from, to, port } of edges) {
      const next = known.get(to);
      if (from !== node.id || next === undefined || steps.has(to)) continue;
      if (closed.has(port ?? "") || isLater(next.condition)) continue;
      steps.set(to, step + 1);
      queue.push(next);
    }
  }
}

/** Without what they do while they speak, and with the quotes of a keyboard. */
const spoken = (line: string) =>
  line
    .replace(/\*[^*]*\*/g, " ")
    .replace(/<\/?\w+>/g, "")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/\u2026/g, "...")
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\s+/g, " ")
    .trim();

/** The whole line, or its first one or two sentences when it goes on about something else. */
function openingsOf(text: string): string[] {
  const sentences = text.match(/[^.!?]+(?:[.!?]+["']?|$)\s*/g) ?? [];
  const openings = [text, sentences.slice(0, 1).join(""), sentences.slice(0, 2).join("")];
  return [...new Set(openings.map((opening) => opening.trim()))];
}

const count = (text: string, words: RegExp) => text.match(words)?.length ?? 0;

/** They say who they are. */
const WHO =
  /\b(?:My name is|I(?:'m| am) (?:the|a|an|nobody|kin|just|working|[A-Z])|I(?:'ve| have) (?:been|lived|run)|I was (?:born|raised)|I became)\b/g;
/** They say what they do or care about. */
const DOES =
  /\b(?:I|[Ww]e) (?:only |primarily |merely |still )?(?:work|keep|make|weave|gather|craft|raise|run|tend|trade|love|carve|sell|grow|hold|remember|miss|serve|spoke)\b/g;
const HEART =
  /\b(?:once|years|decades|generations|life|born|raised|father|mother|wife|husband|son|daughter|family|blood|dreams?|solitude|proud|home|honest|people|village|sea|humble|destiny|misfortune|craft|eldest|counsel)\b/gi;
/** Business, directions and small talk. */
const BUSINESS =
  /\b(?:north|south|east|west|bring|follow|reward|return|come back|take this|here(?:'s| is)|thank|purchase|for sale|a look|ask (?:her|him|someone)|help|suppose|afraid|I am told|deal|wait|closed|mood|like I said|as I have (?:said|spoken))\b/gi;
/** What gives away an end or only makes sense after an event. */
const TELLING =
  /\b(?:dead|die[ds]?|kill\w*|murder\w*|slain|slew|corpses?|bodies|quest|now that|since you|had you|gone|blasted|abduct\w*|vanish\w*|disappear\w*|unharmed|settled again|leave me be|run-in)\b/i;

const ENOUGH = 6.5;

function worthOf(text: string, name: string, step: number): number {
  if (text.length < 45 || text.length > 230 || /[[\]{}<>*]/.test(text)) return 0;
  if (!/\b(?:I|my|we|our)\b/i.test(text) || TELLING.test(text)) return 0;
  const names = name.split(" ").filter((word) => word.length > 3);
  const you = count(text, /\byou(?:r|'re|'ve)?\b/gi);
  return (
    Math.min(1, count(text, WHO)) * 4 +
    Math.min(1, count(text, DOES)) * 3 +
    (names.some((word) => text.includes(word)) ? 3 : 0) +
    Math.min(3, count(text, /\b(?:I|my|me|mine|we|our)\b/gi)) +
    Math.min(2, count(text, HEART)) * 2 +
    (text.length >= 70 && text.length <= 190 ? 2 : 0) -
    count(text, BUSINESS) * 3 -
    (you > 1 ? you * 2 : 0) -
    (/^[^.!]*\?$/.test(text) ? 3 : 0) -
    step * 0.2
  );
}

/** Reads the lines of everyone once, because a line that several people say belongs to nobody. */
export class Voices {
  readonly #dialogues: ReadonlyMap<string, Dialogue>;
  readonly #uses = new Map<string, number>();

  constructor(dialogues: readonly Dialogue[]) {
    this.#dialogues = new Map(dialogues.map((dialogue) => [dialogue.id, dialogue]));
    for (const { graph } of dialogues)
      for (const line of new Set(graph.nodes.flatMap(({ lines }) => lines)))
        this.#uses.set(line, (this.#uses.get(line) ?? 0) + 1);
  }

  /** Null for someone who says nothing that would tell a player who they are. */
  of({ facts: { name, dialogues } }: Person): string | null {
    let best: { text: string; worth: number } | null = null;
    for (const { id } of dialogues) {
      const dialogue = this.#dialogues.get(id);
      if (dialogue === undefined || dialogue.quest !== null) continue;
      for (const [line, step] of heardBy(dialogue)) {
        if ((this.#uses.get(line) ?? 0) > 1) continue;
        for (const text of openingsOf(spoken(line))) {
          const worth = worthOf(text, name ?? "", step);
          if (worth >= ENOUGH && worth > (best?.worth ?? 0)) best = { text, worth };
        }
      }
    }
    return best?.text ?? null;
  }
}
