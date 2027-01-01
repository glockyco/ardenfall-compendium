/**
 * What a player says for a step of a quest, such as `you have lit the lamp` for `you complete "Light the wick" and
 * "Close the glass"`. The journal names tasks that no walkthrough has and that nobody remembers. The words come from
 * `moments/list.md` of the guides.
 */
export class Wording {
  readonly #asked = new Map<string, boolean>();
  readonly #deeds = new Set<string>();
  readonly #places = new Set<string>();

  constructor(
    private readonly said: ReadonlyMap<string, string>,
    /** The same for what a quest remembers, such as `FreedGoose in the quest "Lost Goose"`. */
    private readonly done: ReadonlyMap<string, string> = new Map(),
    /** What a player calls a spot of a quest, such as `in the mill` for `Spot 2 in the quest "Lost Goose"`. */
    private readonly spots: ReadonlyMap<string, string> = new Map(),
  ) {}

  /** Where a spot of a quest is. One without words keeps the name that the game gives it, and `problems` tells. */
  where(spot: string, quest: string): string {
    const clause = `${spot} in the quest "${quest}"`;
    this.#places.add(clause);
    return this.spots.get(clause) ?? `at ${spot}`;
  }

  /**
   * What a player has done, by what a quest remembers of it. Two of them that differ only for the game, such as
   * `LitBefore or LitAfter`, can have words together. One without words keeps the name that the game gives it, and
   * `problems` tells.
   */
  deeds(quest: string, deeds: readonly string[], last: "and" | "or"): string[] {
    const clauseOf = (deed: string) => `${deed} in the quest "${quest}"`;
    const lists = [...this.done.keys()]
      .flatMap((clause) =>
        clause.endsWith(clauseOf("")) ? [clause.slice(0, -clauseOf("").length).split(" or ")] : [],
      ) // prettier-ignore
      .filter((all) => last === "or" && all.length > 1)
      // A shorter list can be a part of a longer one.
      .toSorted((a, b) => b.length - a.length);
    const rest = new Set(deeds);
    const together = lists.filter((all) => all.every((one) => rest.has(one)) && all.every((one) => rest.delete(one))); // prettier-ignore
    return [...new Set([...together.map((all) => all.join(" or ")), ...rest])].map((deed) => {
      const clause = clauseOf(deed);
      this.#deeds.add(clause);
      return this.done.get(clause) ?? deed;
    });
  }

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

  /** What the list has to say after an update of the game. Nothing without a list. */
  problems(): string[] {
    if (this.said.size + this.done.size + this.spots.size === 0) return [];
    const untold = [...this.#asked].filter(([clause, isTask]) => isTask && !this.said.has(clause));
    const old = [...this.said.keys()].filter((clause) => !this.#asked.has(clause));
    return [
      ...untold.map(([clause]) => `moments: nothing says how a player calls "moment: ${clause}"`),
      ...old.map((clause) => `moments: no page needs "moment: ${clause}" anymore`),
      ...[...this.#deeds].filter((clause) => !this.done.has(clause)).map((clause) => `moments: nothing says how a player calls "deed: ${clause}"`), // prettier-ignore
      ...[...this.#places].filter((clause) => !this.spots.has(clause)).map((clause) => `moments: nothing says how a player calls "spot: ${clause}"`), // prettier-ignore
      ...[...this.spots.keys()].filter((clause) => !this.#places.has(clause)).map((clause) => `moments: no page needs "spot: ${clause}" anymore`), // prettier-ignore
      ...[...this.done.keys()].filter((clause) => !this.#deeds.has(clause)).map((clause) => `moments: no page needs "deed: ${clause}" anymore`), // prettier-ignore
    ];
  }
}
