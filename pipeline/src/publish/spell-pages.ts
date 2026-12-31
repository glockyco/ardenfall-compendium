import type { Item, Spell } from "../../../contract/generated/snapshot.ts";
import type { LoadedSnapshot } from "../snapshot/load.ts";
import { shownText, slug } from "./text.ts";

/** The name and address of the page of a spell. */
export interface SpellPage {
  readonly spell: Spell;
  readonly address: string;
  readonly name: string;
  readonly addition: string | null;
  /** Whether a player can get an item that casts it. */
  readonly obtainable: boolean;
}

/** The pages of the spells that some items cast. A spell without a name gets none. */
export function spellPages(
  { rows }: LoadedSnapshot,
  items: readonly Item[],
  /** The ids of the items that a player can get. */
  shown: ReadonlySet<string>,
): Map<string, SpellPage> {
  const casting = new Map<Spell, { readonly slot: string; readonly item: Item }[]>();
  for (const item of items) {
    for (const slot of ["primary", "secondary"] as const) {
      const spell = rows.spell.get(item.spell?.[slot]?.ref.id ?? "");
      if (spell === undefined) continue;
      casting.set(spell, [...(casting.get(spell) ?? []), { slot, item }]);
    }
  }
  const usesOf = (spell: Spell) => casting.get(spell) ?? [];
  const isObtainable = (spell: Spell) => usesOf(spell).some(({ item }) => shown.has(item.id));
  const itemsOf = (spell: Spell) => usesOf(spell).map(({ item }) => shownText(item.name) ?? "");
  const named = [...casting.keys()].flatMap((spell) => {
    const name = shownText(spell.name);
    return name === null ? [] : [{ spell, name }];
  });
  // The game calls some spells by the name of another one. A player knows them by the name of the item.
  const hasName = ({ spell, name }: (typeof named)[number]) =>
    itemsOf(spell).some((item) => item.includes(name));
  const known = named.map((one) => {
    const isBorrowed = !hasName(one) && named.some((other) => other.name === one.name && hasName(other)); // prettier-ignore
    const own = isBorrowed
      ? itemsOf(one.spell)
          .map(spellIn)
          .find((name) => name !== null)
      : null;
    return own == null ? one : { ...one, name: own };
  });
  const pages = new Map<string, SpellPage>();
  for (const [address, same] of Map.groupBy(known, ({ name }) => slug(name))) {
    // The two attacks of a stave with one name are one spell to a player.
    const [first] = same;
    const isOneStave = usesOf(first!.spell).some(({ item }) =>
      same.every(({ spell }) => usesOf(spell).some((use) => use.item === item)),
    );
    if (isOneStave) {
      for (const { spell, name } of same)
        pages.set(spell.id, {
          spell,
          address,
          name,
          addition: null,
          obtainable: isObtainable(spell),
        });
      continue;
    }
    const only = (words: readonly string[]) => (new Set(words).size === 1 ? words[0] : undefined);
    const differences: ((spell: Spell) => string | null | undefined)[] = [
      () => null,
      (spell) => {
        const slot = only(usesOf(spell).map((use) => use.slot));
        return slot === undefined ? undefined : `${slot} attack`;
      },
      ({ skill }) => shownText(rows.stat.get(skill?.id ?? "")?.name ?? null) ?? undefined,
      (spell) => {
        const [use] = usesOf(spell);
        const item = shownText(use?.item.name ?? null);
        return use === undefined || item === null ? undefined : `${use.slot} attack of ${item}`;
      },
    ];
    const additions = differences
      .map((read) => same.map(({ spell }) => read(spell)))
      .find(
        (words) =>
          !words.includes(undefined) &&
          new Set(words.map((word) => slug(word ?? ""))).size === same.length,
      );
    if (additions === undefined) {
      const ids = same.map(({ spell }) => spell.id).join(", ");
      throw new Error(`Nothing that a player sees tells these spells apart: ${ids}`);
    }
    for (const [at, { spell, name }] of same.entries()) {
      const addition = additions[at] ?? null;
      const full = addition === null ? address : `${address}-${slug(addition)}`;
      pages.set(spell.id, {
        spell,
        address: full,
        name,
        addition,
        obtainable: isObtainable(spell),
      });
    }
  }
  return pages;
}

/** The spell in the name of an item, such as `Ball of Light` in `Slate of Greater Ball of Light`. */
const spellIn = (item: string): string | null =>
  /^(?:Slate|Scroll|Stave) of (?:(?:Lesser|Standard|Greater|Supreme) )?(.+)$/.exec(item)?.[1] ??
  null;
