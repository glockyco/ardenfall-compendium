import type { PublishedItems } from "./items.ts";
import { itemKey, recipeKey } from "../reach/keys.ts";
import { all, fact } from "../reach/solver.ts";
import { isMoney } from "../rules/money.ts";
import { shownItemName } from "../rules/names.ts";
import { questName } from "./quests.ts";
import { shownText } from "./text.ts";

/** Finds the names of what a page must not mention, because the site doesn't have it. */
export class HiddenNames {
  readonly #quests: ReadonlySet<string>;
  /** Every name by its first word, the longest first. */
  readonly #names = new Map<
    string,
    { readonly words: readonly string[]; readonly name: string }[]
  >();
  readonly #published = new Set<string>();
  /** What only a written text may say: the words of the names of everyone whom the site has, such as `Ada`. */
  readonly #short: Set<string>;

  constructor(
    { context, shown, documents, spells, inFiles }: PublishedItems,
    spoken: ReadonlySet<string>,
    /** Whether the names of what only the files of the game have count too, which only its own pages may say. */
    takesFiles: boolean,
  ) {
    this.#short = new Set(spoken);
    const { loaded, world } = context;
    const { snapshot, rows } = loaded;
    const { chain } = world;
    const hidden = new Set<string>();
    /** Many things share a name, and it is enough that the site has one of them. */
    const sort = (name: string | null, isPublished: boolean): void => {
      const words = shownText(name);
      if (words !== null) (isPublished ? this.#published : hidden).add(words);
    };
    for (const { name, versions, obtainable } of documents)
      if (obtainable || takesFiles)
        for (const one of [name, ...versions.map((version) => version.name)]) sort(one, true);
    for (const item of snapshot.items)
      sort(
        shownItemName(rows, item),
        isMoney(item) || shown.has(item.id) || (takesFiles && inFiles.has(item.id)),
      );
    for (const { facts, key } of chain.figures) {
      const isShown = world.isShown(fact(key));
      if (!facts.randomName) sort(facts.name, isShown);
      if (isShown) for (const word of wordsOf(facts.name ?? "")) this.#short.add(word);
      // A template for people can have the name of their race.
      sort(rows.race.get(facts.race?.id ?? "")?.name ?? null, isShown);
    }
    // Whoever creates a character reads both names of a race.
    for (const { name, races } of snapshot.playableRaces)
      for (const one of [name, ...races.map(({ id }) => rows.race.get(id)?.name ?? null)])
        sort(one, true);
    for (const { facts } of snapshot.characters) if (!facts.randomName) sort(facts.name, false);
    for (const holders of chain.holders.values())
      for (const { name, figure, need } of holders)
        if (figure === null) sort(name, world.isShown(need));
    for (const container of snapshot.containers) {
      const isShown = world.conditionsOf("container", container) !== null;
      const { name, body } = container;
      sort(name, isShown);
      const facts = body === null ? undefined : rows.character.get(body.character.id)?.facts;
      if (facts !== undefined && !facts.randomName) sort(facts.name, isShown);
    }
    for (const door of snapshot.doors) sort(door.name, world.conditionsOf("door", door) !== null);
    const quests = new Set<string>();
    for (const quest of snapshot.quests) {
      const isShown = world.isShown(chain.quest(quest));
      sort(quest.name, isShown && questName(quest) !== null);
      const name = world.questName(quest);
      if (name !== null) quests.add(name);
    }
    this.#quests = quests;
    for (const recipe of snapshot.recipes) {
      const need = all(fact(recipeKey(recipe.id)), chain.recipe(recipe));
      sort(recipe.name, takesFiles || world.isShown(need));
    }
    for (const spell of snapshot.spells) {
      const casting = snapshot.items.filter(
        (item) =>
          item.spell?.primary?.ref.id === spell.id || item.spell?.secondary?.ref.id === spell.id,
      );
      sort(
        spell.name,
        casting.some(({ id }) => world.isShown(fact(itemKey(id)))),
      );
    }
    // Some pages call a spell as its items do.
    for (const { name, obtainable } of spells.values()) sort(name, obtainable || takesFiles);
    const places = new Set(world.pages.map(({ name }) => name));
    for (const { name } of [...snapshot.places, ...snapshot.cells, ...snapshot.crimeRegions])
      sort(name, places.has(shownText(name) ?? ""));

    for (const name of new Set([...hidden, ...this.#published])) {
      const words = wordsOf(name);
      const [first] = words;
      if (first !== undefined)
        this.#names.set(first, [...(this.#names.get(first) ?? []), { words, name }]);
    }
    for (const names of this.#names.values()) names.sort((a, b) => b.words.length - a.words.length);
  }

  /** A quest has no page yet, so only its class says whether a page may name it. */
  isQuest(name: string): boolean {
    return this.#quests.has(name);
  }

  /** The longest name that begins with a word and goes on as a text does behind this place. */
  #at(first: string, words: readonly string[], at: number) {
    return this.#names
      .get(first)
      ?.find((one) => one.words.every((word, next) => next === 0 || words[at + next] === word));
  }

  /**
   * The first name in a text that belongs to nothing on the site. A longer one covers those within it. A text
   * that someone wrote can call people by a part of their name.
   */
  in(text: string, isWritten: boolean): string | null {
    const words = wordsOf(text);
    for (let at = 0; at < words.length; at++) {
      const word = words[at]!;
      // Several of a thing that the site has, such as `Potions of Speed`, cover what they are potions of.
      const several = word.endsWith("s") ? this.#at(word.slice(0, -1), words, at) : undefined;
      if (several !== undefined && this.#published.has(several.name)) {
        at += several.words.length - 1;
        continue;
      }
      const found = this.#at(word, words, at);
      if (found === undefined) continue;
      const isKnown = this.#published.has(found.name) || (isWritten && this.#short.has(found.name)); // prettier-ignore
      if (!isKnown) return found.name;
      at += found.words.length - 1;
    }
    return null;
  }
}

function wordsOf(text: string): string[] {
  return text.match(/[\p{L}\p{N}]+/gu) ?? [];
}
