import type {
  Action,
  Check,
  Dialogue,
  Lock,
  Node,
  Participant,
  PlacedItem,
  Position,
  Quest,
  QuestPart,
  Ref,
  Reply,
  Routine,
} from "../../../contract/generated/snapshot.ts";
import { spokenBy } from "../snapshot/markup.ts";
import { clock } from "../publish/conditions.ts";
import type { Spot } from "../publish/document.ts";
import type { Published } from "../publish/site.ts";
import { CheckWording } from "../publish/stories.ts";

const COMPARISONS: Readonly<Record<string, string>> = {
  EqualTo: "is",
  GreaterOrEqualTo: "at least",
  GreaterThan: "above",
  LessOrEqualTo: "at most",
  LessThan: "below",
  containsAny: "one of",
  containsAll: "all of",
};
/** Coordinates in a text are rounded to whole metres. */
const NEAR = 1;

/** The conversations that `talk 7755` or `talk aa11.7755` can mean. */
export function dialoguesWith<T extends { readonly id: string }>(
  digits: string,
  dialogues: readonly T[],
): T[] {
  const [first = "", second] = digits.split(".");
  const begins = (part: number, letters: string) => (id: string) =>
    id.split(".")[part]?.replace("-", "").startsWith(letters);
  const where = (...tests: ((id: string) => boolean | undefined)[]) =>
    dialogues.filter(({ id }) => tests.every((test) => test(id)));
  const own = second === undefined ? where(begins(1, first)) : [];
  return own.length > 0 ? own : where(begins(0, first), begins(1, second ?? ""));
}

/**
 * What the export and the documents say at the places that a written text names, in plain lines:
 *
 * - `talk 7755 #1`: a node of the only conversation whose id has these digits after its dot, or else at its start.
 *   `talk aa11.7755 #1` tells two with the same digits apart
 * - `rule #2` and `rule of "Another Quest" #2`: a node of the rules of a quest
 * - `quest` and `quest of "Another Quest"`: who it needs, its objectives, its variables and where its objects are
 * - `person Old Ada`: their level and what they do at which hours
 * - `near -30, 0, 5`: everything within a metre
 * - `page` and `page people/old-ada`: every text of a published page
 * - `numbers creatures/snapper`: its numbers with their names, such as `health 402`
 * - `drops snapper`: what the creature surely drops, such as `Snapper Fin (2)`
 * - `word Otsoboro`: what the game says about a word of its world
 * - `XP pond` and `XP level 3`: what the creatures of a place give together, and what a level takes in all
 */
export class GuideSources {
  constructor(private readonly site: Published) {}

  get #loaded() {
    return this.site.items.context.loaded;
  }

  /** Throws when the place itself doesn't exist or isn't clear. */
  at(where: string, questName: string): string[] {
    const [, kind = "", rest = ""] = /^(\w+)(?: (.+))?$/.exec(where) ?? [];
    switch (kind) {
      case "talk":
        return this.#talk(rest);
      case "rule":
        return this.#rule(rest, questName);
      case "quest":
        return this.#questLines(this.#quest(/^of "([^"]+)"$/.exec(rest)?.[1] ?? questName));
      case "person":
        return this.#person(rest);
      case "near":
        return this.#near(rest);
      case "page":
        return textsIn(this.#document(rest, questName));
      case "numbers":
        return numbersIn(this.#document(rest, questName));
      case "drops":
        return this.#drops(rest);
      case "word":
        return this.#loaded.snapshot.loreTerms
          .filter(({ spellings }) => spellings.some((one) => one.trim() === rest))
          .flatMap(({ definition }) => definition ?? []);
      case "XP":
        return [`${this.#experience(rest)} XP`];
      default:
        throw new Error(`nobody knows where "${where}" is`);
    }
  }

  /** Who says the nodes of a conversation, by name. Others can join in, and the node names them. */
  speakersOf(where: string): string[] {
    const [, digits = "", numbers = ""] = /^talk (\S+)((?: #\d+)+)$/.exec(where) ?? [];
    const { graph } = this.#dialogue(digits, where);
    const story = this.site.items.context.stories.find((one) => one.graph === graph);
    const holders = (story?.speakers ?? []).flatMap(({ name }) => name?.trim() ?? []);
    const nodes = graph.nodes.filter(({ id }) => numbers.split(" ").includes(`#${id}`));
    const said = nodes.flatMap(
      ({ speakers }) =>
      speakers.length === 0
        ? holders
        : speakers.flatMap((one) => (one.role === "speaker" ? holders : (this.#who(one)?.split(", ") ?? []))), // prettier-ignore
    );
    return [...new Set(said)];
  }

  #quest(name: string): Quest {
    const found = this.#loaded.snapshot.quests.filter((one) => !one.disabled && one.name === name);
    return only(found, `quest "${name}"`);
  }

  #talk(rest: string): string[] {
    const [, digits = "", number] = /^([\w.]+) #(\d+)$/.exec(rest) ?? [];
    const { id, graph } = this.#dialogue(digits, `conversation ${rest}`);
    const story = this.site.items.context.stories.find((one) => one.graph === graph);
    const { holders } = this.site.items.context.world.chain;
    // Nobody holds the text of a sign or of a jellyfish.
    if (story === undefined && holders.get(id)?.some(({ figure }) => figure !== null))
      throw new Error(`nobody whom a player can meet holds talk ${rest}`);
    const reach = this.site.items.context.world.spoken(id, Number(number));
    if (reach.kind === "unavailable")
      throw new Error(`no player can hear talk ${rest}: ${reach.cut.reason}`);
    const speakers = story?.speakers?.flatMap(({ figure }) => figure ?? []) ?? [];
    /** Several people can hold one conversation, and each has their own version of a line. */
    const said = (line: string) =>
      speakers.length === 0 ? [line] : [...new Set(speakers.map(({ facts }) => spokenBy(line, facts)))]; // prettier-ignore
    const nodes = graph.nodes.map((node) => ({ ...node, lines: node.lines.flatMap(said) }));
    return this.#nodeLines(nodes, number, story?.speakers?.[0]?.level ?? 1, null);
  }

  #dialogue(digits: string, what: string): Dialogue {
    const found = dialoguesWith(digits, this.#loaded.snapshot.dialogues);
    if (found.length > 1)
      throw new Error(`these begin with ${digits}: ${found.map(({ id }) => id).join(", ")}`);
    return only(digits === "" ? [] : found, what);
  }

  #rule(rest: string, questName: string): string[] {
    const [, other, number] = /^(?:of "([^"]+)" )?#(\d+)$/.exec(rest) ?? [];
    const quest = this.#quest(other ?? questName);
    return this.#nodeLines(quest.graph?.nodes ?? [], number, 1, quest);
  }

  #nodeLines(
    nodes: readonly Node[],
    number: string | undefined,
    level: number,
    quest: Quest | null,
  ) {
    // prettier-ignore
    const node = nodes.find(({ id }) => String(id) === number);
    if (node === undefined) throw new Error(`there is no node #${number}`);
    const wording = new CheckWording(this.#loaded, level);
    return [
      ...node.lines,
      ...node.replies.flatMap((reply) => [
        this.#reply(reply, wording),
        ...reply.actions.map((one) => this.#action(one)),
      ]),
      ...[node.condition, node.trigger, ...node.branches.map(({ condition }) => condition)].flatMap(
        (check) => (check === null ? [] : this.#check(check, wording)),
      ),
      ...node.actions.map((one) => this.#action(one)),
      ...(quest === null ? [] : [`rule of ${quest.name}`]),
    ];
  }

  #reply({ text, condition, check }: Reply, wording: CheckWording): string {
    const asks = [condition, check].flatMap((one) =>
      one === null ? [] : this.#check(one, wording),
    );
    return asks.length === 0 ? text : `${text} (${asks.join(" and ")})`;
  }

  /** In the words of the pages when they have some, and else member by member. */
  #check(check: Check, wording: CheckWording): string {
    const { kind, negated, comparison, who, subjects, names, questPart, value, name, amount } = check; // prettier-ignore
    const not = negated ? "not " : "";
    if (kind === "all" || kind === "any") {
      const parts = check.checks.map((part) => this.#check(part, wording));
      return `${not}(${parts.join(kind === "all" ? " and " : " or ")})`;
    }
    const words = negated ? null : wording.of(check).text;
    if (words !== null) return words;
    const { during, comparedWith } = check;
    return `${not}${filled([
      kind,
      this.#who(who),
      this.#part(questPart),
      name,
      ...subjects.map((one) => this.#name(one)),
      ...names,
      comparison === null ? null : (COMPARISONS[comparison] ?? comparison),
      value,
      amount,
      comparedWith === null ? null : this.#check(comparedWith, wording),
      during === null ? null : hours(during),
      ...check.checks.map((part) => this.#check(part, wording)),
    ])}`;
  }

  #action({ kind, who, towards, subjects, questPart, name, operation, value, amount }: Action) {
    return filled([
      kind,
      this.#who(who),
      this.#who(towards),
      ...subjects.map((one) => this.#name(one)),
      this.#part(questPart),
      name,
      operation,
      value,
      amount,
    ]);
  }

  #who(who: Participant | null): string | null {
    if (who === null) return null;
    const quest = who.quest === null ? undefined : this.#loaded.rows.quest.get(who.quest.id);
    const object = quest?.objects.find(({ number }) => number === who.questObject);
    const people = object?.people.map((one) => this.#name(one)) ?? [];
    return (
      (who.ref === null ? null : this.#name(who.ref)) ??
      (people.length > 0 ? [...new Set(people)].join(", ") : (object?.name ?? who.name ?? who.role))
    );
  }

  #part(part: QuestPart | null): string | null {
    if (part === null) return null;
    const { objective, phase, event } = part;
    return filled([
      this.#name(part.quest),
      phase === null ? null : `phase ${phase}`,
      objective === null ? null : `objective ${objective}`,
      event === null ? null : `event ${event}`,
    ]);
  }

  #name({ kind, id }: Ref): string {
    const row = this.#loaded.rows[kind].get(id);
    if (row === undefined) return id;
    if ("facts" in row) return row.facts.name ?? id;
    return ("name" in row ? row.name : null) ?? id;
  }

  #questLines({ requiredPeople, objects, phases, variables, journalOnStart }: Quest): string[] {
    return [
      ...(journalOnStart === null ? [] : [journalOnStart]),
      ...requiredPeople.map(({ who, needed }) => `needs ${this.#who(who)} ${needed.join(", ")}`),
      ...phases.flatMap(({ number, journalEntry, objectives }) => [
        ...(journalEntry === null ? [] : [journalEntry]),
        ...objectives.map((one) =>
          filled([
            `objective ${number}.${one.number}`,
            one.name,
            one.optional ? "(optional)" : null,
            one.journalEntry,
          ]),
        ),
      ]),
      ...objects.flatMap(({ number, name, places }) =>
        places.flatMap(({ position }) =>
          position === null
            ? []
            : `object ${number} ${name} at ${[position.x, position.y, position.z].map(Math.round).join(", ")}`,
        ),
      ),
      ...variables.map(({ name, startValue }) => filled(["variable", name, "is", startValue])),
    ];
  }

  #person(name: string): string[] {
    const found = this.#loaded.snapshot.people.filter(({ facts }) => facts.name?.trim() === name);
    if (found.length === 0) throw new Error(`there is no person "${name}"`);
    return found.flatMap(({ facts, routines }) => [
      ...(facts.level.fixed === null ? [] : [`level ${facts.level.fixed}`]),
      ...routines.map(routineLine),
    ]);
  }

  /** The spot of a place that is one, for the map. */
  spotAt(where: string, value: string): Spot | null {
    const numbers = /^near (.+)$/.exec(where)?.[1] ?? /^(?:object .* )?at (.+)$/.exec(value)?.[1];
    if (numbers === undefined) return null;
    const near = spotOf(numbers);
    const { snapshot } = this.#loaded;
    const { world } = this.site.items.context;
    // A bare spot doesn't say on which map it is, but what stands there does.
    const found = [
      ...snapshot.people,
      ...snapshot.placedItems,
      ...snapshot.plants,
      ...snapshot.doors,
      ...snapshot.containers,
      ...snapshot.spawners,
      ...snapshot.entryAreas,
      ...snapshot.dialogues.flatMap(({ speakers }) => speakers),
      ...snapshot.quests.flatMap(({ objects }) => objects.flatMap(({ places }) => places)),
    ].find(({ position }) => isNear(position, near));
    return found?.position == null ? null : world.spot(found.position);
  }

  #near(rest: string): string[] {
    const near = spotOf(rest);
    const { snapshot } = this.#loaded;
    const owned = ({ isOwned, owners }: PlacedItem) =>
      isOwned
        ? `owned by ${owners.map((one) => this.#name(one)).join(", ") || "someone"}`
        : "owned by nobody";
    const lines = [
      ...snapshot.people.map((one) => [one.position, one.facts.name] as const),
      ...snapshot.placedItems.map(
        (one) => [one.position, `${this.#name(one.item)}, ${owned(one)}`] as const,
      ),
      ...snapshot.plants.map(({ position, item }) => [position, item && this.#name(item)] as const),
      ...snapshot.doors.map(
        ({ position, name, lock, lockedDuring }) =>
          [
            position,
            [name ?? "door", this.#lock(lock), ...(lockedDuring === null ? [] : [`locked ${hours(lockedDuring)}`])].join(", "), // prettier-ignore
          ] as const,
      ),
      ...snapshot.containers.map(
        ({ position, name, lock, items }) =>
          [
            position,
            [name ?? "container", this.#lock(lock), ...items.map(({ ref, count }) => `${this.#name(ref)} (${count})`)].join(", "), // prettier-ignore
          ] as const,
      ),
      ...snapshot.places.map(({ position, name }) => [position, name] as const),
      ...snapshot.dialogues.flatMap(({ id, speakers }) =>
        speakers.map(
          ({ position, objectName }) => [position, `${objectName}, talk ${id}`] as const,
        ),
      ),
      ...snapshot.entryAreas.map(
        ({ position, effects }) =>
          [
            position,
            `area, ${effects.map(({ kind, subjects, text }) => filled([kind, ...subjects.map((one) => this.#name(one)), text])).join(", ")}`, // prettier-ignore
          ] as const,
      ),
      ...snapshot.spawners.map(
        ({ position, stages }) =>
          [
            position,
            `spawns ${stages.flatMap(({ spawns }) => spawns.map(({ character }) => character && this.#character(character))).join(", ")}`, // prettier-ignore
          ] as const,
      ),
    ];
    return lines.flatMap(([position, text]) => (isNear(position, near) ? (text ?? "a row without a name") : [])); // prettier-ignore
  }

  #character({ id }: Ref): string {
    return this.#loaded.rows.character.get(id)?.facts.name ?? id;
  }

  #lock(lock: Lock | null): string {
    if (lock === null) return "no lock";
    return [
      `${lock.state} ${lock.levelName ?? lock.level}`,
      ...(lock.canBePicked ? [] : ["can't be picked"]),
      ...lock.keys.map((one) => this.#name(one)),
    ].join(", ");
  }

  #drops(creature: string): string[] {
    return this.site.items.documents.flatMap(({ versions }) =>
      versions.flatMap(({ name, sources }) =>
        sources.flatMap(({ kind, page, chance, amount }) =>
          kind === "creature" && page?.address === creature && chance.kind === "certain"
            ? [`${name} (${amount.from === amount.to ? amount.from : `${amount.from} to ${amount.to}`})`] // prettier-ignore
            : [],
        ),
      ),
    );
  }

  #experience(rest: string): number {
    const level = /^level (\d+)$/.exec(rest)?.[1];
    if (level !== undefined)
      return Array.from({ length: Number(level) - 1 }, (_, index) =>
        this.#loaded.rules.experienceAfter(index + 1),
      ).reduce((sum, xp) => sum + xp, 0);
    only(this.site.places.documents.filter(({ address }) => address === rest), `place ${rest}`); // prettier-ignore
    return this.site.cast.creatures.reduce(
      (sum, { places, forms }) =>
        places.reduce((own, { place, count, level: at, chance }) => {
          if (place.address !== rest || chance.kind !== "certain") return own;
          const form = forms.find((one) => one.level === at.from);
          return own + count * (form?.experience ?? 0);
        }, sum),
      0,
    );
  }

  #document(path: string, questName: string): unknown {
    const { items, places, cast, spells, factions, quests } = this.site;
    const folders: Readonly<Record<string, readonly { address: string }[]>> = {
      items: items.documents,
      places: places.documents,
      people: cast.people,
      creatures: cast.creatures,
      spells,
      factions: factions.factions,
      quests: quests.documents,
    };
    const [folder = "", address] = path.split("/");
    const found =
      path === ""
        ? quests.documents.filter(({ name }) => name === questName)
        : (folders[folder] ?? []).filter((one) => one.address === address);
    return only(found, `page ${path || questName}`);
  }
}

type Metres = Pick<Position, "x" | "y" | "z">;

function spotOf(numbers: string): Metres {
  const [x, y, z, ...more] = numbers.split(", ").map(Number);
  if (x === undefined || y === undefined || z === undefined || more.length > 0)
    throw new Error(`"${numbers}" is no spot`);
  return { x, y, z };
}

const isNear = (at: Position | null, { x, y, z }: Metres): boolean =>
  at !== null && [at.x - x, at.y - y, at.z - z].every((metres) => Math.abs(metres) <= NEAR);

function routineLine({ name, activity, during, onAtStart }: Routine): string {
  return filled([
    activity,
    during === null ? "always" : hours(during),
    name,
    onAtStart ? null : "(off at the start)",
  ]);
}

const hours = ({ from, to }: { readonly from: number; readonly to: number }) =>
  `${clock(from)} to ${clock(to)}`;

const filled = (parts: readonly (string | number | null)[]): string =>
  parts.filter((part) => part !== null && part !== "").join(" ");

function only<T>(found: readonly T[], what: string): T {
  const [first] = found;
  if (first === undefined) throw new Error(`there is no ${what}`);
  if (found.length > 1) throw new Error(`there is more than one ${what}`);
  return first;
}

/** Every number of a page behind the name that the document gives it. */
function numbersIn(value: unknown): string[] {
  if (typeof value !== "object" || value === null) return [];
  return Object.entries(value).flatMap(([name, one]) =>
    typeof one === "number" ? [`${name} ${one}`] : numbersIn(one),
  );
}

function textsIn(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (typeof value !== "object" || value === null) return [];
  return Object.values(value).flatMap(textsIn);
}
