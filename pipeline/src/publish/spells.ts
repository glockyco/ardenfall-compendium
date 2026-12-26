import type { Spell } from "../../../contract/generated/snapshot.ts";
import type { Casting, SpellDocument, Summoned } from "./document.ts";
import type { Scale } from "../rules/scaling.ts";
import { isGrowing } from "./growth.ts";
import { nameOfCharacter } from "./cast.ts";
import { easiestSource, wayOf } from "./easiest.ts";
import { summonedAt } from "./fights.ts";
import type { PublishedItems } from "./items.ts";
import { growsWithSkill, scaledLevels, summonTime, valueAt } from "./spell-numbers.ts";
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
  for (const item of snapshot.items) {
    const { id, spell } = item;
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
        effects: lines.map(({ when: _, ...line }) => line),
        manaCost: facts.manaCost ?? 0,
        manaNeeded: facts.manaNeeded,
        cooldown: facts.cooldown,
        minimumSkill: (facts.skill?.minimum ?? 0) > 0 ? (facts.skill?.minimum ?? null) : null,
        source,
        way:
          source &&
          wayOf(source, version.sources, { name: null, itemName, type: document.type }, context),
        summons: summonedBy(
          context,
          spells.get(cast.ref.id)?.spell,
          cast.levels,
          context.facts.spellScale(item, cast),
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

/** What its time means, and what the numbers of the page don't show. Null when they say it all. */
function strengthOf(
  { loaded, facts }: PublishedItems["context"],
  spells: readonly Spell[],
  castings: readonly Casting[],
): string | null {
  const skill = shownText(loaded.rows.stat.get(spells[0]?.skill?.id ?? "")?.name ?? null);
  const sentences: string[] = [];
  const isGrown = castings.some(({ effects, summons }) => summons !== null || effects.some((line) => isGrowing(loaded, line))); // prettier-ignore
  if (skill !== null && !isGrown) {
    const attribute = facts.statNamed("intelligence");
    if (castings.some(({ effects }) => effects.some(({ grows }) => grows !== null)))
      sentences.push(`Your ${attribute} and ${skill} don't change this.`);
    // Nothing is said about a spell that the export holds only in part.
    else if (spells.some(growsWithSkill))
      sentences.push(`Higher ${attribute} and ${skill} make the spell stronger or longer.`);
  }
  if (castings.some(({ summons }) => summons !== null)) {
    const { summonedHealth } = loaded.rules.strength;
    sentences.push(summonTime(loaded));
    if (summonedHealth !== 1)
      sentences.push(
        `A summoned creature has ${summonedHealth === 0.5 ? "half" : percent(summonedHealth)} the health of a wild one.`,
      );
  }
  return sentences.length === 0 ? null : sentences.join(" ");
}

/** No share of a level goes beyond it in either game. The steps are finer than any point of a skill. */
const MOST_SHARE = 3;
const STEPS = 3000;

/**
 * Whom a spell calls at the strengths of its slots, as in `SummonCharacterSpellEffect.GetCharacterToSpawn`. A
 * decoy is a copy of the player and no creature.
 */
function summonedBy(
  context: PublishedItems["context"],
  spell: Spell | undefined,
  written: readonly number[],
  scale: Scale,
): Summoned | null {
  const action = spell?.casts.find(({ action: { summons } }) =>
    summons.some(({ character }) => character !== null),
  )?.action;
  if (spell === undefined || action === undefined) return null;
  const [first, ...others] = action.summons;
  if (first === undefined) return null;
  const { loaded } = context;
  // Nobody grows a creature from less than the lowest share, and none of a game goes beyond 3.
  const formAt = (share: number) => {
    const levels = scaledLevels(spell, written, share);
    const strength = levels[0] ?? 0;
    const summon = others.reduce(
      (best, one) =>
        (one.fromLevel ?? 0) <= strength && (one.fromLevel ?? 0) > (best.fromLevel ?? 0)
          ? one
          : best,
      first,
    );
    // `LevelValue.GetValue` is at least 1.
    return { summon, level: Math.max(1, Math.round(valueAt(summon.level, levels))) };
  };
  const forms: Summoned["forms"][number][] = [];
  let page: Summoned["page"] = null;
  let last = "";
  for (let step = 0; step <= STEPS; step++) {
    const from = (step * MOST_SHARE) / STEPS;
    const { summon, level } = formAt(from);
    const row = loaded.rows.character.get(summon.character?.id ?? "");
    const key = JSON.stringify([row?.id, level]);
    if (row === undefined || key === last) continue;
    last = key;
    const { facts } = row;
    const name = nameOfCharacter(loaded.rows, facts);
    page ??=
      context.cast.pages.find(
        ({ link, appearances }) =>
          link.kind === "creature" &&
          link.name === name &&
          appearances.some((one) => one.facts.race?.id === facts.race?.id),
      )?.link ?? null;
    forms.push({ from, ...summonedAt(loaded, row.id, facts, level) });
  }
  return forms.length === 0
    ? null
    : {
        count: Math.max(1, action.summonCount === null ? 1 : valueAt(action.summonCount, written)),
        page,
        scale,
        forms,
      };
}
