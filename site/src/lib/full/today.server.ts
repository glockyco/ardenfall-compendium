import type {
  CharacterDocument,
  EffectText,
  Facts,
  ItemDocument,
} from "../../../../pipeline/src/publish/document.ts";
import {
  FULL,
  type Growth,
  grownTo,
  type GrownText,
  type Learned,
  type Scale,
  shareOf,
  skillForFull,
  textAt,
  written,
} from "../../../../pipeline/src/rules/scaling.ts";

// The documents say how every number follows the character. The pages of today show the spell of an item as a range, a potion as
// the game's tooltip writes it with a note for a new character, and everything else as the tooltip has it.

/** The number of the tooltip belongs to a character who neither adds nor takes anything. */
const TOOLTIP = { times: 1, plus: 0 };
const RANGE = /\d+(?:\.\d+)?/g;

export class Today {
  readonly #start: Learned;
  readonly #names: ReadonlyMap<string, string>;

  constructor(private readonly character: CharacterDocument) {
    const { stats } = character;
    const startOf = (isAttribute: boolean) => stats.find((stat) => stat.isAttribute === isAttribute)!.start; // prettier-ignore
    this.#start = { attribute: startOf(true), skill: startOf(false) };
    this.#names = new Map(stats.map(({ id, name }) => [id, name]));
  }

  #shareAt(scale: Scale, learned: Learned) {
    const curve = this.character.curves[scale.curve];
    if (!curve) throw new Error(`the documents have no rule for ${scale.curve}`);
    return shareOf(curve, scale, learned);
  }

  /** From a new character to the strongest one, such as "Applies 23 to 35 Frost Damage on Hit". */
  #ranged(effect: GrownText): string {
    if (effect.grows === null) return effect.text;
    const [low, high] = [this.#start, FULL].map((learned) =>
      textAt(effect, (scale) => this.#shareAt(scale, learned)),
    ) as [string, string];
    const most = high.match(RANGE) ?? [];
    let at = 0;
    return low
      .replace(RANGE, (number) => {
        const other = most[at++]!;
        return number === other ? number : `${number} to ${other}`;
      })
      .replace(/\b(to \d+(?:\.\d+)?) second\b/g, "$1 seconds");
  }

  /** A text for someone who has just learned enough for the item, and is new otherwise. */
  withSkill(effect: GrownText): string {
    return textAt(effect, (scale) =>
      this.#shareAt(scale, { ...this.#start, skill: Math.max(this.#start.skill, scale.minimum) }),
    );
  }

  readonly item = (document: ItemDocument): ItemDocument => ({
    ...document,
    versions: document.versions.map((version) => ({
      ...version,
      facts: this.#facts(version.facts),
    })),
  });

  #facts(facts: Facts): Facts {
    const effects = facts.effects.map((effect): EffectText => {
      const isSpell = /^(?:spell|slate)$/.test(effect.grows?.scale.curve ?? "");
      const text = isSpell ? this.#ranged(effect) : textAt(effect, () => TOOLTIP);
      return { when: effect.when, text, grows: null };
    });
    const spell = facts.effects.find(({ grows }) => /^(?:spell|slate)$/.test(grows?.scale.curve ?? "")); // prettier-ignore
    const isRanged = effects.some(({ text }) => /\d to \d/.test(text));
    return {
      ...facts,
      effects,
      notes: [
        ...(spell?.grows && isRanged ? [this.#whom(spell.grows.scale)] : []),
        ...facts.notes,
        ...this.#potion(facts.effects),
      ],
    };
  }

  #whom({ curve, attribute, skill }: Scale): string {
    const [first, second] = [attribute, skill].map((id) => this.#names.get(id ?? "") ?? "");
    const needs = this.character.curves[curve]?.tooLow === null ? " with the required skill" : "";
    return `The low numbers are for a new character${needs}, the high ones for ${first} ${FULL.attribute} and ${second} ${FULL.skill}.`;
  }

  /** One sentence can't hold more than one number, so a potion with several effects has no note. */
  #potion(effects: readonly GrownText[]): string[] {
    const { potion } = this.character.curves;
    const grows = effects.flatMap((effect) =>
      effect.grows?.scale.curve === "potion" ? [{ effect, ...effect.grows }] : [],
    );
    const [only] = grows;
    const growing = only?.numbers.flatMap((growth, at) => (growth ? [{ growth, at }] : [])) ?? [];
    const [first] = growing;
    if (!potion || !only || !first || grows.length > 1 || growing.length > 1) return [];
    if (first.growth.isInverse) return [];
    // Another number of the same text would leave open which one the note means.
    const others = [...only.effect.text.matchAll(/\d+(?:\.\d+)?(?! seconds?\b)(?![\d.])/g)];
    if (others.length > 1) return [];
    const at = (growth: Growth, times: number) => written(grownTo(growth, { times, plus: 0 }));
    const full = at(first.growth, 1);
    const start = at(first.growth, this.#shareAt(only.scale, this.#start).times);
    if (start === full) return [];
    const { 0: shown, index } = [...only.effect.text.matchAll(RANGE)][first.at]!;
    const unit = only.effect.text.charAt(index + shown.length) === "%" ? "%" : "";
    return [
      `You need ${this.#names.get(only.scale.skill ?? "")} ${skillForFull(potion, FULL.attribute)} for the full effect.`,
      `A new character gets ${start}${unit} instead of ${full}${unit}.`,
    ];
  }
}
