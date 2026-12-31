import { isMoney } from "../rules/money.ts";
import type {
  AppliedEffect,
  Item,
  LeveledRef,
  Recipe,
  Ref,
  Stat,
  Weapon,
} from "../../../contract/generated/snapshot.ts";
import { balanceNumber } from "../rules/checks.ts";
import type { Scale } from "../rules/scaling.ts";
import type { LoadedSnapshot } from "../snapshot/load.ts";
import { bonusesOf } from "./bonuses.ts";
import { growthsOf, grownText, isWritten, type Written, withStatNames } from "./growth.ts";
import { grouped } from "./numbers.ts";
import type {
  Applied,
  BookFacts,
  EffectText,
  Facts,
  IngredientFacts,
  Link,
  RecipeFacts,
  RecipeProductFacts,
  SpellLink,
} from "./document.ts";
import { castText } from "./spell-numbers.ts";
import {
  bookPages,
  effectText,
  type GameTooltip,
  percent,
  readTooltip,
  rounded,
  shownText,
} from "./text.ts";

/** The worn places by the names of the game's slots. */
const SLOTS: Record<string, string> = {
  Weapon: "One hand",
  "Weapon+AltWeapon": "Both hands",
  Arrow: "Quiver",
  HeadArmor: "Head",
  ChestArmor: "Chest",
  LegsArmor: "Legs",
  FeetArmor: "Feet",
  HandArmor: "Hands",
  "Cloak+ChestArmor+LegsArmor": "Chest and legs",
  Cloak: "Over the clothes",
  ChestClothing: "Chest, under armor",
  LegsClothing: "Legs, under armor",
  Mask: "Face",
  Amulet1: "Neck",
  "LeftHandRing+RightHandRing": "Finger",
  Backpack: "Back",
  "Pouch1+Pouch2": "Belt",
  Piercing: "Ears",
};

const CRAFTS: Record<string, string> = {
  DrinkablePotion: "Alchemy",
  ThrowingPotion: "Alchemy",
  Food: "Cooking",
  Drinks: "Cooking",
};

/** Templates whose names say what their children are. */
const FAMILIES: Record<string, string> = {
  Alcohol: "Alcohol",
  Tea: "Tea",
  Drink: "Drink",
  Perfume: "Perfume",
};

/** What wears an item down, and what is left of it when it is broken. It stays usable. */
const WEAR: Record<
  string,
  { perUse: string; unit: string; rest: string; does: string; what: string }
> = {
  MeleeItemData: {
    perUse: "meleeDurabilityRemoveVal",
    unit: "hits",
    rest: "meleeDamageNoDurabilityMultiplier",
    does: "does",
    what: "damage",
  },
  BowItemData: {
    perUse: "bowDurabilityRemoveVal",
    unit: "shots",
    rest: "bowDamageNoDurabilityMultiplier",
    does: "does",
    what: "damage",
  },
  ArmorItemData: {
    perUse: "armorDurabilityRemoveVal",
    unit: "hits",
    rest: "armorRatingNoDurabilityMultiplier",
    does: "gives",
    what: "armor",
  },
  StaveSpellItemData: {
    perUse: "spellDurabilityRemoveVal",
    unit: "casts",
    rest: "spellLevelNoDurabilityMultiplier",
    does: "keeps",
    what: "strength",
  },
};

const TYPED_CLASSES = /^(?:Melee|Bow|Arrow|Throwing|Armor|SlateSpell|StaveSpell)ItemData$/;

/** The arrow in the first cave, which merchants always have too. Every bow is compared with it. */
const FIRST_ARROW = "Shell Arrow";

/** Turns rows into what a player reads about an item. */
export class FactReader {
  readonly #tooltips: ReadonlyMap<string, readonly string[]>;
  readonly #stats: ReadonlyMap<string, Stat>;

  constructor(
    private readonly loaded: LoadedSnapshot,
    /** The name and page of an item. */
    private readonly link: (itemId: string) => Link | null,
    /** The page of a spell. Null for one that the site doesn't have. */
    private readonly spellLink: (spellId: string) => SpellLink | null,
    /**
     * Hears of a number of the game's text for which no rule tells whether it follows the character. Whoever
     * publishes has to stop, because the page would show the number of the game as if everyone had it.
     */
    private readonly onUnknown: (item: string, what: string) => void,
  ) {
    this.#tooltips = new Map(
      loaded.snapshot.gameAnswers
        .filter(({ question, about }) => question === "tooltip" && about.kind === "item")
        .map(({ about, answer }) => [about.id, answer]),
    );
    this.#stats = new Map(loaded.snapshot.stats.map((stat) => [stat.gameId, stat]));
  }

  /** What a player calls a stat that the game's code asks for by its id. */
  statNamed(gameId: string): string {
    const name = shownText(this.#stats.get(gameId)?.name ?? null);
    if (name === null) throw new Error(`The export has no name for the stat ${gameId}.`);
    return name;
  }

  /** The kind of thing, such as `Shortbow`, `Ring` or `Throwing potion`. */
  type(item: Item): string {
    const ancestors = this.#ancestors(item);
    // The templates that the kinds of plain items share have both words in their asset names.
    const isUnder = (kind: string) =>
      ancestors.some(({ assetName }) => {
        const words = assetName.split("_");
        return words.includes("base") && words.includes(kind);
      });
    const written = this.#tooltip(item).type;
    const slot = item.equipment?.slots.join("+") ?? "";
    // The tooltip of a piece of armor names the skill, which can be an attribute.
    if (written !== null && (item.armor === null || written.endsWith("Armor"))) return written;
    if (item.teachesRecipe !== null) return "Recipe";
    if (item.potion !== null) return item.potion.drinkable ? "Potion" : "Throwing potion";
    if (item.book !== null) return isUnder("book") ? "Book" : "Note";
    if (slot === "Amulet1") return "Amulet";
    if (slot === "LeftHandRing+RightHandRing") return "Ring";
    if (slot === "Backpack") return "Backpack";
    if (slot === "Pouch1+Pouch2") return "Pouch";
    if (slot === "Piercing") return "Earring";
    if (slot === "Mask") return "Mask";
    if (slot.startsWith("Plush")) return "Plush";
    if (item.armor !== null) return "Clothing";
    if (item.weapon?.kind === "thrown") return "Throwing weapon";
    if (item.spell !== null) return item.spell.slateType ?? "Stave";
    if (item.equipment !== null) return "Miscellaneous";
    if (item.gameClass === "ConsumableItemData") {
      const family = ancestors.map(({ name }) => FAMILIES[name ?? ""]).find((word) => word);
      return family ?? "Food";
    }
    if (isMoney(item)) return "Money";
    if (isUnder("key")) return "Key";
    if (item.questItem || this.#category(item) === "Quest") return "Quest item";
    const isIngredient = item.tags.some(
      ({ id }) => this.loaded.rows.itemTag.get(id)?.tagType === "Alchemy",
    );
    return isIngredient || isUnder("ingr") ? "Ingredient" : "Miscellaneous";
  }

  #shotOf(damage: number): Facts["shot"] {
    const arrow = this.loaded.snapshot.items.find(
      ({ weapon, name }) => weapon?.kind === "arrow" && shownText(name) === FIRST_ARROW,
    );
    const link = arrow === undefined ? null : this.link(arrow.id);
    if (arrow?.weapon == null) throw new Error(`There are bows, but no ${FIRST_ARROW} to shoot.`);
    return {
      arrow: link ?? { name: FIRST_ARROW, address: null },
      damage: rounded(damage + arrow.weapon.damage),
    };
  }

  facts(item: Item): Facts {
    const { equipment, weapon, armor, spell } = item;
    const { rows } = this.loaded;
    const taught = item.teachesRecipe === null ? null : rows.recipe.get(item.teachesRecipe.id);
    const effects = this.#effects(taught == null ? item : this.#madeBy(item, taught));
    // A recipe with several products has no tooltip. The game shows this line instead.
    const described = effectText(taught?.description ?? "");
    if (effects.length === 0 && described !== null)
      effects.push({
        when: null,
        from: null,
        text: withStatNames(this.loaded, described),
        grows: null,
      });
    const slots = equipment?.slots.join("+") ?? "";
    return {
      description: shownText(item.description),
      slot: slots.startsWith("Plush") ? null : (SLOTS[slots] ?? null),
      twoHanded: equipment?.twoHanded ?? false,
      value: worth(item),
      weight: rounded(item.weight),
      damage: weapon === null ? null : rounded(weapon.damage),
      shot: weapon?.kind === "bow" ? this.#shotOf(weapon.damage) : null,
      heavyAttackDamage:
        weapon?.heavyAttackMultiplier == null
          ? null
          : rounded(weapon.damage * weapon.heavyAttackMultiplier),
      scale: this.#scaleOf(item, weapon === null ? "armor" : "damage"),
      magicScale:
        armor?.magicRating == null || armor.magicRating === 0
          ? null
          : this.#scaleOf(item, "magicArmor"),
      addsToBow: weapon?.kind === "arrow",
      physicalArmor: armor === null ? null : rounded(armor.physicalRating),
      magicArmor: armor?.magicRating == null ? null : rounded(armor.magicRating),
      armorNote: armor !== null && armor.physicalRating > 0 ? this.#armorNote() : null,
      addedMana: (armor?.addedMana ?? 0) <= 0 ? null : rounded(armor?.addedMana ?? 0),
      manaCost: spell === null ? null : Math.trunc(spell.manaCost),
      // `SlateSpellItem.TriggerQuickUse` asks for what the tooltip shows, and `SpellInstance.TakeMana` takes the cost.
      manaNeeded: spell === null ? null : this.loaded.rules.manaInTooltip(item.id),
      cooldown: spell === null || spell.cooldown <= 0 ? null : rounded(spell.cooldown),
      attribute: this.#attribute(item),
      skill: this.#skill(item),
      details: this.#details(item),
      effects,
      bonuses: bonusesOf(this.loaded, item, {
        potion: this.#potionScale(item),
        enchantment: this.#enchantmentScale(item),
        spell: spell?.primary == null ? null : this.spellScale(item, spell.primary),
      }),
      applies: this.#applied([...(item.potion?.effects ?? []), ...item.consumeEffects]),
      enchantments: [...(equipment?.enchantments ?? []), ...(equipment?.builtInEnchantments ?? [])]
        .filter(({ hidden }) => !hidden)
        .flatMap(
          ({ enchantment }) =>
            shownText(rows.enchantment.get(enchantment.ref.id)?.name ?? null) ?? [],
        ),
      questItem: item.questItem,
      illegal: item.illegal,
      book: this.#book(item),
      teaches: taught == null ? null : this.recipe(taught),
      spells: this.#spells(item),
    };
  }

  /** What an item does, with the numbers of a new character. */
  #effects(item: Item): EffectText[] {
    const { effects } = this.#tooltip(item);
    return effects.map((line) => this.#grown(item, this.#factored(item, line)));
  }

  /**
   * The item whose tooltip says what a recipe is good for. The game repeats that of a single product on the recipe, but
   * without the skill, so the recipe would promise other numbers than its potion.
   */
  #madeBy(sheet: Item, { products }: Recipe): Item {
    const [only] = products;
    const made = this.loaded.rows.item.get(only?.item.id ?? "");
    if (products.length !== 1 || made === undefined) return sheet;
    return this.#tooltip(sheet).effects.length === 0 ? sheet : made;
  }

  /** Both attacks of a stave can belong to one spell. */
  #spells({ spell }: Item): SpellLink[] {
    const links = [spell?.primary, spell?.secondary].flatMap((cast) =>
      cast == null ? [] : (this.spellLink(cast.ref.id) ?? []),
    );
    return [...new Map(links.map((link) => [link.address, link])).values()];
  }

  recipe(recipe: Recipe): RecipeFacts {
    return {
      name: shownText(recipe.name) ?? "",
      craft: CRAFTS[recipe.tab] ?? recipe.tab,
      // `PotionRecipe.PlayerMeetsRequirements` asks for it in every tab, also for food.
      skill: this.statNamed("alchemy"),
      products: productsBySkill(recipe).flatMap(({ itemId, skill }): RecipeProductFacts[] => {
        const item = this.link(itemId);
        return item === null ? [] : [{ item, skill }];
      }),
      ingredients: recipe.ingredients.map(({ item, tag, count }): IngredientFacts => {
        const items =
          item !== null
            ? [item.id]
            : this.loaded.snapshot.items
                .filter(({ tags }) => tags.some(({ id }) => id === tag?.id))
                .map(({ id }) => id);
        const links = items.flatMap((id) => this.link(id) ?? []);
        const unique = [...new Map(links.map((link) => [link.name, link])).values()];
        const row = tag === null ? null : this.loaded.rows.itemTag.get(tag.id);
        return {
          count,
          name: shownText(row?.name ?? null) ?? unique[0]?.name ?? "",
          items: unique.sort((a, b) => a.name.localeCompare(b.name, "en")),
        };
      }),
    };
  }

  #tooltip(item: Item): GameTooltip {
    return readTooltip(
      this.#tooltips.get(item.id) ?? [],
      item.description,
      TYPED_CLASSES.test(item.gameClass),
    );
  }

  #ancestors(item: Item): Item[] {
    const ancestors: Item[] = [];
    let row: Item | undefined = item;
    while (row?.parent != null) {
      row = this.loaded.rows.item.get(row.parent.id);
      if (row !== undefined) ancestors.push(row);
    }
    return ancestors;
  }

  #category(item: Item): string | null {
    return this.loaded.rows.itemCategory.get(item.category?.id ?? "")?.name ?? null;
  }

  /** In the full game a stronger hit loses a smaller part, which takes more words than a row has. */
  #armorNote(): string | null {
    const { armorTakes, leastDamage } = this.loaded.rules.strength;
    return armorTakes === "points" ? `off each hit, at most ${percent(1 - leastDamage())}` : null;
  }

  /**
   * Which rule the damage and the armor follow. A curve is missing for an item that asks for no skill, because the
   * game then takes its number as it is.
   */
  #scaleOf(
    { weapon, armor, equipment }: Item,
    curve: "damage" | "armor" | "magicArmor",
  ): Scale | null {
    const minimum = equipment?.minimumSkill ?? 0;
    if (curve === "damage") {
      if (weapon === null) return null;
      const attribute = this.#idOf(weapon.attribute);
      if (weapon.kind === "melee")
        return { curve: "melee", attribute, skill: this.#idOf(equipment?.skill), minimum };
      // The game adds an arrow to its bow, and only that one asks for a skill.
      if (weapon.kind === "arrow")
        return { curve: "bow", attribute, skill: "marksman", minimum: 0 };
      return {
        curve: weapon.kind === "bow" ? "bow" : "thrown",
        attribute,
        skill: "marksman",
        minimum,
      };
    }
    const skill = this.#idOf(equipment?.skill);
    return armor === null || skill === null ? null : { curve, attribute: null, skill, minimum };
  }

  #idOf(ref: Ref | null | undefined): string | null {
    return ref == null ? null : (this.loaded.rows.stat.get(ref.id)?.gameId ?? null);
  }

  /** `EquipItem.CalculateBaseEnchantmentLevel` with the attribute and the skill of each kind of item. */
  #enchantmentScale({ weapon, armor, equipment }: Item): Scale {
    const minimum = equipment?.minimumSkill ?? 0;
    const own = this.#idOf(equipment?.skill);
    const isRanged = weapon !== null && weapon.kind !== "melee";
    return {
      curve: "enchantment",
      attribute: isRanged
        ? this.loaded.rules.strength.rangedEnchantments
        : this.#idOf(weapon?.attribute ?? armor?.attribute),
      skill: isRanged ? "marksman" : own,
      minimum: own === null ? 0 : minimum,
    };
  }

  #potionScale({ equipment }: Item): Scale {
    return {
      curve: "potion",
      attribute: null,
      skill: "alchemy",
      minimum: equipment?.minimumSkill ?? 0,
    };
  }

  spellScale({ spell, equipment }: Item, cast: LeveledRef): Scale {
    const minimum = equipment?.minimumSkill ?? spell?.minimumSkill ?? 0;
    return {
      curve: spell?.kind === "slate" && minimum > 0 ? "slate" : "spell",
      attribute: "intelligence",
      skill: this.#idOf(this.loaded.rows.spell.get(cast.ref.id)?.skill),
      minimum,
    };
  }

  /** What the game wrote about an effect or an enchantment for two of its levels. */
  #written(
    kind: "effect" | "enchantment",
    id: string,
  ): { when: string | null; low: string; high: string }[] {
    const [low = [], high = []] = [1, 10].map((asked) => {
      const answer = this.loaded.snapshot.gameAnswers.find(
        ({ about, question, inputs }) =>
          about.kind === kind &&
          about.id === id &&
          question === "tooltip" &&
          (inputs.includes(`level=${asked}`) || inputs.includes(`level1=${asked}`)),
      );
      return readTooltip(answer?.answer ?? [], null, false).effects;
    });
    return low.flatMap(({ when, text }, at) =>
      high[at] === undefined ? [] : [{ when, low: text, high: high[at].text }],
    );
  }

  /**
   * A drink of the Demo multiplies a stat, and its tooltip gives the factor as points. `CharStatValue.RecalculateValue`
   * stops at 0, where every factor up to 0 leads.
   */
  #factored({ potion, consumeEffects }: Item, line: EffectText): EffectText {
    const { rows } = this.loaded;
    let { text } = line;
    for (const { effect, level } of [...(potion?.effects ?? []), ...consumeEffects])
      for (const { stat, isFactor, amount } of rows.effect.get(effect.id)?.statChanges ?? []) {
        const name = shownText(rows.stat.get(stat.id)?.name ?? null);
        if (!isFactor || name === null || !text.includes(name)) continue;
        const told = text.replace(`Reduces ${name} and `, `Reduces ${name} to 0 and `);
        if (told === text || amount.base + amount.perLevel * level > 0)
          throw new Error(`"${text}" has to say what is left of ${name}, and no rule words it.`);
        text = told;
      }
    return { ...line, text };
  }

  /** What the enchantments of an item can write into its tooltip. */
  #enchanted({ equipment }: Item): (Written & Pick<EffectText, "when" | "from">)[] {
    const all = [...(equipment?.enchantments ?? []), ...(equipment?.builtInEnchantments ?? [])];
    return all.flatMap(({ enchantment: { ref, levels } }) => {
      const row = this.loaded.rows.enchantment.get(ref.id);
      const times = new Set(
        row?.actions.flatMap(({ lifetime, effects }) =>
          [lifetime, ...effects.map((each) => each.lifetime)].flatMap((value) =>
            value?.slot == null || value.perLevel === 0 ? [] : value.slot,
          ),
        ),
      );
      const strengths = (row?.slots ?? []).map(({ slot, scalesWithSkill }) => ({
        level: levels[slot] ?? 0,
        isScaled: scalesWithSkill,
        isTime: times.has(slot),
      }));
      const from = shownText(row?.name ?? null);
      return this.#written("enchantment", ref.id).map((one) => ({ ...one, from, strengths }));
    });
  }

  /** A line of the tooltip with what the character changes in it. */
  #grown(item: Item, line: EffectText): EffectText {
    const named = (one: EffectText) => ({ ...one, text: withStatNames(this.loaded, one.text) });
    const { spell, potion } = item;
    const { when, text } = line;
    const name = shownText(item.name) ?? item.id;
    const cast = when === "Secondary" ? spell?.secondary : spell?.primary;
    if (cast != null)
      return {
        when,
        from: null,
        ...castText(this.loaded, this.spellScale(item, cast), cast, text, (number) =>
          this.onUnknown(name, `${number} in "${text}"`),
        ),
      };
    const enchanted = this.#enchanted(item);
    if (potion === null && enchanted.length === 0) return named(line);
    const lines =
      potion !== null
        ? potion.effects.flatMap(({ effect, level }) => {
            // Little Alchemy makes the harm of a drink stronger, and so it does with the help of a throw.
            const isInverse = this.loaded.rows.effect.get(effect.id)?.negative === potion.drinkable;
            const strengths = [{ level, isScaled: true, isTime: false }];
            return this.#written("effect", effect.id).map((one) => ({ ...one, strengths, isInverse })); // prettier-ignore
          })
        : enchanted;
    // The tooltip lists one enchantment below the other. One that always works has no heading, so the line alone
    // would seem to belong to the heading above it.
    const fitting = potion === null ? enchanted.filter((one) => isWritten(text, one)) : [];
    const own = fitting.find((one) => one.when === when) ?? fitting[0];
    const told = own === undefined ? line : { ...line, when: own.when, from: own.from };
    const scale: Scale = potion === null ? this.#enchantmentScale(item) : this.#potionScale(item);
    // An item that asks for neither an attribute nor a skill does what its text says for everyone.
    if (potion === null && scale.minimum === 0 && (scale.attribute === null || scale.skill === null)) return named(told); // prettier-ignore
    const { unscaled } = this.loaded.rules.strength;
    const numbers = growthsOf(text, lines, (sentence) => {
      if (!unscaled.some(({ about }) => about.test(sentence))) this.onUnknown(name, sentence);
    });
    return { ...told, ...grownText(this.loaded, text, scale, numbers) };
  }

  /** The first number in the game's own text about an effect, for each level. Null when it has none. */
  #numberOf(effectId: string): ((level: number) => number) | null {
    const [low, high] = [1, 10].map((asked) => {
      const line = this.loaded.snapshot.gameAnswers.find(
        ({ about, question, inputs }) =>
          about.id === effectId && question === "tooltip" && inputs.includes(`level=${asked}`),
      )?.answer[0];
      const number = /\d+(?:\.\d+)?/.exec(line ?? "")?.[0];
      return number === undefined ? null : Number(number);
    });
    if (low == null || high == null) return null;
    return (level) => low + ((high - low) / 9) * (level - 1);
  }

  #attribute({ weapon, spell }: Item): string | null {
    // The attribute of the bow counts for an arrow.
    if (weapon !== null && weapon.kind !== "arrow" && weapon.attribute !== null)
      return shownText(this.loaded.rows.stat.get(weapon.attribute.id)?.name ?? null);
    // `GetSpellInstanceLevel`
    return spell === null ? null : this.statNamed("intelligence");
  }

  #skill({ equipment, spell, weapon, potion }: Item): Facts["skill"] {
    const { rows, rules } = this.loaded;
    // `CalculateBowDamage`, `CalculateThrowingDamage` and `CalculatePotionLevelMult` ask for these by name.
    const fixed =
      weapon?.kind === "bow" || weapon?.kind === "thrown"
        ? "marksman"
        : potion !== null
          ? "alchemy"
          : null;
    if (fixed !== null)
      return {
        name: this.statNamed(fixed),
        minimum: equipment?.minimumSkill ?? 0,
        isRequired: false,
      };
    const spellRow = spell?.primary == null ? undefined : rows.spell.get(spell.primary.ref.id);
    // A scroll asks for no level, but its spell still depends on the skill.
    const minimum = equipment?.minimumSkill ?? spell?.minimumSkill ?? (spell === null ? null : 0);
    const id = equipment?.skill?.id ?? spellRow?.skill?.id;
    const stat = id === undefined ? undefined : rows.stat.get(id);
    const name = shownText(stat?.name ?? null);
    if (name === null || stat?.used !== true || minimum === null) return null;
    // A scroll is a slate that asks for no level.
    const isRequired =
      minimum > 0 && spell?.kind === "slate" && rules.strength.curve("slate")?.tooLow === null;
    return { name, minimum, isRequired };
  }

  #details(item: Item): Facts["details"] {
    const { balance } = this.loaded.snapshot;
    const { equipment, weapon, potion, repairKit, gameClass } = item;
    const details: { label: string; value: string; note: string | null; remark: string | null }[] = []; // prettier-ignore
    const add = (
      label: string,
      value: string | null,
      note: string | null = null,
      remark: string | null = null,
    ): void => {
      if (value !== null) details.push({ label, value, note, remark });
    };
    const share = (value: number | null | undefined) =>
      value == null || value <= 0 ? null : percent(value);
    if (weapon !== null) {
      const { criticalChance, criticalMultiplier, speedMultiplier, falloffDistance } = weapon;
      const critical = `${rounded(criticalMultiplier ?? 1)}x damage`;
      add("Critical hit", share(criticalChance), critical);
      // `MeleeItem.DamageCharacter` rolls for both only after a heavy attack, and the others after each hit.
      const heavy = weapon.kind === "melee" ? "heavy attacks only" : null;
      add("Stun chance", share(weapon.stunChance), heavy);
      const wound = this.#bleeding(weapon);
      const harm = [heavy, wound?.harm].filter((part) => part != null).join(", ");
      add("Bleed chance", wound?.chance ?? null, harm);
      add(
        "Stealth attack",
        // Bows and a few broken rows hold 0 where a number would stand.
        !weapon.stealthMultiplier || weapon.stealthMultiplier === 1
          ? null
          : `${rounded(weapon.stealthMultiplier)}x damage`,
      );
      add(
        "Attack speed",
        // Bows hold 0 where a number would stand.
        speedMultiplier ? percent(speedMultiplier) : null,
      );
      // `ProjectileSettings.CalculateDamageFalloff` goes down to nothing over the second distance.
      const falloff = weapon.falloff ?? -1;
      const end = rounded((falloffDistance ?? 0) + falloff);
      add(
        "Range",
        !falloffDistance || falloff < 0 ? null : `${end} m`,
        falloff > 0 ? `full damage up to ${rounded(falloffDistance ?? 0)} m` : null,
      );
      const ground = share(weapon.recoverChance);
      const body = share(weapon.staysInTargetChance);
      add(
        "Chance to pick it up again",
        ground ?? body,
        ground === body
          ? null
          : ground === null
            ? "only from a dead enemy"
            : body === null
              ? "never from a dead enemy"
              : `${body} from a dead enemy`,
      );
    }
    const wear = WEAR[gameClass];
    if (equipment?.durability != null && wear !== undefined) {
      const perUse = Math.abs(balanceNumber(balance, `RPGBalance.${wear.perUse}`));
      const left = balanceNumber(balance, `RPGBalance.${wear.rest}`);
      const rest = left === 0.5 ? "half" : `${percent(left)} of`;
      if (perUse > 0)
        add(
          "Durability",
          `${grouped(Math.round(equipment.durability / perUse))} ${wear.unit}`,
          `and then only ${rest} the ${wear.what}`,
          `Once it breaks, it ${wear.does} ${rest} its ${wear.what}.`,
        );
    }
    if (potion !== null && !potion.drinkable && potion.radius > 0) {
      add("Radius", `${rounded(potion.radius)} m`);
    }
    // Without a number of uses the kit is that of the Demo, which nobody can get and which repairs by other rules.
    if (repairKit !== null && repairKit.uses !== null) {
      const { uses, addedDurability, addedShare, baseMultiplier } = repairKit;
      add("Uses", String(uses));
      // `RepairUILayer.KitCalculateNewDurability`. The skill of the repaired item adds a little.
      const [points, share] = [addedDurability * baseMultiplier, addedShare * baseMultiplier];
      add(
        "Each use repairs",
        `${rounded(points)} durability`,
        `and ${percent(share)} of the full durability`,
      );
    }
    return details;
  }

  /**
   * The chance and the harm of what `MeleeItem.DamageCharacter` and its like apply. Null for a weapon that
   * wounds nobody.
   */
  #bleeding({ bleedChance, bleedEffect, bleedMultiplier }: Weapon): {
    chance: string;
    harm: string;
  } | null {
    if (bleedChance === null || bleedChance <= 0 || bleedEffect === null) return null;
    const { effect, level, lifetime } = bleedEffect;
    const damage = this.#damageOf(effect.id, level * (bleedMultiplier ?? 1));
    if (damage === 0) return null;
    return { chance: percent(bleedChance), harm: `${damage} damage over ${rounded(lifetime)} s` };
  }

  /** The number in the game's own text about an effect, which it wrote for two levels. It grows evenly. */
  #damageOf(effectId: string, level: number): number {
    const at = this.#numberOf(effectId);
    if (at === null) throw new Error(`The game doesn't say what the effect ${effectId} does.`);
    return rounded(at(level));
  }

  #applied(effects: readonly AppliedEffect[]): Applied[] {
    return effects.flatMap(({ effect, level, lifetime }) => {
      const name = shownText(this.loaded.rows.effect.get(effect.id)?.name ?? null);
      if (name === null) return [];
      return [
        { effect: name, level: rounded(level), seconds: lifetime < 0 ? null : rounded(lifetime) },
      ];
    });
  }

  #book({ book }: Item): BookFacts | null {
    if (book === null) return null;
    const stat =
      book.gainedStat === null ? undefined : this.loaded.rows.stat.get(book.gainedStat.id);
    const name = shownText(stat?.name ?? null);
    return {
      pages: bookPages(book.text ?? "", this.loaded.snapshot.textMarks),
      pictureSha256: book.imageSha256,
      raises:
        name === null || book.gainedStatAmount === null
          ? null
          : { name, by: book.gainedStatAmount },
    };
  }
}

/** `EquipItem.GetFullItemMoneyValue` of an item without wear. */
export function worth({ value, equipment }: Item): number {
  return value + ((equipment?.enchantments.length ?? 0) > 0 ? (equipment?.enchantedCost ?? 0) : 0);
}

/** `PotionRecipe.GetPotion`: the last product whose skill the player has, and the first one below that. */
export function productsBySkill({ products, minimumSkill: needed }: Recipe): {
  readonly itemId: string;
  readonly skill: { readonly from: number; readonly to: number | null } | null;
}[] {
  const least = needed ?? 0;
  return products.flatMap(({ item, minimumSkill }, position) => {
    const next = products[position + 1]?.minimumSkill ?? null;
    const from = position === 0 ? least : Math.max(minimumSkill ?? 0, least);
    const to = next === null ? null : next - 1;
    if (to !== null && to < from) return [];
    return [{ itemId: item.id, skill: from === 0 && to === null ? null : { from, to } }];
  });
}
