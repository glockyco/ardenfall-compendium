import type { AchievementLink, GuideLink, GuideText } from "../publish/document.ts";
import type { Published } from "../publish/site.ts";
import type { Guide, Passage } from "./parse.ts";

const NOTHING = {
  item: null,
  place: null,
  cast: null,
  spell: null,
  quest: null,
  achievement: null,
  faction: null,
  version: null,
} as const;
type Page = Omit<GuideLink, "text">;
interface Named {
  readonly name: string;
  /** Such as `people/old-ada`. */
  readonly path: string;
  readonly page: Page;
  /** Whether a text can also name several, such as `Snappers`. */
  readonly isKind: boolean;
}

/** Every name that has a page, and what a text can call someone for short. */
export class Names {
  readonly #byPath: ReadonlyMap<string, Named>;
  readonly #byName: ReadonlyMap<string, readonly Named[]>;
  /** Names without a link, which hold the name of something else, such as `Westford Millers`. */
  readonly #factions: readonly string[];
  /** The groups by their names, and `Millers` for `Westford Millers` when no other one has that word. */
  readonly #groups: readonly Named[];

  /** Only a text about achievements finds their names, because many are plain words, such as `Thief`. */
  constructor(
    { items, places, cast, spells, quests, factions }: Published,
    achievements: readonly AchievementLink[],
    areFound = false,
  ) {
    const all: Named[] = [
      // Nearly every quest pays money.
      ...items.documents
        .filter(({ type }) => type !== "Money")
        .flatMap(({ name, address, versions }) =>
          [
            ...new Map([
              [name, null],
              ...versions.filter((own) => own.name !== name).map((own) => [own.name, own.label] as const), // prettier-ignore
            ]),
          ].map(([own, version]) => ({
            name: own,
            path: `items/${address}`,
            page: { ...NOTHING, item: { name, address }, version },
            isKind: true,
          })),
        ),
      ...places.documents.map(({ name, address }) => ({
        name,
        path: `places/${address}`,
        page: { ...NOTHING, place: { kind: "place" as const, name, address } },
        isKind: false,
      })),
      ...[...cast.people, ...cast.creatures].map(({ kind, name, address }) => ({
        name,
        path: `${kind === "person" ? "people" : "creatures"}/${address}`,
        page: { ...NOTHING, cast: { kind, name, address } },
        isKind: kind === "creature",
      })),
      ...spells.map(({ name, address }) => ({
        name,
        path: `spells/${address}`,
        page: { ...NOTHING, spell: { name, address } },
        isKind: false,
      })),
      ...quests.documents.map(({ name, address }) => ({
        name,
        path: `quests/${address}`,
        page: { ...NOTHING, quest: { name, address } },
        isKind: false,
      })),
    ];
    const awards = achievements.map(({ name, address }) => ({
      name,
      path: `achievements/${address}`,
      page: { ...NOTHING, achievement: { name, address } },
      isKind: false,
    }));
    this.#byPath = new Map([...all, ...awards].map((named) => [named.path, named]));
    const words = Map.groupBy(
      all.flatMap((named) => wordsOf(named.name).map((word) => ({ word, named }))),
      ({ word }) => word,
    );
    // `Ada` for `Old Ada`, when no other name holds the word. A place can bear it, such as `Ada's Mill`.
    const short = all.flatMap((named) =>
      named.path.startsWith("people/")
        ? wordsOf(named.name)
            .filter(
              (word) =>
                word.length > 2 &&
                word !== named.name &&
                words
                  .get(word)!
                  .every(
                    (other) =>
                      other.named === named ||
                      (other.named.path.startsWith("places/") && other.named.name !== word),
                  ),
            )
            .map((name) => ({ ...named, name }))
        : [],
    );
    // `Miller Ada` for `Old Miller Ada`.
    const ends = all.flatMap((named) =>
      named.path.startsWith("people/")
        ? named.name
            .split(" ")
            .map((_, index, parts) => parts.slice(index).join(" "))
            .slice(1, -1)
            .filter((name) => /^\p{Lu}/u.test(name))
            .map((name) => ({ ...named, name }))
        : [],
    );
    this.#byName = Map.groupBy([...all, ...short, ...ends, ...(areFound ? awards : [])], ({ name }) => name); // prettier-ignore
    this.#factions = factions.factions
      .map(({ name }) => name)
      .filter((name) => !this.#byName.has(name));
    const shortOf = (name: string) => name.split(" ").slice(1).join(" ");
    const shorts = Map.groupBy(factions.factions, ({ name }) => shortOf(name));
    this.#groups = factions.factions.flatMap(({ name, address }) => {
      const short = shortOf(name);
      const names = short !== "" && shorts.get(short)!.length === 1 ? [name, short] : [name];
      const page = { ...NOTHING, faction: { name, address } };
      return names.map((one) => ({ name: one, path: `factions/${address}`, page, isKind: false }));
    });
  }

  /** The groups whose opinion of a player a text tells of, such as `+30 reputation with Westford`. */
  #standings(text: string) {
    return this.#groups.flatMap(({ name, path, page }) =>
      placesOf(name, text)
        .filter(({ from }) => /\breputation\b[^.:]* with (?:the )?$/.test(text.slice(0, from)))
        .map((spot) => ({ ...spot, path, page })),
    );
  }

  /** Whether a page has this path, such as `people/old-ada`. */
  has(path: string): boolean {
    return this.#byPath.has(path);
  }

  /** The names in the texts of one step. Each page is linked where the step names it first. */
  linker({ names, name: own }: Guide): (passage: Passage) => GuideText {
    const done = new Set([
      `quest ${own}`,
      ...(this.#byName.get(own)?.map(({ path }) => path) ?? []),
    ]);
    // A text can also give someone a name that no document has.
    const known = [...new Set([...this.#byName.keys(), ...names.keys()])].sort(
      (a, b) => b.length - a.length,
    );
    return ({ text, mark }) => {
      const standings = this.#standings(text);
      const taken = [...standings, ...this.#factions.flatMap((name) => placesOf(name, text))];
      const links: { from: number; link: GuideLink }[] = [];
      for (const { from, found, path, page } of standings) {
        if (done.has(path)) continue;
        done.add(path);
        links.push({ from, link: { text: found, ...page } });
      }
      for (const name of known) {
        const isKind = (this.#byName.get(name) ?? []).some((one) => one.isKind);
        const spots = placesOf(name, text, isKind).filter(
          ({ from, to }) => !taken.some((other) => from < other.to && to > other.from),
        );
        const [first] = spots;
        if (first === undefined) continue;
        // Also a page that is linked already keeps its words, so that no shorter name is found in them.
        taken.push(...spots);
        // Such as a word that is also the name of an item.
        if (names.get(name) === "none") continue;
        const { path, page } = this.#only(name, names);
        const key = page.quest === null ? path : `quest ${page.quest.name}`;
        if (done.has(key)) continue;
        done.add(key);
        links.push({ from: first.from, link: { text: first.found, ...page } });
      }
      return {
        mark,
        text,
        links: links.toSorted((a, b) => a.from - b.from).map(({ link }) => link),
      };
    };
  }

  #only(name: string, chosen: ReadonlyMap<string, string>): Named {
    const wanted = chosen.get(name);
    if (wanted !== undefined) {
      const one = this.#byPath.get(wanted);
      if (one === undefined) throw new Error(`"${name}" has no page ${wanted}`);
      return one;
    }
    const found = this.#byName.get(name)!;
    const [first] = found;
    if (new Set(found.map(({ path }) => path)).size > 1)
      throw new Error(
        `"${name}" can mean ${found.map(({ path }) => path).join(" or ")}. Say which with <!-- name: ${name} = ${first!.path} -->`,
      );
    return first!;
  }
}

const wordsOf = (name: string): string[] => name.match(/\p{Lu}[\p{L}'-]*/gu) ?? [];

/** Where a name stands as whole words. Of a kind of thing there can be several, such as `Potions of Speed`. */
function placesOf(name: string, text: string, isKind = false) {
  const words = name.replace(/[\\^$.*+?()[\]{}|]/g, "\\$&");
  const several = isKind ? words.replace(/(?= of )|$/, "s?") : words;
  const whole = new RegExp(`(?<![\\p{L}\\d])${several}(?![\\p{L}\\d])`, "gu");
  return [...text.matchAll(whole)].map(({ index, 0: found }) => ({
    from: index,
    to: index + found.length,
    found,
  }));
}
