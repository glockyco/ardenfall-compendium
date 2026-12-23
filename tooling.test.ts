import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { describe, expect, it } from "bun:test";
import { Database } from "bun:sqlite";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { stagePaths } from "./site/stage-paths.mjs";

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

type StageArtifactModule = {
  stageArtifact(options: {
    artifactDir: string;
    siteDir?: string;
    mode: "fixture" | "release";
  }): Promise<{ manifest: object; targetDir: string }>;
};

const importModule = <T>(specifier: string) => import(specifier) as Promise<T>;
const { buildCommandPlan, defaultOptions } = await importModule<{
  buildCommandPlan(options: DecompileOptions): DecompilePlan;
  defaultOptions(options: DecompileOptionsInput): DecompileOptions;
}>("./scripts/decompile-ardenfall.ts");
function sha256(content: string | Buffer): string {
  return createHash("sha256").update(content).digest("hex");
}

function writeMinimalArtifactSqlite(
  sqlitePath: string,
  manifest: {
    artifactKind: string;
    artifactId: string;
    sourceKind: string;
    snapshotId: string;
    gitCommit: string;
  },
): void {
  const db = new Database(sqlitePath);
  try {
    db.exec(`
      CREATE TABLE item_overview_rows (id TEXT);
      CREATE TABLE item_presentation_rows (id TEXT);
      CREATE TABLE item_overview_filters (id TEXT);
      CREATE TABLE item_overview_categories (id TEXT);
      CREATE TABLE artifact_metadata (key TEXT, value TEXT);
    `);
    const insert = db.prepare("INSERT INTO artifact_metadata (key, value) VALUES (?, ?)");
    insert.run("artifactKind", manifest.artifactKind);
    insert.run("artifactId", manifest.artifactId);
    insert.run("sourceKind", manifest.sourceKind);
    insert.run("sourceSnapshotId", manifest.snapshotId);
    insert.run("gitCommit", manifest.gitCommit);
  } finally {
    db.close();
  }
}

function writeEmptyStatReadModelTables(sqlitePath: string): void {
  const db = new Database(sqlitePath);
  try {
    db.exec(`
      CREATE TABLE stat_type_overview_rows (id TEXT);
      CREATE TABLE stat_type_presentation_rows (id TEXT);
    `);
  } finally {
    db.close();
  }
}

function writeEmptyItemCategoryReadModelTables(sqlitePath: string): void {
  const db = new Database(sqlitePath);
  try {
    db.exec(`
      CREATE TABLE item_category_overview_rows (id TEXT);
      CREATE TABLE item_category_presentation_rows (id TEXT);
    `);
  } finally {
    db.close();
  }
}

function writeEmptyItemTagReadModelTables(sqlitePath: string): void {
  const db = new Database(sqlitePath);
  try {
    db.exec(`
      CREATE TABLE item_tag_overview_rows (id TEXT);
      CREATE TABLE item_tag_presentation_rows (id TEXT);
    `);
  } finally {
    db.close();
  }
}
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

describe("site deployment tooling", () => {
  it("production staging rejects fixture artifacts by manifest kind", async () => {
    const root = mkdtempSync(join(tmpdir(), "ardenfall-stage-fixture-"));
    try {
      const artifact = join(root, "artifact");
      const siteDir = join(root, "site");
      mkdirSync(join(artifact, "assets"), { recursive: true });
      writeFileSync(
        join(artifact, "data.sqlite"),
        "not sqlite but hashed for manifest rejection order",
      );
      writeFileSync(
        join(artifact, "artifact-manifest.json"),
        JSON.stringify({
          schemaVersion: 1,
          artifactKind: "fixture",
          artifactId: "synthetic",
          createdAt: "2026-05-15T00:00:00.000Z",
          source: {
            kind: "synthetic-fixture",
            fixtureName: "synthetic",
            snapshotId: "synthetic",
            gameVersion: "fixture",
            buildIdentifier: "synthetic",
            productName: "synthetic-fixture",
            buildProfile: "synthetic",
            extractorVersion: "0.1.0",
            snapshotManifestSha256: "a".repeat(64),
          },
          git: {
            repository: "glockyco/ardenfall-compendium",
            commit: "b".repeat(40),
            branch: "main",
            dirty: false,
          },
          diagnostics: { fatal: 0, diagnostic: 0 },
          basemaps: [],
          counts: {},
          outputs: {
            sqlite: { path: "data.sqlite", bytes: 48, sha256: "c".repeat(64) },
            assets: { path: "assets", count: 0, treeSha256: "d".repeat(64) },
          },
          probes: {
            items: [
              {
                id: "fixture",
                name: "Fixture",
                canonicalSlug: "fixture--aaaaaaaa",
                displayIconHash: null,
              },
            ],
          },
        }),
      );

      const { stageArtifact } = await importModule<StageArtifactModule>(
        "./site/scripts/stage-artifact.ts",
      );

      await expect(
        stageArtifact({ artifactDir: artifact, siteDir, mode: "release" }),
      ).rejects.toThrow(/release staging requires artifactKind release/);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("keeps a staged database out of the public directory", async () => {
    const root = mkdtempSync(join(tmpdir(), "ardenfall-stage-private-database-"));
    try {
      const artifact = join(root, "artifact");
      const siteDir = join(root, "site");
      const target = stagePaths("fixture", siteDir).staticDir;
      const source = {
        kind: "synthetic-fixture",
        fixtureName: "synthetic",
        snapshotId: "synthetic",
        gameVersion: "fixture",
        buildIdentifier: "synthetic",
        productName: "synthetic-fixture",
        buildProfile: "synthetic",
        extractorVersion: "0.1.0",
        snapshotManifestSha256: "a".repeat(64),
      };
      const git = {
        repository: "glockyco/ardenfall-compendium",
        commit: "b".repeat(40),
        branch: "main",
        dirty: false,
      };
      mkdirSync(join(artifact, "assets"), { recursive: true });
      mkdirSync(join(target, "assets"), { recursive: true });
      writeFileSync(join(target, "data.sqlite"), "previous sqlite");
      writeFileSync(join(target, "assets", "stale.webp"), "stale asset");

      const sqlitePath = join(artifact, "data.sqlite");
      writeMinimalArtifactSqlite(sqlitePath, {
        artifactKind: "fixture",
        artifactId: "synthetic",
        sourceKind: source.kind,
        snapshotId: source.snapshotId,
        gitCommit: git.commit,
      });
      writeEmptyStatReadModelTables(sqlitePath);
      writeEmptyItemCategoryReadModelTables(sqlitePath);
      writeEmptyItemTagReadModelTables(sqlitePath);
      const sqliteBytes = readFileSync(sqlitePath);
      writeFileSync(
        join(artifact, "artifact-manifest.json"),
        JSON.stringify({
          schemaVersion: 1,
          artifactKind: "fixture",
          artifactId: "synthetic",
          createdAt: "2026-05-15T00:00:00.000Z",
          source,
          git,
          diagnostics: { fatal: 0, diagnostic: 0 },
          basemaps: [],
          counts: {
            itemOverviewRows: 0,
            itemPresentationRows: 0,
            itemOverviewFilters: 0,
            itemOverviewCategories: 0,
            statTypeOverviewRows: 0,
            statTypePresentationRows: 0,
            itemCategoryOverviewRows: 0,
            itemCategoryPresentationRows: 0,
            itemTagOverviewRows: 0,
            itemTagPresentationRows: 0,
          },
          outputs: {
            sqlite: {
              path: "data.sqlite",
              bytes: sqliteBytes.byteLength,
              sha256: sha256(sqliteBytes),
            },
            assets: { path: "assets", count: 0, treeSha256: sha256("") },
          },
          probes: {
            items: [
              {
                id: "fixture",
                name: "Fixture",
                canonicalSlug: "fixture--aaaaaaaa",
                displayIconHash: null,
              },
            ],
          },
        }),
      );

      const { stageArtifact } = await importModule<StageArtifactModule>(
        "./site/scripts/stage-artifact.ts",
      );

      await expect(
        stageArtifact({ artifactDir: artifact, siteDir, mode: "fixture" }),
      ).resolves.toMatchObject({ manifest: { artifactKind: "fixture" } });
      // The database is a build-time input, so it is staged beside the static root inside the
      // slot rather than inside the served directory, and a copy left there by an earlier layout
      // is removed instead of being served.
      expect(existsSync(join(target, "data.sqlite"))).toBe(false);
      expect(existsSync(join(target, "assets", "stale.webp"))).toBe(false);
      expect(readFileSync(stagePaths("fixture", siteDir).database)).toEqual(sqliteBytes);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("does not stage legacy route output", async () => {
    const root = mkdtempSync(join(tmpdir(), "ardenfall-stage-no-route-output-"));
    try {
      const artifact = join(root, "artifact");
      const siteDir = join(root, "site");
      const target = stagePaths("fixture", siteDir).staticDir;
      const source = {
        kind: "synthetic-fixture",
        fixtureName: "synthetic",
        snapshotId: "synthetic",
        gameVersion: "fixture",
        buildIdentifier: "synthetic",
        productName: "synthetic-fixture",
        buildProfile: "synthetic",
        extractorVersion: "0.1.0",
        snapshotManifestSha256: "a".repeat(64),
      };
      const git = {
        repository: "glockyco/ardenfall-compendium",
        commit: "b".repeat(40),
        branch: "main",
        dirty: false,
      };
      mkdirSync(join(artifact, "assets"), { recursive: true });
      mkdirSync(target, { recursive: true });

      const sqlitePath = join(artifact, "data.sqlite");
      writeMinimalArtifactSqlite(sqlitePath, {
        artifactKind: "fixture",
        artifactId: "synthetic",
        sourceKind: source.kind,
        snapshotId: source.snapshotId,
        gitCommit: git.commit,
      });
      writeEmptyStatReadModelTables(sqlitePath);
      writeEmptyItemCategoryReadModelTables(sqlitePath);
      writeEmptyItemTagReadModelTables(sqlitePath);
      const sqliteBytes = readFileSync(sqlitePath);
      writeFileSync(
        join(artifact, "artifact-manifest.json"),
        JSON.stringify({
          schemaVersion: 1,
          artifactKind: "fixture",
          artifactId: "synthetic",
          createdAt: "2026-05-15T00:00:00.000Z",
          source,
          git,
          diagnostics: { fatal: 0, diagnostic: 0 },
          basemaps: [],
          counts: {
            itemOverviewRows: 0,
            itemPresentationRows: 0,
            itemOverviewFilters: 0,
            itemOverviewCategories: 0,
            statTypeOverviewRows: 0,
            statTypePresentationRows: 0,
            itemCategoryOverviewRows: 0,
            itemCategoryPresentationRows: 0,
            itemTagOverviewRows: 0,
            itemTagPresentationRows: 0,
          },
          outputs: {
            sqlite: {
              path: "data.sqlite",
              bytes: sqliteBytes.byteLength,
              sha256: sha256(sqliteBytes),
            },
            assets: { path: "assets", count: 0, treeSha256: sha256("") },
          },
          probes: {
            items: [
              {
                id: "fixture",
                name: "Fixture",
                canonicalSlug: "fixture--aaaaaaaa",
                displayIconHash: null,
              },
            ],
          },
        }),
      );

      const { stageArtifact } = await importModule<StageArtifactModule>(
        "./site/scripts/stage-artifact.ts",
      );

      await stageArtifact({ artifactDir: artifact, siteDir, mode: "fixture" });

      expect(existsSync(join(target, "_release.json"))).toBe(true);
      expect(existsSync(stagePaths("fixture", siteDir).database)).toBe(true);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("rejects artifacts that omit stat read-model counts", async () => {
    const root = mkdtempSync(join(tmpdir(), "ardenfall-stage-missing-stat-counts-"));
    try {
      const artifact = join(root, "artifact");
      const siteDir = join(root, "site");
      const source = {
        kind: "synthetic-fixture",
        fixtureName: "synthetic",
        snapshotId: "synthetic",
        gameVersion: "fixture",
        buildIdentifier: "synthetic",
        productName: "synthetic-fixture",
        buildProfile: "synthetic",
        extractorVersion: "0.1.0",
        snapshotManifestSha256: "a".repeat(64),
      };
      const git = {
        repository: "glockyco/ardenfall-compendium",
        commit: "b".repeat(40),
        branch: "main",
        dirty: false,
      };
      mkdirSync(join(artifact, "assets"), { recursive: true });

      const sqlitePath = join(artifact, "data.sqlite");
      writeMinimalArtifactSqlite(sqlitePath, {
        artifactKind: "fixture",
        artifactId: "synthetic",
        sourceKind: source.kind,
        snapshotId: source.snapshotId,
        gitCommit: git.commit,
      });
      const db = new Database(sqlitePath);
      try {
        db.exec(`
          CREATE TABLE stat_type_overview_rows (id TEXT);
          CREATE TABLE stat_type_presentation_rows (id TEXT);
        `);
      } finally {
        db.close();
      }
      const sqliteBytes = readFileSync(sqlitePath);
      writeFileSync(
        join(artifact, "artifact-manifest.json"),
        JSON.stringify({
          schemaVersion: 1,
          artifactKind: "fixture",
          artifactId: "synthetic",
          createdAt: "2026-05-15T00:00:00.000Z",
          source,
          git,
          diagnostics: { fatal: 0, diagnostic: 0 },
          basemaps: [],
          counts: {
            itemOverviewRows: 0,
            itemPresentationRows: 0,
            itemOverviewFilters: 0,
            itemOverviewCategories: 0,
          },
          outputs: {
            sqlite: {
              path: "data.sqlite",
              bytes: sqliteBytes.byteLength,
              sha256: sha256(sqliteBytes),
            },
            assets: { path: "assets", count: 0, treeSha256: sha256("") },
          },
          probes: {
            items: [
              {
                id: "fixture",
                name: "Fixture",
                canonicalSlug: "fixture--aaaaaaaa",
                displayIconHash: null,
              },
            ],
          },
        }),
      );

      const { stageArtifact } = await importModule<StageArtifactModule>(
        "./site/scripts/stage-artifact.ts",
      );

      await expect(
        stageArtifact({ artifactDir: artifact, siteDir, mode: "fixture" }),
      ).rejects.toThrow(/missing required count statTypeOverviewRows/);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("rejects artifacts that omit stat read-model tables", async () => {
    const root = mkdtempSync(join(tmpdir(), "ardenfall-stage-missing-stat-tables-"));
    try {
      const artifact = join(root, "artifact");
      const siteDir = join(root, "site");
      const source = {
        kind: "synthetic-fixture",
        fixtureName: "synthetic",
        snapshotId: "synthetic",
        gameVersion: "fixture",
        buildIdentifier: "synthetic",
        productName: "synthetic-fixture",
        buildProfile: "synthetic",
        extractorVersion: "0.1.0",
        snapshotManifestSha256: "a".repeat(64),
      };
      const git = {
        repository: "glockyco/ardenfall-compendium",
        commit: "b".repeat(40),
        branch: "main",
        dirty: false,
      };
      mkdirSync(join(artifact, "assets"), { recursive: true });

      const sqlitePath = join(artifact, "data.sqlite");
      writeMinimalArtifactSqlite(sqlitePath, {
        artifactKind: "fixture",
        artifactId: "synthetic",
        sourceKind: source.kind,
        snapshotId: source.snapshotId,
        gitCommit: git.commit,
      });
      const sqliteBytes = readFileSync(sqlitePath);
      writeFileSync(
        join(artifact, "artifact-manifest.json"),
        JSON.stringify({
          schemaVersion: 1,
          artifactKind: "fixture",
          artifactId: "synthetic",
          createdAt: "2026-05-15T00:00:00.000Z",
          source,
          git,
          diagnostics: { fatal: 0, diagnostic: 0 },
          basemaps: [],
          counts: {
            itemOverviewRows: 0,
            itemPresentationRows: 0,
            itemOverviewFilters: 0,
            itemOverviewCategories: 0,
            statTypeOverviewRows: 0,
            statTypePresentationRows: 0,
          },
          outputs: {
            sqlite: {
              path: "data.sqlite",
              bytes: sqliteBytes.byteLength,
              sha256: sha256(sqliteBytes),
            },
            assets: { path: "assets", count: 0, treeSha256: sha256("") },
          },
          probes: {
            items: [
              {
                id: "fixture",
                name: "Fixture",
                canonicalSlug: "fixture--aaaaaaaa",
                displayIconHash: null,
              },
            ],
          },
        }),
      );

      const { stageArtifact } = await importModule<StageArtifactModule>(
        "./site/scripts/stage-artifact.ts",
      );

      await expect(
        stageArtifact({ artifactDir: artifact, siteDir, mode: "fixture" }),
      ).rejects.toThrow(/missing sqlite table stat_type_overview_rows/);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("validates stat read-model counts while staging artifacts", async () => {
    const root = mkdtempSync(join(tmpdir(), "ardenfall-stage-stat-counts-"));
    try {
      const artifact = join(root, "artifact");
      const siteDir = join(root, "site");
      const source = {
        kind: "synthetic-fixture",
        fixtureName: "synthetic",
        snapshotId: "synthetic",
        gameVersion: "fixture",
        buildIdentifier: "synthetic",
        productName: "synthetic-fixture",
        buildProfile: "synthetic",
        extractorVersion: "0.1.0",
        snapshotManifestSha256: "a".repeat(64),
      };
      const git = {
        repository: "glockyco/ardenfall-compendium",
        commit: "b".repeat(40),
        branch: "main",
        dirty: false,
      };
      mkdirSync(join(artifact, "assets"), { recursive: true });

      const sqlitePath = join(artifact, "data.sqlite");
      writeMinimalArtifactSqlite(sqlitePath, {
        artifactKind: "fixture",
        artifactId: "synthetic",
        sourceKind: source.kind,
        snapshotId: source.snapshotId,
        gitCommit: git.commit,
      });
      const db = new Database(sqlitePath);
      try {
        db.exec(`
          CREATE TABLE stat_type_overview_rows (id TEXT);
          INSERT INTO stat_type_overview_rows VALUES ('stat-strength');
          CREATE TABLE stat_type_presentation_rows (id TEXT);
          INSERT INTO stat_type_presentation_rows VALUES ('stat-strength');
        `);
      } finally {
        db.close();
      }
      const sqliteBytes = readFileSync(sqlitePath);
      writeFileSync(
        join(artifact, "artifact-manifest.json"),
        JSON.stringify({
          schemaVersion: 1,
          artifactKind: "fixture",
          artifactId: "synthetic",
          createdAt: "2026-05-15T00:00:00.000Z",
          source,
          git,
          diagnostics: { fatal: 0, diagnostic: 0 },
          basemaps: [],
          counts: {
            itemOverviewRows: 0,
            itemPresentationRows: 0,
            itemOverviewFilters: 0,
            itemOverviewCategories: 0,
            statTypeOverviewRows: 2,
            statTypePresentationRows: 1,
          },
          outputs: {
            sqlite: {
              path: "data.sqlite",
              bytes: sqliteBytes.byteLength,
              sha256: sha256(sqliteBytes),
            },
            assets: { path: "assets", count: 0, treeSha256: sha256("") },
          },
          probes: {
            items: [
              {
                id: "fixture",
                name: "Fixture",
                canonicalSlug: "fixture--aaaaaaaa",
                displayIconHash: null,
              },
            ],
          },
        }),
      );

      const { stageArtifact } = await importModule<StageArtifactModule>(
        "./site/scripts/stage-artifact.ts",
      );

      await expect(
        stageArtifact({ artifactDir: artifact, siteDir, mode: "fixture" }),
      ).rejects.toThrow(/statTypeOverviewRows mismatch/);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});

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
