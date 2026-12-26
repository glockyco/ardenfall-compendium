import { isGap } from "../../../contract/gaps.ts";
import type { GameAnswer, GameQuestion, Kind } from "../../../contract/generated/snapshot.ts";
import type { Difficulty } from "../rules/checks.ts";
import { type Loot, LootOdds } from "../rules/loot.ts";
import { shownItemName } from "../rules/names.ts";
import { factNumbers, itemNumbers, shownNumbers, shows } from "./facts.ts";
import { plainText } from "./markup.ts";
import type { Finding } from "./findings.ts";
import type { LoadedSnapshot } from "./load.ts";
import { nameOf } from "./names.ts";

/**
 * The chance that correct loot rules fail anywhere in one export. Each comparison gets an equal
 * share of it.
 */
export const FALSE_ALARM_CHANCE = 1e-6;

const DIFFICULTIES: readonly Difficulty[] = ["low", "medium", "high"];

/** Compares what the running game answered with what the rows say. */
export function checkAnswers(loaded: LoadedSnapshot): Finding[] {
  const loot = new LootOdds(loaded.rows.lootList);
  const findings = missingAnswers(loaded);
  const rolls: RollComparison[] = [];
  for (const answer of loaded.snapshot.gameAnswers) {
    try {
      if (answer.question === "lootRolls") rolls.push(...rollComparisons(loot, answer));
      else for (const text of differences(loaded, loot, answer)) findings.push(found(answer, text));
    } catch (error) {
      // An answer in another form, or a list the rules cannot roll, is a finding like any other.
      findings.push(found(answer, error instanceof Error ? error.message : String(error)));
    }
  }
  findings.push(...unlikelyRolls(rolls));
  return findings;
}

function found({ about, question, inputs }: GameAnswer, text: string): Finding {
  const at = inputs.length === 0 ? "" : ` (${inputs.join(", ")})`;
  return {
    rule: `answer ${question} ${about.kind}`,
    subject: [about.id, ...inputs, text].join("\n"),
    message: `${about.kind} ${about.id}, ${question}${at}: ${text}`,
  };
}

function differences(loaded: LoadedSnapshot, loot: LootOdds, answer: GameAnswer): string[] {
  switch (answer.question) {
    case "tooltip":
      return tooltipDifferences(loaded, answer);
    case "name":
      return nameDifferences(loaded, answer);
    case "shopStock":
      return stockDifferences(loaded, loot, answer);
    case "checkThreshold":
      return thresholdDifferences(loaded, answer);
    case "bookPages":
      return pageDifferences(loaded, answer);
    case "lootRolls":
      return [];
  }
}

function tooltipDifferences({ snapshot, rows }: LoadedSnapshot, answer: GameAnswer): string[] {
  const { about } = answer;
  let facts: Set<number>;
  if (about.kind === "item") {
    facts = itemNumbers(rows, existing(rows.item.get(about.id)));
  } else if (about.kind === "effect") {
    facts = factNumbers(rows, rows.effect.get(about.id), [input(answer, "level")]);
    facts.add(input(answer, "lifetime"));
  } else {
    // The games differ in how many slots a spell or an enchantment has.
    const slots = answer.inputs.filter((given) => /^level\d+=/.test(given)).length;
    const levels = Array.from({ length: Math.max(slots, 1) }, (_, at) =>
      input(answer, `level${at + 1}`),
    );
    facts = factNumbers(rows, rows[about.kind].get(about.id), levels);
  }
  // Where the export lacks the values of tooltips, a sentence can name a number that no field holds. The
  // lines such as `Weight: 2` and the limit of a spell still have their fields.
  const lacksValues = snapshot.gaps.some(
    ({ record, member }) => record === "Tooltip" && member === "values",
  );
  const checked = lacksValues
    ? answer.answer.flatMap((line) =>
        /^[A-Z][A-Za-z ]*: [-\d./]+$/.test(line) ? line : (/up to Level \d+/.exec(line)?.[0] ?? []),
      )
    : answer.answer;
  const unknown = new Set(checked.flatMap(shownNumbers).filter((number) => !shows(facts, number)));
  return [...unknown].map(
    (number) => `the tooltip shows ${number}, which no fact of the row holds`,
  );
}

function nameDifferences({ rows }: LoadedSnapshot, { about, answer }: GameAnswer): string[] {
  const name =
    (about.kind === "item"
      ? shownItemName(rows, existing(rows.item.get(about.id)))
      : nameOf(rows[about.kind].get(about.id))) ?? "";
  const shown = answer.join("\n");
  return shown.trim() === name.trim()
    ? []
    : [`the game shows the name "${shown}", the row has "${name}"`];
}

function stockDifferences({ rows }: LoadedSnapshot, loot: LootOdds, answer: GameAnswer): string[] {
  const shop = existing(rows.shop.get(answer.about.id));
  const level = input(answer, "level");
  const position = input(answer, "stock");
  const stock = shop.stock[position];
  if (stock === undefined) return [`the row has no stock ${position}`];

  const texts = level === shop.level ? [] : [`the game used level ${level}, the row ${shop.level}`];
  const counted = (refs: typeof stock.lists) =>
    refs.map(({ ref, count }) => ({ id: ref.id, count }));
  const possible = loot.rollAll(counted(stock.lists), counted(stock.items), level);
  const generated = new Map(
    answer.answer.map((line) => {
      const [, count, item] = parsed(/^(\d+) (.+)$/, line);
      return [item, Number(count)] as const;
    }),
  );
  for (const item of new Set([...generated.keys(), ...possible.keys()])) {
    const count = generated.get(item) ?? 0;
    const { min, max } = possible.get(item) ?? { min: 0, max: 0 };
    if (count < min || count > max) {
      texts.push(`the shop generated ${count} of item ${item}, possible are ${min} to ${max}`);
    }
  }
  return texts;
}

function thresholdDifferences({ rules, rows }: LoadedSnapshot, answer: GameAnswer): string[] {
  const difficulty = DIFFICULTIES.find((name) => name === textInput(answer, "difficulty"));
  if (difficulty === undefined) return ["the difficulty is none of low, medium and high"];
  const { isAttribute } = existing(rows.stat.get(answer.about.id));
  const level = input(answer, "level");
  const computed = rules.checkThreshold({ level, difficulty, isAttribute });
  const [, asked] = parsed(/^(-?\d+)$/, answer.answer.join("\n"));
  return Number(asked) === computed ? [] : [`the game asks for ${asked}, the rule for ${computed}`];
}

/** The pages hold the whole text and nothing else. Spaces around a page break don't count. */
function pageDifferences({ rows }: LoadedSnapshot, answer: GameAnswer): string[] {
  const { book } = existing(rows.item.get(answer.about.id));
  if (book === null) return ["the row has no book"];
  const squeeze = (text: string) => plainText(text).replace(/\s+/g, "");
  const pages = squeeze(answer.answer.join(""));
  const text = squeeze(book.text ?? "");
  if (pages === text) return [];
  let same = 0;
  while (same < text.length && pages[same] === text[same]) same++;
  return [
    `the pages hold ${pages.length} characters, the row ${text.length}, ` +
      `and they differ from character ${same + 1}`,
  ];
}

interface RollComparison {
  readonly answer: GameAnswer;
  readonly item: string;
  readonly text: string;
  /** An upper bound for the chance of a result this far off when the rules are right. */
  readonly likelihood: number;
}

function rollComparisons(loot: LootOdds, answer: GameAnswer): RollComparison[] {
  const rolls = input(answer, "rolls");
  if (!Number.isInteger(rolls) || rolls < 1)
    throw new Error(`rolls=${rolls} is no number of rolls`);
  const computed: Loot = loot.roll(answer.about.id, input(answer, "level"));
  const rolled = new Map(
    answer.answer.map((line) => {
      const [, item, appearances, total] = parsed(/^(.+) (\d+) (\d+)$/, line);
      return [item, { appearances: Number(appearances), total: Number(total) }] as const;
    }),
  );
  return [...new Set([...rolled.keys(), ...computed.keys()])].flatMap((item) => {
    const { appearances, total } = rolled.get(item) ?? { appearances: 0, total: 0 };
    const odds = computed.get(item) ?? { chance: 0, expected: 0, variance: 0, min: 0, max: 0 };
    return [
      {
        answer,
        item,
        text: `item ${item} appeared in ${appearances} of ${rolls} rolls, computed is a chance of ${odds.chance}`,
        likelihood: chanceBound(appearances, rolls, odds.chance),
      },
      {
        answer,
        item,
        text: `item ${item} came ${total} times in ${rolls} rolls, computed are ${odds.expected} a roll`,
        likelihood: totalBound(total - rolls * odds.expected, rolls, odds),
      },
    ];
  });
}

function unlikelyRolls(comparisons: readonly RollComparison[]): Finding[] {
  const limit = FALSE_ALARM_CHANCE / comparisons.length;
  return comparisons
    .filter(({ likelihood }) => likelihood < limit)
    .map(({ answer, item, text }) => ({
      ...found(answer, text),
      // Any change to the list changes its rolls, and a reason has to outlive them.
      subject: [answer.about.id, ...answer.inputs, item].join("\n"),
    }));
}

/** The Chernoff bound for a share of rolls, which holds for rare items as well. */
export function chanceBound(appearances: number, rolls: number, chance: number): number {
  const share = appearances / rolls;
  const part = (seen: number, computed: number) =>
    seen === 0 ? 0 : computed <= 0 ? Infinity : seen * Math.log(seen / computed);
  return 2 * Math.exp(-rolls * (part(share, chance) + part(1 - share, 1 - chance)));
}

/** Bernstein's bound for the sum of the rolls, which lie between the least and the most of one. */
export function totalBound(
  difference: number,
  rolls: number,
  { variance, min, max }: { variance: number; min: number; max: number },
): number {
  const off = Math.abs(difference);
  if (off <= 1e-9 * rolls * Math.max(max, 1)) return 1;
  return 2 * Math.exp(-(off * off) / 2 / (rolls * variance + ((max - min) * off) / 3));
}

/** An export that did not ask the game would pass every comparison, so each question is required. */
function missingAnswers({ snapshot, rows }: LoadedSnapshot): Finding[] {
  const asked = new Set(
    snapshot.gameAnswers.map(({ about, question }) => `${question} ${about.kind} ${about.id}`),
  );
  // Where the game's own code throws, the problem is the finding.
  const failed = new Set(
    snapshot.problems
      .filter(({ kind, member }) => kind === "readFailed" && member.endsWith("Tooltip"))
      .map(({ owner }) => `tooltip ${owner?.kind} ${owner?.id}`),
  );
  const findings: Finding[] = [];
  const missing = (question: GameQuestion, kind: Kind, id: string, detail = ""): void => {
    findings.push({
      rule: `answer missing ${question} ${kind}`,
      subject: `${id}\n${detail}`,
      message: `${kind} ${id}: the export did not ask the game for ${question}${detail}`,
    });
  };
  const require = (question: GameQuestion, kind: Kind, rows: readonly { id: string }[]): void => {
    for (const { id } of rows) {
      if (!asked.has(`${question} ${kind} ${id}`) && !failed.has(`${question} ${kind} ${id}`)) {
        missing(question, kind, id);
      }
    }
  };
  // An item without a name is a template for others.
  const named = snapshot.items.filter((item) => item.name !== null);
  require("name", "item", named);
  require("tooltip", "item", named.filter((item) => {
    // The game cannot describe a template without its spell or recipe.
    if (
      item.spell === null ? item.gameClass.endsWith("SpellItemData") : item.spell.primary === null
    )
      return false;
    if (item.gameClass.endsWith("PotionRecipeItemData") && item.teachesRecipe === null)
      return false;
    // The Demo's tooltip of a recipe needs the player, whom the menu doesn't have.
    if (item.teachesRecipe !== null && isGap(snapshot, "recipes")) return false;
    // The tooltip of a recipe with a product for each skill level depends on the player.
    const recipe = item.teachesRecipe === null ? null : rows.recipe.get(item.teachesRecipe.id);
    return !recipe?.products.some((product) => product.minimumSkill !== null);
  }));
  require("tooltip", "spell", snapshot.spells);
  require("tooltip", "enchantment", snapshot.enchantments);
  require("tooltip", "effect", snapshot.effects);
  if (!isGap(snapshot, "recipes")) require("name", "recipe", snapshot.recipes);
  require("lootRolls", "lootList", snapshot.lootLists);
  // A note can be a picture alone.
  require("bookPages", "item", snapshot.items.filter(
    (item) => typeof item.book?.text === "string",
  ));

  const stocks = new Set(
    snapshot.gameAnswers
      .filter(({ question }) => question === "shopStock")
      .map((answer) => `${answer.about.id} ${rawInput(answer, "stock")}`),
  );
  for (const shop of isGap(snapshot, "shops") ? [] : snapshot.shops) {
    shop.stock.forEach((_, position) => {
      if (!stocks.has(`${shop.id} ${position}`)) {
        missing("shopStock", "shop", shop.id, ` of stock ${position}`);
      }
    });
  }

  // The rule differs between attributes and skills, and by difficulty.
  const attributes = new Set(snapshot.stats.filter((s) => s.isAttribute).map((s) => s.id));
  const checks = new Set(
    snapshot.gameAnswers
      .filter(({ question }) => question === "checkThreshold")
      .map((answer) => `${attributes.has(answer.about.id)} ${rawInput(answer, "difficulty")}`),
  );
  for (const isAttribute of new Set(snapshot.stats.map((stat) => stat.isAttribute))) {
    for (const difficulty of DIFFICULTIES) {
      if (checks.has(`${isAttribute} ${difficulty}`)) continue;
      const group = isAttribute ? "attributes" : "skills";
      missing("checkThreshold", "stat", group, ` at difficulty ${difficulty}`);
    }
  }
  return findings;
}

function rawInput({ inputs }: GameAnswer, name: string): string | undefined {
  return inputs.find((entry) => entry.startsWith(`${name}=`))?.slice(name.length + 1);
}

function textInput(answer: GameAnswer, name: string): string {
  const value = rawInput(answer, name);
  if (value === undefined) throw new Error(`the answer lacks the input ${name}`);
  return value;
}

function input(answer: GameAnswer, name: string): number {
  const text = textInput(answer, name);
  const value = Number(text);
  if (text.trim() === "" || !Number.isFinite(value))
    throw new Error(`${name}=${text} is no number`);
  return value;
}

function parsed(pattern: RegExp, line: string): [string, string, string, string] {
  const match = pattern.exec(line);
  if (match === null) throw new Error(`the answer "${line}" has another form than agreed`);
  return [match[0], match[1] ?? "", match[2] ?? "", match[3] ?? ""];
}

/** Loading checked that every reference has a row. */
function existing<TRow>(row: TRow | undefined): TRow {
  if (row === undefined) throw new Error("the snapshot has no such row");
  return row;
}
