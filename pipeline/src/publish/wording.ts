/**
 * What a player says for a step of a quest, such as `you have lit the lamp` for `you complete "Light the wick" and
 * "Close the glass"`. The journal names tasks that no walkthrough has and that nobody remembers. The words come from
 * `moments/list.md` of the guides.
 */
export class Wording {
  readonly #asked = new Map<string, boolean>();

  constructor(private readonly said: ReadonlyMap<string, string>) {}

  /** The words for a clause of one quest or several. A list that says nothing about it leaves it as it is. */
  of(clause: string, quests: readonly string[], namesTask: boolean): string {
    this.#asked.set(clause, namesTask);
    const words = this.said.get(clause);
    if (words === undefined) return clause;
    const [only, ...others] = quests;
    // Words about several quests name each of them where it belongs.
    return only === undefined || others.length > 0 || words.includes('"')
      ? words
      : `${words} in the quest "${only}"`;
  }

  /** What the list has to say after an update of the game. Nothing without a list, as for the Demo. */
  problems(): string[] {
    if (this.said.size === 0) return [];
    const untold = [...this.#asked].filter(([clause, isTask]) => isTask && !this.said.has(clause));
    const old = [...this.said.keys()].filter((clause) => !this.#asked.has(clause));
    return [
      ...untold.map(([clause]) => `moments: nothing says how a player calls "moment: ${clause}"`),
      ...old.map((clause) => `moments: no page needs "moment: ${clause}" anymore`),
    ];
  }
}
