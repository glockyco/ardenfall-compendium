# Repo Agent Orientation

## Where to look first

- Use OpenSpec for behavior changes (`skill://openspec`). Accepted contracts live in `openspec/specs/` and active changes in `openspec/changes/`.
- Find probes retained with delivered changes in `openspec/changes/archive/` and artifact measurements in the emitted manifest.

## Subsystem entry points

- [Mod](mod/AGENTS.md): BepInEx walker, DTOs and snapshot writer.
- [Pipeline](pipeline/AGENTS.md): descriptor loader, stage orchestrator, canonicaliser and site metadata.
- [Site](site/AGENTS.md): SvelteKit pages, store accessors, design tokens and deck.gl map.

## Toolchain

`flake.nix` pins every tool this repository needs: Bun, Node, the .NET SDK, `ilspycmd` and `sqlite3`. Enter the shell with `nix develop`, or let direnv enter it from `.envrc`. Every command below assumes that shell.

Node is separate from Bun on purpose. `vite build` spawns Node, so SvelteKit prerendering uses the `better-sqlite3` branch of `site/src/lib/server/db.ts` instead of the `bun:sqlite` one.

The dev shell and `.github/workflows/ci.yml` pin their versions independently. Keep both sides compatible when either moves. CI selects an exact SDK release to avoid the channel installer's unstable download redirect, and Renovate maintains that pin.

Git hooks run their tools through `nix develop`, so a commit works from a GUI client or an agent shell that has no toolchain on PATH. Never put machine-specific paths in `lefthook.yml`.

## Commands

Install workspace dependencies with `bun install --frozen-lockfile`. The [root](package.json) and [site](site/package.json) package scripts define the check commands. See [CI](.github/workflows/ci.yml) for which checks run and in what order. Run checks and local fixture builds without asking.

- Use the synthetic fixture for local pipeline and site checks. Build the fixture artifact and site before running tests or smokes that read built pages. A fixture build does not verify live extraction or published routes.
- For mod changes, run `dotnet test mod-tests/ArdenfallCompendium.Tests.csproj --nologo -v q` locally. CI cannot redistribute the game assemblies needed to build the mod.
- If the shell exports `CI=true` and the checkout holds local outputs under `snapshots` or `site/.stage`, use `CI=false bun run check:fixtures` rather than deleting the outputs.
- Keep TypeScript on version 6. `svelte-check` peers `^5 || ^6`, and `typescript-eslint` peers `<6.1.0`.
- Commit through `skill://commit-policy`.

## Live data and game logic

- Base claims about game behavior on the running game or a recording of the same build.
- Use `skill://live-extraction` for the live workflow. Ask before installing BepInEx, deploying the extraction mod, or running a probe that can change game or save state. Installation and mod deployment write into the game installation. Ordinary local builds and fixture checks do not touch it.
- Only main-game `Ardenfall` artifacts may be published. The controller asserts the Unity product name
  before it exports, a snapshot records the identity of the game that answered, and a release refuses
  a snapshot that cannot prove it came from the main game. Demo and unknown products fail before
  extraction and cannot reach the site.

## Verifying live data and published routes

- For a change to live data or published routes, run `bun run hotrepl:export` against the current main-game build. To compare two exports in one session, use `bun run hotrepl:export -- --no-quit` so the first export leaves the game running.
- Follow [Build and publish a release](README.md#build-and-publish-a-release) to build from the current snapshot and [the site guide](site/AGENTS.md#deployment) to preview the staged release without deploying. Staging requires a release artifact from a clean source tree. Fixture builds use a separate slot.
- Open the result in a browser. Fixture HTML does not exercise hydration or real data shapes. Add a synthetic fixture when live data exposes a missing shape.

## Non-negotiable invariants

- The descriptor's `site.route` decides whether an entity gets a public page. Start page work in the descriptor, not in a route file.
- The descriptor filesystem under `entities/<id>/entity.json` is the entity registry for discovery. Do not maintain manual indexes, enums, or unions of descriptor ids.
- Synthetic fixtures must preserve awkward live-data shapes, including nameless rows and absent references.
- The site reads pipeline-emitted SQLite metadata only. It does not parse descriptors directly.
- See the [pipeline guide](pipeline/AGENTS.md) for generated presentation and link contracts and the [site guide](site/AGENTS.md) for their rendering rules.

## Environment variables and `bun run`

`bun run <script>` does not auto-load `.env` files into the script body (oven-sh/bun#23962). Bun loads `.env` for its own runtime, such as `process.env` in `bun -e ...` or `bun file.ts`. A package script runs in a child environment that does not receive those values.

Route every package script that depends on `.env` through `scripts/with-env.sh`. The wrapper sources the repo-root `.env`, when present, and then runs the command. New environment-dependent scripts must use this wrapper.

Pattern:

```json
"my:task": "scripts/with-env.sh bash -c ': \"${REQUIRED:?set REQUIRED}\"; ...'"
```

CI and contributors that export variables directly, or use direnv, are unaffected. The wrapper is a no-op when `.env` is absent.
