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
const gitignore = readFileSync(".gitignore", "utf8");
const lefthook = readFileSync("lefthook.yml", "utf8");
const ciWorkflow = readFileSync(".github/workflows/ci.yml", "utf8");
const packageJson = JSON.parse(readFileSync("package.json", "utf8")) as {
  scripts: Record<string, string>;
};
const prettierIgnore = readFileSync(".prettierignore", "utf8");
const agents = readFileSync("AGENTS.md", "utf8");
const guidanceFiles = [
  "AGENTS.md",
  "mod/AGENTS.md",
  "pipeline/AGENTS.md",
  "site/AGENTS.md",
  ".omp/RULES.md",
] as const;

const sitePackageJson = JSON.parse(readFileSync("site/package.json", "utf8")) as {
  scripts: Record<string, string>;
  dependencies?: Record<string, string>;
};
const siteLayout = readFileSync("site/src/routes/+layout.ts", "utf8");
const siteViteConfig = readFileSync("site/vite.config.ts", "utf8");
const siteWranglerConfig = readFileSync("site/wrangler.toml", "utf8");
const sitePrerenderSmoke = readFileSync("site/scripts/smoke-prerender-output.ts", "utf8");
const siteAppCss = readFileSync("site/src/app.css", "utf8");
const siteEntityTable = readFileSync("site/src/lib/components/EntityTable.svelte", "utf8");
const siteReadModels = readFileSync("site/src/lib/server/read-models.ts", "utf8");
const siteServerDb = readFileSync("site/src/lib/server/db.ts", "utf8");
const siteItemReadModels = readFileSync("site/src/lib/server/entities/item.ts", "utf8");

function sha256(content: string | Buffer): string {
  return createHash("sha256").update(content).digest("hex");
}

function skillDirectoryNames(root: string): Set<string> {
  const names = new Set<string>();
  if (!existsSync(root)) return names;

  const visit = (directory: string): void => {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      names.add(entry.name);
      visit(join(directory, entry.name));
    }
  };

  visit(root);
  return names;
}

function normaliseRequirementSentence(sentence: string): string {
  return sentence
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function requirementSentences(source: string): string[] {
  return source
    .split(/(?<=[.!?])\s+|\n+/)
    .map((sentence) => sentence.replace(/^\s*[-*#]+\s*/, "").trim())
    .filter(
      (sentence) => sentence.length > 0 && !sentence.startsWith("`") && !sentence.startsWith("#"),
    );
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

describe("format tooling", () => {
  it("formats mjs files in the pre-commit prettier hook", () => {
    expect(lefthook).toContain("mjs");
  });

  it("ignores generated mod test build output", () => {
    expect(prettierIgnore).toContain("mod-tests/bin/");
    expect(prettierIgnore).toContain("mod-tests/obj/");
  });

  it("pins a Renovate-managed CI SDK instead of using an aka.ms channel lookup", () => {
    expect(ciWorkflow).toMatch(/dotnet-version: "\d+\.\d+\.\d+"/);
    const renovate = JSON.parse(readFileSync("renovate.json", "utf8")) as {
      customManagers: { datasourceTemplate: string; depNameTemplate: string }[];
    };
    expect(renovate.customManagers).toContainEqual(
      expect.objectContaining({
        datasourceTemplate: "dotnet-version",
        depNameTemplate: "dotnet-sdk",
      }),
    );
  });
});

describe("ci site build tooling", () => {
  it("builds fixture artifacts where the site fixture build expects them", () => {
    expect(ciWorkflow).toContain("bun run artifact:fixture synthetic fixtures/synthetic/snapshot");
    expect(ciWorkflow).not.toContain(
      "bun run pipeline:run fixtures/synthetic/snapshot pipeline/dist",
    );
    expect(ciWorkflow).not.toContain(
      "bun run pipeline:run fixtures/synthetic/snapshot site/static",
    );
    expect(ciWorkflow).toContain("bun test tooling.test.ts artifact-staging.test.ts");
    expect(ciWorkflow).toContain("site: ${{ steps.filter.outputs.site }}");
    expect(ciWorkflow).toContain("- 'site/**'");
    expect(ciWorkflow).toContain("- 'tooling.test.ts'");
    expect(ciWorkflow).toContain("needs.changes.outputs.site == 'true'");
    expect(ciWorkflow).toContain("needs.changes.outputs.fixtures == 'true'");
  });

  it("separates fixture artifact builds from release artifact builds", () => {
    expect(packageJson.scripts["artifact:fixture"]).toBe(
      "bun run pipeline/src/cli.ts build-fixture",
    );
    expect(packageJson.scripts["artifact:release"]).toBe(
      "bun run pipeline/src/cli.ts build-release",
    );
    expect(ciWorkflow).toContain("bun run artifact:fixture synthetic fixtures/synthetic/snapshot");
    expect(ciWorkflow).not.toContain("fixtures/synthetic/snapshot pipeline/dist");
  });

  it("enforces generated validator freshness after codegen", () => {
    expect(packageJson.scripts["check:validators"]).toBe(
      "bun run codegen:validators && git diff --exit-code -- pipeline/dist/validate-*.mjs pipeline/dist/validate-*.d.mts",
    );
    expect(ciWorkflow).toContain("bun run check:validators");
  });
});

describe("snapshot provenance", () => {
  it("requires snapshot manifests to declare source provenance", () => {
    const schema = JSON.parse(readFileSync("schemas/manifest.schema.json", "utf8")) as {
      required: string[];
      properties: Record<string, unknown>;
    };
    const fixtureManifest = JSON.parse(
      readFileSync("fixtures/synthetic/snapshot/manifest.json", "utf8"),
    ) as { source?: { kind?: string; fixtureName?: string } };

    expect(schema.required).toContain("source");
    expect(schema.properties.source).toBeDefined();
    expect(fixtureManifest.source).toEqual({
      kind: "synthetic-fixture",
      fixtureName: "synthetic",
    });
  });

  it("defines the artifact manifest schema used by release staging", () => {
    expect(existsSync("schemas/artifact-manifest.schema.json")).toBe(true);
    const schema = JSON.parse(readFileSync("schemas/artifact-manifest.schema.json", "utf8")) as {
      required: string[];
      properties: Record<string, unknown>;
    };
    expect(schema.required).toEqual([
      "schemaVersion",
      "artifactKind",
      "artifactId",
      "createdAt",
      "source",
      "git",
      "diagnostics",
      "counts",
      "basemaps",
      "outputs",
      "probes",
    ]);
  });
});

describe("site deployment tooling", () => {
  it("deploys by staging an explicit artifact before build", () => {
    expect(sitePackageJson.scripts["stage:artifact"]).toBe("bun run scripts/stage-artifact.ts");
    expect(sitePackageJson.scripts["build:prepared"]).toBe("vite build && bun run build:pagefind");
    expect(sitePackageJson.scripts["build:fixture"]).toBe(
      "SITE_STAGE=fixture bun run stage:artifact ../pipeline/artifacts/fixtures/synthetic --mode fixture && SITE_STAGE=fixture bun run build:prepared",
    );
    // The default build verb must not stage fixture data, because wrangler uploads
    // whatever sits in the build directory.
    expect(sitePackageJson.scripts.build).toBe("bun run build:prepared");
    expect(sitePackageJson.scripts["deploy:production"]).toBe(
      "bun run scripts/deploy-production.ts",
    );
    expect(existsSync("site/scripts/stage-artifact.ts")).toBe(true);
    // Every deployable build runs through build:prepared, so the search index cannot
    // go missing while pages still ship.
    expect(sitePackageJson.scripts["build:pagefind"]).toBe("bun run scripts/build-pagefind.ts");
    expect(sitePackageJson.scripts["smoke:pagefind"]).toBe("bun run scripts/smoke-pagefind.ts");
    expect(existsSync("site/scripts/build-pagefind.ts")).toBe(true);
    expect(existsSync("site/scripts/smoke-pagefind.ts")).toBe(true);
    expect(sitePrerenderSmoke).toContain("WHERE o.icon_hash IS NOT NULL");
  });

  it("stages site builds from explicit artifact directories", () => {
    expect(sitePackageJson.scripts["stage:artifact"]).toBe("bun run scripts/stage-artifact.ts");
    expect(sitePackageJson.scripts["build:prepared"]).toBe("vite build && bun run build:pagefind");
    expect(sitePackageJson.scripts["build:fixture"]).toBe(
      "SITE_STAGE=fixture bun run stage:artifact ../pipeline/artifacts/fixtures/synthetic --mode fixture && SITE_STAGE=fixture bun run build:prepared",
    );
    // The default build verb must not stage fixture data, because wrangler uploads
    // whatever sits in the build directory.
    expect(sitePackageJson.scripts.build).toBe("bun run build:prepared");
    expect(sitePackageJson.scripts["deploy:production"]).toBe(
      "bun run scripts/deploy-production.ts",
    );
  });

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

  it("requires small-entity read-model counts while staging artifacts", () => {
    const stage = readFileSync("site/scripts/stage-artifact.ts", "utf8");

    expect(stage).toContain('"itemCategoryOverviewRows"');
    expect(stage).toContain('"item_category_overview_rows"');
    expect(stage).toContain('"itemCategoryPresentationRows"');
    expect(stage).toContain('"item_category_presentation_rows"');
    expect(stage).toContain('"itemTagOverviewRows"');
    expect(stage).toContain('"item_tag_overview_rows"');
    expect(stage).toContain('"itemTagPresentationRows"');
    expect(stage).toContain('"item_tag_presentation_rows"');
  });
});

describe("site prerender architecture", () => {
  it("defaults routes to static prerendered SSR without client hydration", () => {
    expect(siteLayout).toContain("export const ssr = true");
    expect(siteLayout).toContain("export const prerender = true");
    expect(siteLayout).toContain("export const csr = false");
    expect(siteLayout).not.toContain("ssr = false");
    expect(siteLayout).not.toContain("prerender = false");
  });

  it("deploys files only, with no Worker in front of them", () => {
    // A Worker used to sit here and could only fail, because its bundle pulled in the server
    // modules that read the build database. It answered 500 for any address that matched no file.
    expect(siteViteConfig).toContain("@sveltejs/adapter-static");
    expect(siteWranglerConfig).toContain('directory = ".stage/release/output"');
    expect(siteWranglerConfig).not.toMatch(/^main\s*=/m);
    expect(siteWranglerConfig).not.toMatch(/^run_worker_first\s*=/m);
  });

  it("serves its own 404 page when an address matches no file", () => {
    expect(siteWranglerConfig).toContain('not_found_handling = "404-page"');
    expect(existsSync("site/src/routes/404/+page.svelte")).toBe(true);
  });

  it("has a prerender smoke script wired into the site package", () => {
    expect(sitePackageJson.scripts["smoke:prerender"]).toBe(
      "bun run scripts/smoke-prerender-output.ts",
    );
  });

  it("defines popover color tokens for opaque overlay surfaces", () => {
    expect(siteAppCss).toContain("--color-popover: var(--popover)");
    expect(siteAppCss).toContain("--color-popover-foreground: var(--popover-foreground)");
    expect(siteAppCss).toContain("--popover:");
    expect(siteAppCss).toContain("--popover-foreground:");
  });

  it("documents release artifact provenance as the deploy contract", () => {
    const readme = readFileSync("README.md", "utf8");
    // The agent-facing home for this rule is `.omp/RULES.md`, which the harness reattaches
    // near the current turn. `AGENTS.md` is opening context that compaction can drop, so a
    // rule this expensive to violate belongs on the sticky surface instead.
    const rules = readFileSync(".omp/RULES.md", "utf8");

    for (const text of [rules, readme]) {
      expect(text).toContain("artifact-manifest.json");
      expect(text).toContain("site/static");
      expect(text).toContain("staging cache");
    }

    expect(readme).toContain("bun run artifact:fixture synthetic fixtures/synthetic/snapshot");
    expect(readme).toContain("bun run artifact:release snapshots/snapshots/<snapshot-id>");
    expect(readme).toContain(
      "bun run --cwd site deploy:production ../pipeline/artifacts/releases/<game-version>-<build-identifier>",
    );
  });

  // A policy check, deliberately asserted on the script's source: whether a probe
  // is chosen by name or by state is a fact about how the smoke is written, and it
  // cannot be observed from the smoke's output. Assertions about what a page shows
  // belong in the smoke itself, against built HTML.
  it("keeps smokes independent of synthetic fixture names", () => {
    const prerender = readFileSync("site/scripts/smoke-prerender-output.ts", "utf8");
    expect(prerender).not.toContain("fixture-iron-sword");
    expect(prerender).not.toContain("Iron Sword");
    expect(prerender).toContain("manifest.probes.items");
    // Quest probes select by the state under test, because a live export shares the
    // states with the fixture but none of its ids.
    expect(prerender).not.toContain("quest_disabled-test");
    expect(prerender).not.toContain("quest_supply-run");
    const map = readFileSync("site/scripts/smoke-map-route.ts", "utf8");
    expect(map).not.toContain("Harbor Town");
    expect(map).toContain("FROM map_points");
  });

  it("keeps the gate list aligned with package scripts", () => {
    const entries = [
      ...agents.matchAll(/Run `bun run(?: --cwd site)? ((?:check|smoke):[^`\s]+)`/g),
    ].map((match) => {
      const name = match[1];
      if (!name) throw new Error(`AGENTS.md contains an invalid gate entry: ${match[0]}`);
      return {
        name,
        text: match[0],
        scripts: name.startsWith("smoke:") ? sitePackageJson.scripts : packageJson.scripts,
        packageFile: name.startsWith("smoke:") ? "site/package.json" : "package.json",
      };
    });

    const expected = [
      ...Object.keys(packageJson.scripts)
        .filter((name) => name.startsWith("check:"))
        .map((name) => ({ name, packageFile: "package.json" })),
      ...Object.keys(sitePackageJson.scripts)
        .filter((name) => name.startsWith("smoke:"))
        .map((name) => ({ name, packageFile: "site/package.json" })),
    ];

    for (const { name, packageFile } of expected) {
      if (!entries.some((entry) => entry.name === name && entry.packageFile === packageFile)) {
        throw new Error(`AGENTS.md has no gate entry for ${name} from ${packageFile}`);
      }
    }
    for (const entry of entries) {
      if (!entry.scripts[entry.name]) {
        throw new Error(
          `AGENTS.md names removed gate entry ${entry.name} in ${entry.text}, but ${entry.packageFile} has no such script`,
        );
      }
    }
  });

  it("resolves every skill named by guidance", () => {
    const localSkills = skillDirectoryNames(".omp/skills");
    // These personal skills are supplied by the harness and intentionally stay outside this
    // repository.
    const externallyProvidedSkills: Record<string, true> = {
      "commit-policy": true,
      openspec: true,
    };

    for (const file of guidanceFiles) {
      const source = readFileSync(file, "utf8");
      for (const reference of source.match(/skill:\/\/[A-Za-z0-9_-]+/g) ?? []) {
        const name = reference.slice("skill://".length);
        if (localSkills.has(name) || externallyProvidedSkills[name]) continue;
        throw new Error(`Unresolved ${reference} in ${file}`);
      }
    }
  });

  it("keeps subsystem decision pairs complete and their repository paths resolvable", () => {
    const expectedPairs = {
      "pipeline/AGENTS.md": ["Read-model cutover pair", "Relationship-link pair"],
      "site/AGENTS.md": [
        "Rich-text pair",
        "Relationship-link pair",
        "Shared-component intake pair",
      ],
    } as const;

    // A cited build output such as `site/.stage` exists only after a build. Git ignores build
    // outputs, so an ignored path is a generated location, not a stale reference. The path is
    // missing, so ask git about it both as a file and as a directory.
    const isIgnoredByGit = (path: string) =>
      [path, `${path}/`].some(
        (candidate) => Bun.spawnSync(["git", "check-ignore", "--quiet", candidate]).exitCode === 0,
      );

    const validate = (file: string, source: string) => {
      for (const pair of expectedPairs[file as keyof typeof expectedPairs] ?? []) {
        expect(source).toContain(`### ${pair}`);
      }
      for (const path of source.matchAll(/`((?:pipeline|site)\/[^`]+)`/g)) {
        const citedPath = path[1];
        if (citedPath && !existsSync(citedPath) && !isIgnoredByGit(citedPath)) {
          throw new Error(`${file} cites missing repository path: ${citedPath}`);
        }
      }
    };

    for (const file of Object.keys(expectedPairs)) validate(file, readFileSync(file, "utf8"));
    // A guide without decision pairs isolates the path rule in these self-checks.
    expect(() => validate("guide.md", "`site/src/lib/components/missing/Nope.svelte`")).toThrow(
      "guide.md cites missing repository path: site/src/lib/components/missing/Nope.svelte",
    );
    expect(() => validate("guide.md", "`site/.stage/unbuilt`")).not.toThrow();
  });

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
      "defaulted-sql-column": {
        pattern: "CREATE TABLE items (name TEXT NOT NULL DEFAULT 'null');",
        clean: "CREATE TABLE items (name TEXT NOT NULL);",
      },
      "retired-route-contract": {
        pattern: 'export const previousRoutes = ["/placed-characters/[slug]"];',
        clean: "export const load = async () => ({});",
      },
      "fixture-selected-probe": {
        pattern: 'const probe = rows.find((row) => row.name === "Iron Sword");',
        clean: "const probe = rows.find((row) => row.icon_hash !== null);",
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

  it("rejects copied requirement sentences across instruction homes", () => {
    const homes = ["AGENTS.md", ".omp/RULES.md", "openspec/config.yaml"] as const;
    const occurrences = new Map<string, Array<{ file: string; text: string }>>();

    for (const file of homes) {
      for (const text of requirementSentences(readFileSync(file, "utf8"))) {
        const normalized = normaliseRequirementSentence(text);
        if (normalized.split(" ").length < 8) continue;
        const entries = occurrences.get(normalized) ?? [];
        if (!entries.some((entry) => entry.file === file)) entries.push({ file, text });
        occurrences.set(normalized, entries);
      }
    }

    for (const entries of occurrences.values()) {
      if (entries.length < 2) continue;
      throw new Error(
        `Requirement copies found, not paraphrases: ${entries.map((entry) => `${entry.file}: ${entry.text}`).join(" | ")}`,
      );
    }
  });

  it("requires an icon-bearing stat prerender smoke probe", () => {
    const smoke = readFileSync("site/scripts/smoke-prerender-output.ts", "utf8");

    expect(smoke).toContain("WHERE o.icon_hash IS NOT NULL");
    expect(smoke).toContain(
      'throw new Error("staged artifact contains no icon-bearing stat-type probe")',
    );
    expect(smoke).not.toContain("if (statProbe.icon_hash &&");
    expect(smoke).toContain("missing stat probe asset");
    expect(smoke).not.toContain("melee-damage");
  });

  it("requires small-entity prerender smoke probes", () => {
    const smoke = readFileSync("site/scripts/smoke-prerender-output.ts", "utf8");

    expect(smoke).toContain("readItemCategoryProbe()");
    expect(smoke).toContain("item_category_overview_rows");
    expect(smoke).toContain("missing category probe asset");
    expect(smoke).toContain("category detail HTML missing item");
    expect(smoke).toContain("readItemTagProbe()");
    expect(smoke).toContain("item_tag_overview_rows");
    expect(smoke).toContain("tag detail HTML missing item");
    expect(smoke).not.toContain("fixture-weapons");
    expect(smoke).not.toContain("fixture-tag-valuable-remedy");
    expect(smoke).not.toContain("Iron Sword");
  });

  it("catalogs small-entity page components", () => {
    const catalog = JSON.parse(readFileSync("site/src/lib/components/COMPONENTS.json", "utf8")) as {
      components: Array<{ id: string; path: string; layer: string }>;
    };

    expect(catalog.components).toContainEqual({
      id: "categories.ItemCategoryOverview",
      path: "categories/ItemCategoryOverview.svelte",
      layer: "categories",
    });
    expect(catalog.components).toContainEqual({
      id: "categories.ItemCategoryDetail",
      path: "categories/ItemCategoryDetail.svelte",
      layer: "categories",
    });
    expect(catalog.components).toContainEqual({
      id: "tags.ItemTagOverview",
      path: "tags/ItemTagOverview.svelte",
      layer: "tags",
    });
    expect(catalog.components).toContainEqual({
      id: "tags.ItemTagDetail",
      path: "tags/ItemTagDetail.svelte",
      layer: "tags",
    });
  });

  it("uses release metadata for local and production smokes", () => {
    const localSmoke = readFileSync("site/scripts/smoke-prerender-output.ts", "utf8");
    expect(localSmoke).toContain("_release.json");
    expect(localSmoke).toContain("manifest.probes.items");

    expect(existsSync("site/scripts/smoke-production-release.ts")).toBe(true);
    const remoteSmoke = readFileSync("site/scripts/smoke-production-release.ts", "utf8");
    expect(remoteSmoke).toContain("/_release.json");
    expect(remoteSmoke).toContain("source.snapshotManifestSha256");

    const deploy = readFileSync("site/scripts/deploy-production.ts", "utf8");
    expect(deploy).toContain("stageArtifact");
    expect(deploy).toContain("wrangler deploy");
    expect(deploy).toContain("smoke-production-release.ts");
  });

  it("does not bulk-attach full item presentation rows to the item overview payload", () => {
    expect(siteReadModels).not.toContain("attachItemTooltips");
    expect(siteItemReadModels).not.toContain("attachItemTooltips");
    expect(siteReadModels).not.toContain("SELECT * FROM item_presentation_rows WHERE id IN");
    expect(siteItemReadModels).not.toContain("SELECT * FROM item_presentation_rows WHERE id IN");
    expect(siteEntityTable).not.toContain("ItemTooltipCard");
    expect(siteEntityTable).not.toContain("ItemPresentationRow");
  });
  it("keeps generated SQLite reads server-only", () => {
    expect(existsSync("site/src/lib/server/read-models.ts")).toBe(true);
    expect(existsSync("site/src/lib/server/db.ts")).toBe(true);
    expect(siteServerDb).toContain("better-sqlite3");
    // The build database lives in the staging slot, which is outside the served static root.
    expect(siteServerDb).toContain("currentStagePaths(process.cwd()).database");
    expect(siteReadModels).not.toContain("$app/environment");
    expect(siteServerDb).not.toContain("$app/environment");
    expect(siteReadModels).not.toContain("@sqlite.org/sqlite-wasm");
    expect(siteServerDb).not.toContain("@sqlite.org/sqlite-wasm");
  });

  it("does not depend on browser SQLite for static pages", () => {
    expect(sitePackageJson.dependencies?.["@sqlite.org/sqlite-wasm"]).toBeUndefined();
    const overviewRoute = existsSync("site/src/routes/items/+page.ts")
      ? readFileSync("site/src/routes/items/+page.ts", "utf8")
      : "";
    const detailRoute = existsSync("site/src/routes/items/[id]/+page.ts")
      ? readFileSync("site/src/routes/items/[id]/+page.ts", "utf8")
      : "";
    expect(overviewRoute).not.toContain("#lib/store");
    expect(detailRoute).not.toContain("#lib/store");
  });
});

describe("decompilation tooling", () => {
  it("keeps the local decompiled source cache out of git", () => {
    expect(gitignore).toContain(".decompiled/");
  });

  it("exposes a root decompile script", () => {
    expect(packageJson.scripts["decompile:game"]).toBe("bun run scripts/decompile-ardenfall.ts");
    expect(existsSync("scripts/decompile-ardenfall.ts")).toBe(true);
  });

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
