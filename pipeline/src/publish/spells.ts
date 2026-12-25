import type { LeveledValue, Spell } from "../../../contract/generated/snapshot.ts";
import type { Casting, SpellDocument, Summoned } from "./document.ts";
import { nameOfCharacter } from "./cast.ts";
import { easiestSource, wayOf } from "./easiest.ts";
import { formAt } from "./fights.ts";
import type { PublishedItems } from "./items.ts";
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
        summons: summonedBy(context, spells.get(cast.ref.id)?.spell, cast.levels),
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
        illegal: spell.illegal,
        strength: strengthOf(
          context,
          pages.map((page) => page.spell),
          all,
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

/** For whom the numbers of a spell are, and what a player with another attribute and skill gets. */
function strengthOf(
  { loaded, facts }: PublishedItems["context"],
  spells: readonly Spell[],
  castings: readonly Casting[],
): string | null {
  const skill = shownText(loaded.rows.stat.get(spells[0]?.skill?.id ?? "")?.name ?? null);
  if (skill === null || !spells.some(growsWithSkill)) return null;
  const { spellTextIsFor, slateBelowSkill } = loaded.rules.strength;
  const attribute = facts.statNamed("intelligence");
  const written = spellTextIsFor();
  // Which creature comes depends on the strength too (`SummonCharacterSpellEffect.GetCharacterToSpawn`).
  const hasOthers = spells.some(({ casts }) =>
    casts.some(
      ({ action: { summons } }) => summons.filter(({ character }) => character !== null).length > 1,
    ),
  );
  const change = (strength: string, level: string) =>
    `${strength}${hasOthers ? `, and it can summon a creature of a ${level} level` : ""}.`;
  const sentences =
    written.skill === 0
      ? [
          "These are the lowest numbers.",
          `Your ${attribute} and your ${skill} make the spell ${change("stronger or longer", "higher")}`,
        ]
      : [
          `These numbers are for ${attribute} ${written.attribute} and ${skill} ${written.skill}.`,
          `With less, the spell is ${change("weaker or shorter", "lower")}`,
        ];
  const asks = castings.some(({ minimumSkill }) => minimumSkill !== null);
  if (asks && slateBelowSkill === null)
    sentences.push(`You can't cast a slate below the ${skill} that it asks for.`);
  if (asks && slateBelowSkill !== null)
    sentences.push(
      `Below the ${skill} that a slate asks for, only ${percent(slateBelowSkill())} of its strength is left.`,
    );
  return sentences.join(" ");
}

/** The game multiplies the slots that scale (`SpellLevelSet.Scale`), so a value counts that reads one of them. */
function growsWithSkill({ slots, casts }: Spell): boolean {
  const scaled = new Set(
    slots.flatMap(({ slot, scalesWithSkill }) => (scalesWithSkill ? slot : [])),
  );
  const reads = (value: unknown): boolean => {
    if (typeof value !== "object" || value === null) return false;
    const { slot, perLevel } = value as Partial<LeveledValue>;
    if (typeof slot === "number" && scaled.has(slot) && (perLevel ?? 0) !== 0) return true;
    return Object.values(value).some(reads);
  };
  return reads(casts);
}

/**
 * Whom a spell calls at the strengths of its slots, as in `SummonCharacterSpellEffect.GetCharacterToSpawn`. A
 * decoy is a copy of the player and no creature.
 */
function summonedBy(
  context: PublishedItems["context"],
  spell: Spell | undefined,
  levels: readonly number[],
): Summoned | null {
  const action = spell?.casts.find(({ action: { summons } }) =>
    summons.some(({ character }) => character !== null),
  )?.action;
  if (action === undefined) return null;
  const strength = levels[0] ?? 0;
  const [first, ...others] = action.summons;
  if (first === undefined) return null;
  const summon = others.reduce(
    (best, one) =>
      (one.fromLevel ?? 0) <= strength && (one.fromLevel ?? 0) > (best.fromLevel ?? 0) ? one : best,
    first,
  );
  const row = context.loaded.rows.character.get(summon.character?.id ?? "");
  if (row === undefined) return null;
  const { facts } = row;
  const name = nameOfCharacter(context.loaded.rows, facts);
  const page = context.cast.pages.find(
    ({ link, appearances }) =>
      link.kind === "creature" &&
      link.name === name &&
      appearances.some((one) => one.facts.race?.id === facts.race?.id),
  );
  const valueOf = ({ slot, base, perLevel }: LeveledValue) =>
    Math.round(base + perLevel * (slot === null ? 0 : (levels[slot] ?? 0)));
  return {
    count: Math.max(1, action.summonCount === null ? 1 : valueOf(action.summonCount)),
    page: page?.link ?? null,
    form: formAt(context, row.id, facts, valueOf(summon.level)),
  };
}
