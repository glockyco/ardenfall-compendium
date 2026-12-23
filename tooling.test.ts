import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "bun:test";
import { join } from "node:path";

type DecompileOptionsInput = {
  assembly: string;
  gameVersion: string;
  sha256: string;
  repoRoot: string;
  outRoot?: string;
  fullIl?: boolean;
};

type DecompileOptions = {
  assembly: string;
  gameVersion: string;
  sha256: string;
  repoRoot: string;
  outRoot: string;
  outputDir: string;
  fullIl: boolean;
};

type DecompileCommand = {
  name: string;
  args: string[];
  stdoutPath: string | null;
  allowFailure?: boolean;
};

type DecompilePlan = DecompileOptions & { commands: DecompileCommand[] };

const importModule = <T>(specifier: string) => import(specifier) as Promise<T>;
const { buildCommandPlan, defaultOptions } = await importModule<{
  buildCommandPlan(options: DecompileOptions): DecompilePlan;
  defaultOptions(options: DecompileOptionsInput): DecompileOptions;
}>("./scripts/decompile-ardenfall.ts");

function ruleConditions(frontMatter: string): string[] {
  const start = frontMatter.indexOf("condition:");
  if (start < 0) return [];
  const rest = frontMatter.slice(start + "condition:".length);
  const nextKey = rest.search(/\n[a-zA-Z_]+:/);
  const region = nextKey < 0 ? rest : rest.slice(0, nextKey);
  return [...region.matchAll(/'((?:[^']|'')*)'|"((?:[^"\\]|\\.)*)"/g)].map((match) =>
    (match[1] ?? match[2] ?? "").replace(/''/g, "'"),
  );
}

function compileRuleCondition(condition: string): RegExp {
  const inlineFlags = /^\((\?[ims]+)\)/.exec(condition);
  const body = inlineFlags ? condition.slice(inlineFlags[0].length) : condition;
  const flags = new Set([...(inlineFlags?.[1]?.slice(1) ?? ""), "s"]);
  return new RegExp(body, [...flags].join(""));
}

describe("agent rules", () => {
  // A rule whose regex stops matching is silently dead, so each one carries a sample of
  // the anti-pattern it guards and a sample of the clean code it must ignore.
  it("fires each anti-pattern rule on its pattern and not on clean code", () => {
    const controls: Record<string, { pattern: string; clean: string }> = {
      "no-verify-commit": {
        pattern: 'git commit -m "wip" --no-verify',
        clean: 'git commit -m "wip"',
      },
      "source-text-test": {
        pattern:
          'const source = readFileSync("site/src/routes/items/+page.svelte", "utf8");\nexpect(source).toContain("ItemIcon");',
        clean:
          'const rows = db.query("SELECT name FROM items").all();\nexpect(rows).toHaveLength(9);',
      },
    };

    const ruleFiles = readdirSync(".omp/rules").filter((name) => name.endsWith(".md"));
    expect(ruleFiles.map((name) => name.replace(/\.md$/, "")).sort()).toEqual(
      Object.keys(controls).sort(),
    );

    for (const [name, control] of Object.entries(controls)) {
      const frontMatter = /^---\n([\s\S]*?)\n---\n/.exec(
        readFileSync(join(".omp/rules", `${name}.md`), "utf8"),
      )?.[1];
      if (!frontMatter) throw new Error(`.omp/rules/${name}.md has no front matter`);

      const conditions = ruleConditions(frontMatter);
      if (conditions.length === 0) {
        throw new Error(`.omp/rules/${name}.md declares no condition, so it never fires`);
      }
      const patterns = conditions.map(compileRuleCondition);
      if (!patterns.some((pattern) => pattern.test(control.pattern))) {
        throw new Error(`Rule ${name} does not match the anti-pattern it describes`);
      }
      if (patterns.some((pattern) => pattern.test(control.clean))) {
        throw new Error(`Rule ${name} matches clean code, so it cries wolf`);
      }
    }
  });
});

describe("decompilation tooling", () => {
  it("plans reproducible decompile commands for the Ardenfall game assembly", () => {
    const options = defaultOptions({
      assembly: "mod/libs/Assembly-CSharp.dll",
      gameVersion: "0.0.10.91",
      sha256: "abcdef1234567890",
      repoRoot: "/repo",
    });

    const plan = buildCommandPlan(options);

    expect(plan.outputDir).toBe("/repo/.decompiled/0.0.10.91-abcdef123456");
    expect(plan.commands.some((command) => command.args.includes("--nested-directories"))).toBe(
      true,
    );
    const projectCommand = plan.commands.find((command) => command.name === "ilspy project");
    expect(projectCommand?.allowFailure).toBe(true);
    expect(
      plan.commands.some(
        (command) => command.name.startsWith("ilspy type") && !command.allowFailure,
      ),
    ).toBe(true);
    expect(plan.commands.some((command) => command.args.includes("Ardenfall.Item.ItemData"))).toBe(
      true,
    );
    expect(
      plan.commands.some((command) => command.args.includes("Ardenfall.Item.ThrowingPotionData")),
    ).toBe(true);
    expect(
      plan.commands.some((command) => command.args.includes("Ardenfall.LeveledSpellData")),
    ).toBe(true);
    expect(
      plan.commands.some((command) => command.args.includes("Ardenfall.Item.LeveledSpellData")),
    ).toBe(false);
    expect(plan.commands.some((command) => command.args.includes("--ilcode"))).toBe(true);
  });
});
