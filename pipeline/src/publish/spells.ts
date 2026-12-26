import type { Spell } from "../../../contract/generated/snapshot.ts";
import type { Casting, SpellDocument, Summoned } from "./document.ts";
import { nameOfCharacter } from "./cast.ts";
import { easiestSource, wayOf } from "./easiest.ts";
import { summonedAt } from "./fights.ts";
import type { PublishedItems } from "./items.ts";
import {
  growsWithSkill,
  growthNote,
  growthOf,
  isSameForAll,
  scaledLevels,
  summonTime,
  valueAt,
} from "./spell-numbers.ts";
import type { SpellPage } from "./spell-pages.ts";
import { percent, shownText } from "./text.ts";
import { versionName } from "./version-name.ts";

const SLOTS = [
  ["primary", "Primary"],
  ["secondary", "Secondary"],
] as const;

/** The pages of spells. A player casts one only with an item, so each strength is that of an item. */
export function publishSpells({ context, pageOf, spells }: PublishedItems): SpellDocument[] {
  const { snapshot, rows } = context.loaded;
  const castings = new Map<
    string,
    Map<string, { casting: Casting; strength: readonly number[]; slot: string }>
  >();
  for (const { id, spell } of snapshot.items) {
    const page = pageOf.get(id);
    if (spell === null || page === undefined) continue;
    const { document, version } = page;
    const { facts } = version;
    const isDouble = spell.primary !== null && spell.secondary !== null;
    for (const [member, slot] of SLOTS) {
      const cast = spell[member];
      if (cast === null || !spells.has(cast.ref.id)) continue;
      const lines = facts.effects.filter(({ when }) => when === slot || when === null);
      if (lines.length === 0 && facts.effects.length > 0)
        throw new Error(`The tooltip of ${version.name} has nothing for ${member}.`);
      const source = easiestSource(version.sources, context.world);
      const { name: itemName } = version;
      const casting: Casting = {
        item: { name: version.name, address: document.address },
        version: versionName(document, version),
        type: document.type,
        slot: isDouble ? slot : null,
        effects: lines.map(({ text }) => text),
        manaCost: facts.manaCost ?? 0,
        cooldown: facts.cooldown,
        minimumSkill: (facts.skill?.minimum ?? 0) > 0 ? (facts.skill?.minimum ?? null) : null,
        source,
        way: source && wayOf(source, { name: null, itemName, type: document.type }, context),
        summons: summonedBy(
          context,
          spells.get(cast.ref.id)?.spell,
          cast.levels,
          spell.minimumSkill,
        ),
        unconfirmed: version.unconfirmed,
      };
      // Rows that share a version are one item to a player.
      const address = spells.get(cast.ref.id)?.address ?? "";
      const known = castings.get(address) ?? new Map();
      const key = JSON.stringify([document.address, version.name, version.label, slot]);
      // The first attack of a stave tells its strength, and the second one follows it.
      const isSecond = member === "secondary" && spells.get(spell.primary?.ref.id ?? "")?.address === address; // prettier-ignore
      const strength = (isSecond ? spell.primary : cast)?.levels ?? cast.levels;
      if (!known.has(key)) known.set(key, { casting, strength, slot: member });
      castings.set(address, known);
    }
  }
  return [...Map.groupBy(spells.values(), (page) => page.address)]
    .map(([address, pages]): SpellDocument => {
      const [{ spell, name, addition }] = pages as [SpellPage, ...SpellPage[]];
      const found = [...(castings.get(address)?.values() ?? [])].sort(
        (a, b) =>
          (a.strength[0] ?? 0) - (b.strength[0] ?? 0) ||
          (a.strength[1] ?? 0) - (b.strength[1] ?? 0) ||
          a.casting.item.name.localeCompare(b.casting.item.name, "en") ||
          a.slot.localeCompare(b.slot, "en"),
      );
      const all = found.map(({ casting }) => casting);
      const isProven = all.some(({ unconfirmed }) => unconfirmed === null);
      return {
        kind: "spell",
        address,
        name,
        addition,
        icon: spell.icon,
        skill: shownText(rows.stat.get(spell.skill?.id ?? "")?.name ?? null),
        // Some spells are marked as illegal, but the game never shows it, and `CastSpellAIMessage`, which would
        // tell a witness, is never sent.
        strength: strengthOf(
          context,
          pages.map((page) => page.spell),
          found,
        ),
        castings: all,
        // What is known of one that has a source tells more than that another has none.
        unconfirmed: isProven
          ? null
          : ((all.find(({ source }) => source !== null) ?? all[0])?.unconfirmed ?? null),
      };
    })
    .sort((a, b) => a.address.localeCompare(b.address, "en"));
}

/** For whom the numbers of a spell are, what its time means, and what a slate does below its skill. */
function strengthOf(
  { loaded, facts }: PublishedItems["context"],
  spells: readonly Spell[],
  cast: readonly { readonly casting: Casting; readonly strength: readonly number[] }[],
): string | null {
  const castings = cast.map(({ casting }) => casting);
  const skill = shownText(loaded.rows.stat.get(spells[0]?.skill?.id ?? "")?.name ?? null);
  if (skill === null || !spells.some(growsWithSkill)) return null;
  const attribute = facts.statNamed("intelligence");
  const { slateBelowSkill, summonedHealth } = loaded.rules.strength;
  if (
    cast.length > 0 &&
    spells.every((spell) => cast.every(({ strength }) => isSameForAll(loaded, spell, strength)))
  )
    return `Your ${attribute} and your ${skill} don't change this.`;
  const minimums = castings.map(({ minimumSkill }) => minimumSkill);
  const hasRange = castings.some(({ effects }) => effects.some((text) => /\d to \d/.test(text)));
  const sentences = [
    hasRange
      ? growthNote(loaded, { attribute, skill })
      : `Your ${attribute} and your ${skill} make the spell stronger or longer.`,
  ];
  const asks = minimums.some((minimum) => minimum !== null);
  if (asks && slateBelowSkill === null)
    sentences.push(`You can't cast a slate below the ${skill} that it asks for.`);
  if (asks && slateBelowSkill !== null)
    sentences.push(
      `Below the ${skill} that a slate asks for, only ${percent(slateBelowSkill())} of its strength is left.`,
    );
  if (castings.some(({ summons }) => summons !== null)) {
    sentences.push(summonTime(loaded));
    if (summonedHealth !== 1)
      sentences.push(
        `A summoned creature has ${summonedHealth === 0.5 ? "half" : percent(summonedHealth)} the health of a wild one.`,
      );
  }
  return sentences.join(" ");
}

/**
 * Whom a spell calls at the strengths of its slots, as in `SummonCharacterSpellEffect.GetCharacterToSpawn`. A
 * decoy is a copy of the player and no creature.
 */
function summonedBy(
  context: PublishedItems["context"],
  spell: Spell | undefined,
  written: readonly number[],
  minimumSkill: number | null,
): Summoned | null {
  const action = spell?.casts.find(({ action: { summons } }) =>
    summons.some(({ character }) => character !== null),
  )?.action;
  if (spell === undefined || action === undefined) return null;
  const { loaded } = context;
  const { start, full } = growthOf(loaded, minimumSkill);
  const called = [start, full].flatMap((learned) => {
    const levels = scaledLevels(spell, written, loaded.rules.strength.spellLevel(learned));
    const [first, ...others] = action.summons;
    if (first === undefined) return [];
    const strength = levels[0] ?? 0;
    const summon = others.reduce(
      (best, one) =>
        (one.fromLevel ?? 0) <= strength && (one.fromLevel ?? 0) > (best.fromLevel ?? 0)
          ? one
          : best,
      first,
    );
    const row = loaded.rows.character.get(summon.character?.id ?? "");
    if (row === undefined) return [];
    const { facts } = row;
    const name = nameOfCharacter(loaded.rows, facts);
    const page = context.cast.pages.find(
      ({ link, appearances }) =>
        link.kind === "creature" &&
        link.name === name &&
        appearances.some((one) => one.facts.race?.id === facts.race?.id),
    );
    // `LevelValue.GetValue` is at least 1.
    const level = Math.max(1, Math.round(valueAt(summon.level, levels)));
    return [{ page: page?.link ?? null, form: summonedAt(loaded, row.id, facts, level) }];
  });
  const [weak, strong] = called;
  if (weak === undefined || strong === undefined) return null;
  return {
    count: Math.max(1, action.summonCount === null ? 1 : valueAt(action.summonCount, written)),
    page: weak.page,
    forms: [weak.form, strong.form],
  };
}
