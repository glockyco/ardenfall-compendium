// What raises a skill in the Demo besides things to wear and drink. sources.md names the evidence, and
// `stats.server.ts` stops the build when an address is wrong.

/** The spells that keep a player from being noticed, by address. */
export const quietSpells: readonly string[] = ["shroud", "invisibility"];

/** By the id of the skill. `when` says what a player has to do for it. */
export const demoBonuses: Readonly<
  Record<string, { name: string; href: string; points: number; when: string }>
> = {
  thievery: { name: "A Lantern for the Sea", href: "/quests/a-lantern-for-the-sea", points: 10, when: "If you wish for wealth at the end" }, // prettier-ignore
  athletics: { name: "A Lantern for the Sea", href: "/quests/a-lantern-for-the-sea", points: 10, when: "If you wish for power at the end" }, // prettier-ignore
  alteration_magic: { name: "A Lantern for the Sea", href: "/quests/a-lantern-for-the-sea", points: 10, when: "If you wish for wisdom at the end" }, // prettier-ignore
  stealth: { name: "Storm Cloak", href: "/spells/storm-cloak", points: 5, when: "In rainy weather" }, // prettier-ignore
};
