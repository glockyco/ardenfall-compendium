import type { AppliedEffect, Item, Recipe } from "../../../contract/generated/snapshot.ts";
import { balanceNumber } from "../rules/checks.ts";
import type { LoadedSnapshot } from "../snapshot/load.ts";
import type {
  Applied,
  BookFacts,
  Facts,
  IngredientFacts,
  Link,
  RecipeFacts,
  RecipeProductFacts,
  SpellLink,
} from "./document.ts";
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
  Weapon: "Hand",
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

const TYPED_CLASSES = /^(?:Melee|Bow|Arrow|Throwing|Armor|SlateSpell|StaveSpell)ItemData$/;

/** Turns rows into what a player reads about an item. */
export class FactReader {
  readonly #tooltips: ReadonlyMap<string, readonly string[]>;

  constructor(
    private readonly loaded: LoadedSnapshot,
    /** The name and page of an item. */
    private readonly link: (itemId: string) => Link | null,
    /** The page of a spell. Null for one that the site doesn't have. */
    private readonly spellLink: (spellId: string) => SpellLink | null = () => null,
  ) {
    this.#tooltips = new Map(
      loaded.snapshot.gameAnswers
        .filter(({ question, about }) => question === "tooltip" && about.kind === "item")
        .map(({ about, answer }) => [about.id, answer]),
    );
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
    if (item.weapon?.kind === "thrown") return "Thrown weapon";
    if (item.spell !== null) return item.spell.slateType ?? "Stave";
    if (item.equipment !== null) return "Hand-held item";
    if (item.gameClass === "ConsumableItemData") {
      const family = ancestors.map(({ name }) => FAMILIES[name ?? ""]).find((word) => word);
      return family ?? "Food";
    }
    if (item.gameClass === "CurrencyItemData") return "Money";
    if (isUnder("key")) return "Key";
    if (item.questItem || this.#category(item) === "Quest") return "Quest item";
    const isIngredient = item.tags.some(
      ({ id }) => this.loaded.rows.itemTag.get(id)?.tagType === "Alchemy",
    );
    return isIngredient || isUnder("ingr") ? "Ingredient" : "Miscellaneous";
  }

  facts(item: Item): Facts {
    const { equipment, weapon, armor, spell } = item;
    const { rows } = this.loaded;
    const taught = item.teachesRecipe === null ? null : rows.recipe.get(item.teachesRecipe.id);
    const effects = this.#tooltip(item).effects.map(({ when, text }) => ({ when, text }));
    // A recipe with several products has no tooltip. The game shows this line instead.
    const described = effectText(taught?.description ?? "");
    if (effects.length === 0 && described !== null) effects.push({ when: null, text: described });
    const slots = equipment?.slots.join("+") ?? "";
    return {
      description: shownText(item.description),
      slot: slots.startsWith("Plush") ? null : (SLOTS[slots] ?? null),
      twoHanded: equipment?.twoHanded ?? false,
      value: worth(item),
      weight: rounded(item.weight),
      damage: weapon === null ? null : rounded(weapon.damage),
      heavyAttackDamage:
        weapon?.heavyAttackMultiplier == null
          ? null
          : rounded(weapon.damage * weapon.heavyAttackMultiplier),
      physicalThreshold: armor === null ? null : rounded(armor.physicalRating),
      magicThreshold: armor?.magicRating == null ? null : rounded(armor.magicRating),
      addedMana: (armor?.addedMana ?? 0) <= 0 ? null : rounded(armor?.addedMana ?? 0),
      manaCost: spell === null ? null : Math.trunc(spell.manaCost),
      cooldown: spell === null || spell.cooldown <= 0 ? null : rounded(spell.cooldown),
      skill: this.#skill(item),
      details: this.#details(item),
      effects,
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
      products: productsBySkill(recipe, this.loaded).flatMap(
        ({ itemId, skill }): RecipeProductFacts[] => {
          const item = this.link(itemId);
          return item === null ? [] : [{ item, skill }];
        },
      ),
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

  #skill({ equipment, spell }: Item): Facts["skill"] {
    const { rows } = this.loaded;
    const spellRow = spell?.primary == null ? undefined : rows.spell.get(spell.primary.ref.id);
    const minimum = equipment?.minimumSkill ?? spell?.minimumSkill ?? null;
    const id = equipment?.skill?.id ?? spellRow?.skill?.id;
    const stat = id === undefined ? undefined : rows.stat.get(id);
    const name = shownText(stat?.name ?? null);
    // A scroll needs no skill, and its minimum is null.
    return name === null || stat?.used !== true || minimum === null ? null : { name, minimum };
  }

  #details(item: Item): Facts["details"] {
    const { balance } = this.loaded.snapshot;
    const { equipment, weapon, potion, repairKit, gameClass } = item;
    const details: { label: string; value: string }[] = [];
    const add = (label: string, value: string | null): void => {
      if (value !== null) details.push({ label, value });
    };
    const share = (value: number | null | undefined) =>
      value == null || value <= 0 ? null : percent(value);
    if (weapon !== null) {
      const { criticalChance, criticalMultiplier, speedMultiplier, falloffDistance } = weapon;
      const critical = share(criticalChance);
      add(
        "Critical hit",
        critical === null
          ? null
          : `${critical} for ${rounded(criticalMultiplier ?? 1)} times the damage`,
      );
      add("Chance to stun", share(weapon.stunChance));
      add("Chance to bleed", share(weapon.bleedChance));
      add(
        "Sneak attack",
        // Bows and a few broken rows hold 0 where a number would stand.
        !weapon.stealthMultiplier || weapon.stealthMultiplier === 1
          ? null
          : `${rounded(weapon.stealthMultiplier)} times the damage`,
      );
      add(
        "Attack speed",
        !speedMultiplier || speedMultiplier === 1 ? null : percent(speedMultiplier),
      );
      add(
        "Full damage up to",
        !falloffDistance || (weapon.falloff ?? -1) < 0 ? null : `${rounded(falloffDistance)} m`,
      );
      add("Chance to pick it up again", share(weapon.recoverChance));
    }
    const wear: Record<string, [field: string, unit: string]> = {
      MeleeItemData: ["meleeDurabilityRemoveVal", "hits"],
      BowItemData: ["bowDurabilityRemoveVal", "shots"],
      ArmorItemData: ["armorDurabilityRemoveVal", "hits taken"],
      StaveSpellItemData: ["spellDurabilityRemoveVal", "casts"],
    };
    const [field, unit] = wear[gameClass] ?? [];
    if (equipment?.durability != null && field !== undefined && unit !== undefined) {
      const perUse = Math.abs(balanceNumber(balance, `RPGBalance.${field}`));
      if (perUse > 0) add("Breaks after", `${Math.round(equipment.durability / perUse)} ${unit}`);
    }
    if (potion !== null && !potion.drinkable && potion.radius > 0) {
      add("Radius", `${rounded(potion.radius)} m`);
    }
    if (repairKit !== null && repairKit.uses !== null) add("Uses", String(repairKit.uses));
    return details;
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
export function productsBySkill(
  { id: recipeId, products, minimumSkill: needed }: Recipe,
  { rows, rules }: Pick<LoadedSnapshot, "rows" | "rules">,
): {
  readonly itemId: string;
  readonly skill: { readonly from: number; readonly to: number | null } | null;
}[] {
  const least = needed ?? 0;
  const isDrink = (id: string | undefined) => rows.item.get(id ?? "")?.potion?.drinkable ?? null;
  // In the Demo one recipe makes a potion to drink and one to throw, each by the skill.
  const kinds = Map.groupBy(products, ({ item }) => isDrink(item.id));
  return [...kinds.values()].flatMap((same) =>
    same.flatMap(({ item, minimumSkill }, position) => {
      const next = same[position + 1]?.minimumSkill ?? null;
      const from = position === 0 ? least : Math.max(minimumSkill ?? 0, least);
      const last = rules.lastSkill(recipeId, item.id);
      const to = next === null ? last : Math.min(next - 1, last ?? Infinity);
      if (to !== null && to < from) return [];
      return [{ itemId: item.id, skill: from === 0 && to === null ? null : { from, to } }];
    }),
  );
}
