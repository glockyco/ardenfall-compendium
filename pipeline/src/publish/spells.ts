import type { Casting, SpellDocument } from "./document.ts";
import { easiestSource } from "./easiest.ts";
import type { PublishedItems } from "./items.ts";
import { shownText } from "./text.ts";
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
    Map<string, { casting: Casting; strength: readonly number[] }>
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
      const casting: Casting = {
        item: { name: version.name, address: document.address },
        version: versionName(document, version),
        type: document.type,
        slot: isDouble ? slot : null,
        effects: lines.map(({ text }) => text),
        manaCost: facts.manaCost ?? 0,
        cooldown: facts.cooldown,
        minimumSkill: (facts.skill?.minimum ?? 0) > 0 ? (facts.skill?.minimum ?? null) : null,
        source: easiestSource(version.sources, context.world),
        unconfirmed: version.unconfirmed,
      };
      // Rows that share a version are one item to a player.
      const known = castings.get(cast.ref.id) ?? new Map();
      const key = JSON.stringify([document.address, version.name, version.label, slot]);
      if (!known.has(key)) known.set(key, { casting, strength: cast.levels });
      castings.set(cast.ref.id, known);
    }
  }
  return [...spells]
    .map(([id, { spell, address, name, addition }]): SpellDocument => {
      const found = [...(castings.get(id)?.values() ?? [])].sort(
        (a, b) =>
          (a.strength[0] ?? 0) - (b.strength[0] ?? 0) ||
          (a.strength[1] ?? 0) - (b.strength[1] ?? 0) ||
          a.casting.item.name.localeCompare(b.casting.item.name, "en"),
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
        castings: all,
        unconfirmed: isProven ? null : (all[0]?.unconfirmed ?? null),
      };
    })
    .sort((a, b) => a.address.localeCompare(b.address, "en"));
}
