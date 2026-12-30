import type {
  AppliedEffect,
  Attack,
  CharacterFacts,
  Effect,
  Resistance,
  Shots,
  WakingBlow,
} from "../../../contract/generated/snapshot.ts";
import type { Contents } from "../rules/contents.ts";
import type { Fighter } from "../rules/game.ts";
import { attributeAt } from "../rules/learned.ts";
import { shareOf } from "../rules/scaling.ts";
import { dealtWith, nameWith, strengthens } from "../rules/starting-effects.ts";
import type { LoadedSnapshot } from "../snapshot/load.ts";
import type { Appearance, Cast } from "./cast.ts";
import type {
  AttackEffect,
  AttackRow,
  Fight,
  Form,
  Link,
  Shooting,
  SummonedForm,
} from "./document.ts";
import { capitalized, listed, percent, rounded, shownText } from "./text.ts";
import type { World } from "./world.ts";

/** Null for what uses an item, calls others or only shows something. */
const KINDS: Record<string, AttackRow["kind"] | null> = {
  SimpleDamageAttack: "Melee",
  SimpleProjectileAttack: "Ranged",
  RushAttack: "Charge",
  ImprovedRushAttack: "Charge",
  LeapToPointAttack: "Leap",
  TeleportAttack: "Teleport",
  AOEAttack: "Area",
  ActionListAttack: null,
  AlarmBellAttack: null,
  DodgeAttack: null,
  DrinkPotionAttack: null,
  EmoteAttack: null,
  MeleeAttack: null,
  QuickUseAttack: null,
  QuickUseRangedAttack: null,
  RangedWeaponAttack: null,
  SpawnAttack: null,
};

function kindOf({ gameClass }: Attack): AttackRow["kind"] | null {
  const kind = KINDS[gameClass];
  if (kind === undefined) throw new Error(`What does a ${gameClass} do to a player?`);
  return kind;
}

interface FightContext {
  readonly loaded: LoadedSnapshot;
  readonly link: (itemId: string) => Link | null;
  readonly cast: Pick<Cast, "appearances">;
  readonly world: Pick<World, "link">;
}

const known = new WeakMap<readonly Appearance[], ReadonlyMap<Appearance, Form>>();
/** What each of those who share a page is like where a player meets it. Equal ones have one form. */
export function formsByAppearance(
  context: FightContext,
  appearances: readonly Appearance[],
): ReadonlyMap<Appearance, Form> {
  const found = known.get(appearances);
  if (found !== undefined) return found;
  const keys = new Map<Appearance, string>();
  const forms = new Map<string, Form>();
  for (const appearance of appearances) {
    const form = formOf(context, appearance);
    const key = JSON.stringify(form);
    keys.set(appearance, key);
    forms.set(key, form);
  }
  const all = [...forms.values()];
  for (const [key, form] of forms) {
    const same = all.filter(({ level }) => level === form.level);
    if (same.length > 1)
      forms.set(key, { ...form, label: `${form.label}, ${toldApart(form, same)}` });
  }
  const told = new Map([...keys].map(([appearance, key]) => [appearance, forms.get(key)!]));
  known.set(appearances, told);
  return told;
}

/** What someone is like at each level at which a player meets them. */
export function formsOf(context: FightContext, appearances: readonly Appearance[]): Form[] {
  return [...new Set(formsByAppearance(context, appearances).values())].sort(
    (a, b) => a.level - b.level || a.health - b.health,
  );
}

/** What a player can tell a form apart by, the easiest to notice first. */
const TRAITS: readonly ((form: Form) => string)[] = [
  ({ effects }) => (effects.length === 0 ? "without an effect" : listed(effects, "and")),
  ({ attacks }) => {
    const kinds = [...new Set(attacks.map(({ kind }) => ATTACK_WORDS[kind]))];
    return kinds.length === 0 ? "fights with weapons" : `attacks with ${listed(kinds, "and")}`;
  },
  ({ health }) => `${health} health`,
  ({ attacks }) => `up to ${Math.max(0, ...attacks.map(({ damage }) => damage ?? 0))} damage`,
  ({ physicalArmor, magicArmor }) =>
    `${physicalArmor ?? 0} physical and ${magicArmor ?? 0} magic defense`,
  ({ resistances }) =>
    resistances.length === 0
      ? "no resistances"
      : listed(
          resistances.map(({ against, share }) => `${percent(share)} ${against} resistance`),
          "and",
        ),
  ({ experience }) => `gives ${experience} XP`,
  ({ attacks }) =>
    listed(
      attacks.map(
        ({ kind, damage, hits }) =>
          `${ATTACK_WORDS[kind]}${damage === null ? "" : ` for ${damage}`}${hits === null || hits.to === 1 ? "" : ` up to ${hits.to} times`}`,
      ),
      "and",
    ),
];

const ATTACK_WORDS: Record<AttackRow["kind"], string> = {
  Melee: "strikes",
  Ranged: "shots",
  Charge: "charges",
  Leap: "leaps",
  Teleport: "teleports",
  Area: "bursts",
  Waking: "a blow when it wakes",
};

function toldApart(form: Form, same: readonly Form[]): string {
  const groupsBy = (traits: typeof TRAITS) =>
    new Set(same.map((one) => traits.map((read) => read(one)).join("\n"))).size;
  // Each further trait has to split the forms further.
  const telling = TRAITS.reduce<typeof TRAITS>((kept, read) => {
    const more = [...kept, read];
    return groupsBy(more) > groupsBy(kept) ? more : kept;
  }, []);
  return telling.map((read) => read(form)).join(", ");
}

function formOf(context: FightContext, appearance: Appearance): Form {
  const { loaded } = context;
  const { name, facts, level, figure } = appearance;
  const { characterId, effects } = figure;
  const { rows, rules } = loaded;
  const { health, physicalArmor, magicArmor, damage, wakingDamage } = hitting(
    loaded,
    rules.fighter(characterId, facts, level),
    effects,
  );
  const attacks = facts.attacks.filter((attack) => isUsed(context, appearance, attack));
  // A tenth of a point is nothing to a player.
  const armor = (value: number) => (Math.round(value) === 0 ? null : rounded(value));
  return {
    label: `Level ${level}`,
    name: nameWith(name, effects),
    level,
    health: Math.max(1, Math.round(health)),
    physicalArmor: armor(physicalArmor),
    magicArmor: armor(magicArmor),
    experience: facts.experienceOnKill,
    attacks: [
      ...attackRows(loaded, attacks, facts.humanoid, damage, level),
      ...wakingRow(loaded, facts.wakingBlow, wakingDamage, level),
    ].sort((a, b) => (b.damage ?? 0) - (a.damage ?? 0)),
    resistances: facts.resistances.flatMap((resistance) => {
      const against = againstWhat(resistance, context);
      const share = rounded(resistance.amount);
      return against === null || share === 0 ? [] : [{ against, share }];
    }),
    effects: effects.flatMap(
      ({ effect }) => shownText(rows.effect.get(effect.id)?.name ?? null) ?? [],
    ),
  };
}

/** Someone with the effects that they have from the start. */
function hitting(
  loaded: LoadedSnapshot,
  fighter: Fighter,
  effects: readonly AppliedEffect[],
): Fighter {
  const left = dealtWith(loaded, effects);
  const { damage, wakingDamage } = fighter;
  return {
    ...fighter,
    damage: (attack) => {
      const whole = damage(attack);
      return whole === null ? null : whole * left(attack);
    },
    wakingDamage: wakingDamage === null ? null : wakingDamage * left({ damageType: null }),
  };
}

/** An attack that strengthens others needs someone near for whom it is. */
function isUsed(
  { loaded: { rows }, cast, world }: FightContext,
  { figure, position }: Appearance,
  { assetName, effects }: Attack,
): boolean {
  const isHelp = effects.some(({ effect }) => raisesStats(rows.effect.get(effect.id)));
  if (!isHelp || strengthens(rows, assetName, figure.characterId)) return true;
  const { address } = world.link(position);
  return cast.appearances.some(
    (other) =>
      strengthens(rows, assetName, other.figure.characterId) &&
      world.link(other.position).address === address,
  );
}

/** How strong people are who attack a player on sight. Null without any, and where nobody has read how they learn. */
export function enemyOf(
  context: FightContext,
  contents: Pick<Contents, "ofPerson">,
  appearances: readonly Appearance[],
): Fight | null {
  if (appearances.length === 0 || context.loaded.rules.skillAt === null) return null;
  const between = (values: readonly number[]) => ({ from: Math.min(...values), to: Math.max(...values) }); // prettier-ignore
  const forms = formsOf(context, appearances);
  const hits = appearances.flatMap((one) => hardestHit(context.loaded, contents, one) ?? []);
  return {
    level: between(forms.map(({ level }) => level)),
    health: between(forms.map(({ health }) => health)),
    hit: hits.length === 0 ? null : Math.round(Math.max(...hits)),
  };
}

/**
 * The hardest hit with any weapon that someone may carry, as `CalculateDamage` of `MeleeItem` and `BowItem` counts it.
 * They follow the same rules as the player, with the attributes and the skill of their level.
 */
function hardestHit(
  { rows, rules }: LoadedSnapshot,
  contents: Pick<Contents, "ofPerson">,
  { facts, level, carries }: Appearance,
): number | null {
  const own = [...contents.ofPerson(carries, level)].flatMap(([id, { chance }]) => {
    const item = chance > 0 ? rows.item.get(id) : undefined;
    return item?.weapon
      ? [{ weapon: item.weapon, minimum: item.equipment?.minimumSkill ?? 0 }]
      : [];
  });
  const arrows = own.flatMap(({ weapon }) => (weapon.kind === "arrow" ? weapon.damage : []));
  const skill = rules.skillAt?.(level);
  if (skill === undefined) return null;
  const hits = own.flatMap(({ weapon, minimum }) => {
    const { kind, damage, heavyAttackMultiplier } = weapon;
    if (kind === "arrow" || (kind === "bow" && arrows.length === 0)) return [];
    const curve = rules.strength.curve(kind);
    const attribute = rows.stat.get(weapon.attribute?.id ?? "")?.gameId;
    if (curve === null || attribute === undefined)
      throw new Error("The export doesn't say what the damage of a weapon follows.");
    const whole = kind === "bow" ? damage + Math.max(...arrows) : damage * (heavyAttackMultiplier ?? 1); // prettier-ignore
    const { times, plus } = shareOf(curve, { attribute, skill: "", minimum }, { attribute: attributeAt(rows, facts, attribute, level), skill }); // prettier-ignore
    return [(whole * times + plus) * facts.damageMultiplier];
  });
  return hits.length === 0 ? null : Math.max(...hits);
}

/** What a character is like when a spell calls it to fight for the player. */
export function summonedAt(
  loaded: LoadedSnapshot,
  characterId: string,
  facts: CharacterFacts,
  level: number,
): SummonedForm {
  const { rules } = loaded;
  const { health, damage } = hitting(
    loaded,
    rules.fighter(characterId, facts, level),
    facts.effects,
  );
  const { summonedHealth, summonedDamage } = rules.strength;
  const hits = facts.attacks.flatMap((attack) => {
    const kind = kindOf(attack);
    const onPlayer = kind === null ? null : damage(attack);
    if (onPlayer === null || onPlayer <= 0) return [];
    const share = summonedDamage(kind === "Ranged");
    return [share === null ? null : onPlayer * share];
  });
  const known = hits.filter((hit) => hit !== null);
  return {
    level,
    health: Math.max(1, Math.round(health * summonedHealth)),
    hardestHit:
      known.length === 0 || known.length < hits.length ? null : Math.round(Math.max(...known)),
  };
}

/** What the armor of someone does to the hits of a player, over all forms. Null without any. */
export function armorOf({ rules }: LoadedSnapshot, forms: readonly Form[]): string | null {
  const between = (ratings: readonly number[]) => {
    // A form without armor of a kind says nothing about the others.
    const worn = ratings.filter((rating) => Math.round(rating) > 0);
    if (worn.length === 0) return "0";
    const [low, high] = [Math.min(...worn), Math.max(...worn)].map(Math.round);
    return low === high ? `${high}` : `${low} to ${high}`;
  };
  const body = forms.map(({ physicalArmor }) => physicalArmor ?? 0);
  const mind = forms.map(({ magicArmor }) => magicArmor ?? 0);
  const [weapons, spells] = [between(body), between(mind)];
  const has = (rating: string) => rating !== "0";
  if (!has(weapons) && !has(spells)) return null;
  if (rules.strength.armorTakes === "points") {
    const most = percent(1 - rules.strength.leastDamage());
    const taken =
      weapons === spells
        ? `${weapons} off each of your hits`
        : listed(
            [
              ...(has(weapons) ? [`${weapons} off each hit with a weapon`] : []),
              ...(has(spells) ? [`${spells} off each spell`] : []),
            ],
            "and",
          );
    return `Its armor takes ${taken}, but never more than ${most} of one.`;
  }
  // The share that a hit loses depends on its strength alone, and a hit as strong as the rating loses half.
  const varies = [weapons, spells].some((rating) => rating.includes(" to "));
  const hits = listed(
    [
      ...(weapons === spells ? [`a hit of ${weapons} damage`] : []),
      ...(weapons !== spells && has(weapons) ? [`a weapon hit of ${weapons} damage`] : []),
      ...(weapons !== spells && has(spells) ? [`a spell of ${spells} damage`] : []),
    ],
    "or",
  );
  return `Its armor works best against weak hits. The armor halves ${hits}${varies ? ", depending on its level," : ""} and blocks a smaller share of stronger ones.`;
}

function attackRows(
  loaded: LoadedSnapshot,
  attacks: readonly Attack[],
  isPerson: boolean,
  damageOf: (attack: Attack) => number | null,
  level: number,
): AttackRow[] {
  const { headshotOnPlayer } = loaded.rules.strength;
  const found = new Map<string, AttackRow>();
  for (const attack of attacks) {
    const { damageType, damageForm, hits, range, block, canParry } = attack;
    const kind = kindOf(attack);
    if (kind === null) continue;
    const damage = damageOf(attack);
    const hurts = damage !== null && damage > 0;
    const applies = appliedBy(loaded, attack.effects, level);
    // Every person of the game can leap. Only of a creature does it tell a player something.
    const isMove = !isPerson && (kind === "Leap" || kind === "Teleport");
    if (!hurts && applies.length === 0 && !isMove) continue;
    const chance = (value: number | null) => (value === null || value <= 0 ? null : rounded(value));
    const strikes = hurts ? (hits ?? 1) : null;
    const row: AttackRow = {
      kind,
      damage: hurts ? rounded(damage) : null,
      headDamage:
        hurts && kind === "Ranged" && headshotOnPlayer !== null
          ? rounded(damage * headshotOnPlayer())
          : null,
      damageType: damageType === "Normal" ? null : shownText(damageType),
      isMagic: damageForm === "magic",
      hits: strikes === null ? null : { from: strikes, to: strikes },
      shots: attack.shots === null ? [] : [shootingOf(attack.shots)],
      range: kind === "Melee" || range === null ? null : rounded(range),
      block: blockedBy(loaded, block),
      canParry: canParry === true,
      pierceChance: chance(attack.pierceChance),
      stunChance: chance(attack.stunChance),
      applies,
    };
    const key = JSON.stringify({ ...row, hits: null, shots: null, range: null });
    const known = found.get(key);
    found.set(key, known === undefined ? row : merged(known, row));
  }
  return [...found.values()];
}

const checked = new WeakSet<LoadedSnapshot>();
/**
 * Whether a player can block an attack. A move without damage has nothing to block. Shots ask for a perk whose
 * `MeleeEffect` stops them, and only the debug menu calls `AddPerk`. An update that gives the effect to players in
 * another way stops the publication, because the pages then have to say how.
 */
function blockedBy(loaded: LoadedSnapshot, block: Attack["block"]): AttackRow["block"] {
  if (block !== "withPerk") return block ?? "nobody";
  if (!checked.has(loaded)) {
    const { perks, enchantments, spells, traits, items, dialogues, quests } = loaded.snapshot;
    const known = perks.flatMap(({ id, effects }) => [
      id,
      ...effects.map(({ effect }) => effect.id),
    ]);
    const giving = JSON.stringify([enchantments, spells, traits, items, dialogues, quests]);
    const way = known.find((id) => giving.includes(`"${id}"`));
    if (way !== undefined) throw new Error(`Something gives a player the perk or effect ${way}. Say on the pages who can block shots.`); // prettier-ignore
    checked.add(loaded);
  }
  return "nobody";
}

/** Nobody can block it, because it is no attack. */
function wakingRow(
  loaded: LoadedSnapshot,
  blow: WakingBlow | null,
  damage: number | null,
  level: number,
): AttackRow[] {
  if (blow === null) return [];
  const hurts = damage !== null && damage > 0;
  const applies = appliedBy(loaded, blow.effects, level);
  if (!hurts && applies.length === 0) return [];
  return [
    {
      kind: "Waking",
      damage: hurts ? rounded(damage) : null,
      headDamage: null,
      damageType: null,
      isMagic: blow.damageForm === "magic",
      hits: hurts ? { from: 1, to: 1 } : null,
      shots: [],
      range: rounded(blow.radius),
      block: "nobody",
      canParry: false,
      pierceChance: null,
      stunChance: null,
      applies,
    },
  ];
}

function appliedBy(
  { rows }: LoadedSnapshot,
  effects: Attack["effects"],
  level: number,
): AttackEffect[] {
  const at = ({ base, perLevel }: { readonly base: number; readonly perLevel: number }) =>
    base + perLevel * level;
  return effects.flatMap((applied): AttackEffect[] => {
    const row = rows.effect.get(applied.effect.id);
    const name = shownText(row?.name ?? null);
    if (row === undefined || name === null) return [];
    const seconds = at(applied.lifetime);
    return [
      {
        effect: name,
        level: rounded(at(applied.level)),
        seconds: seconds < 0 ? null : rounded(seconds),
        helps: raisesStats(row),
      },
    ];
  });
}

/** An effect that only raises attributes and skills is for the side of the attacker. */
const raisesStats = (effect: Effect | undefined): boolean =>
  effect !== undefined &&
  effect.actionClasses.length > 0 &&
  effect.actionClasses.every((action) => action === "ModStatEffect") &&
  effect.statChanges.every(
    ({ isFactor, amount: { base, perLevel } }) => !isFactor && base >= 0 && perLevel >= 0,
  );

/** Degrees by which the rounded angles of a full circle can miss it. */
const NEARLY = 1;

function shootingOf({ volley, apart, volleys, eachHurts }: Shots): Shooting {
  return { volley, volleys, isAround: Math.abs(volley * apart - 360) < NEARLY, eachHurts };
}

function merged(a: AttackRow, b: AttackRow): AttackRow {
  const shots = new Map([...a.shots, ...b.shots].map((one) => [JSON.stringify(one), one]));
  return {
    ...a,
    hits:
      a.hits === null || b.hits === null
        ? null
        : { from: Math.min(a.hits.from, b.hits.from), to: Math.max(a.hits.to, b.hits.to) },
    shots: [...shots.values()],
    range: a.range === null || b.range === null ? null : Math.max(a.range, b.range),
  };
}

/** Null when it only concerns items that the site doesn't have. */
function againstWhat(
  { damageType, damageForm, origin, onlyAgainst }: Resistance,
  { loaded, link }: Pick<FightContext, "loaded" | "link">,
): string | null {
  const only = onlyAgainst?.only ?? null;
  if (only !== null) {
    // `ItemFilter.PassesItemCheck` also takes what derives from an item, and so an entry can stand for a kind of weapon.
    const names = only.flatMap(({ id }) => link(id)?.name ?? kindsBelow(loaded, link, id));
    return names.length === 0 ? null : capitalized(listed([...new Set(names)], "and"));
  }
  const word = shownText(damageType ?? damageForm ?? origin);
  return word === null ? "All damage" : capitalized(word);
}

/**
 * The kinds of items that derive from one without a page, such as `daggers`. The game has no name for a kind that a
 * player reads, so the names of its items have to say it: most of them end in the same words. Empty when none has a page.
 */
function kindsBelow(loaded: LoadedSnapshot, link: FightContext["link"], id: string): string[] {
  const { snapshot, rows } = loaded;
  const below = snapshot.items.filter(({ parent }) => parent?.id === id);
  const names = below.flatMap((one) => link(one.id)?.name ?? []);
  if (names.length === 0) return below.flatMap((one) => kindsBelow(loaded, link, one.id));
  // `Throwing Blade` says more than `Blade`.
  for (const words of [2, 1]) {
    const endings = Map.groupBy(names, (name) => name.split(" ").slice(-words).join(" "));
    for (const [ending, same] of endings)
      if (same.length * 2 > names.length) return [`${ending.toLowerCase()}s`];
  }
  throw new Error(`The names of the items below ${rows.item.get(id)?.assetName} don't say what kind they are, and someone is weak or resistant against it.`); // prettier-ignore
}
