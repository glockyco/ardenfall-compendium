# Agent instructions

This repository builds a map and reference for players of Ardenfall. [`ROADMAP.md`](ROADMAP.md) sets the order of the work and decides [what gets a page](ROADMAP.md#what-gets-a-page). [`contract/`](contract/) describes the data that the mod exports and the pipeline reads. Read the guide of the part you change: [mod](mod/AGENTS.md), [pipeline](pipeline/AGENTS.md) or [site](site/AGENTS.md).

## Toolchain and commands

- Run commands inside `nix develop`, or let direnv enter it. `flake.nix` and `.github/workflows/ci.yml` pin tool versions separately, so check both when one moves.
- Install with `bun install --frozen-lockfile`. [`package.json`](package.json) and [`site/package.json`](site/package.json) define the scripts, and [CI](.github/workflows/ci.yml) shows which ones have to pass.
- `bun run test` tests the pipeline and the controller. The tests of the site read two finished builds, so run `bun run --cwd site build` and `build:test` before them, or they test an old one. `test:built` checks the files in seconds, `visit` opens every page, and `test` uses the pages in Chromium.
- The hook before a push runs everything but `test`. GitHub runs that too, and `deploy` runs the ones for Firefox and WebKit.
- After a change in `contract/src`, run `dotnet run --project contract/generate -- contract/generated` and commit the result. CI fails when the generated files differ.
- Test both mods with [`scripts/test-mod.sh`](scripts/test-mod.sh). The hook before a push does it when a C# file has changed. CI can't, because the mods compile against the files of the games.
- Keep TypeScript below 6.1, because `typescript-eslint` doesn't support later versions.
- Run a package script that needs `.env` through `scripts/with-env.sh`. `bun run` doesn't pass `.env` to the commands in a script.
- End a process only with [`scripts/end-process.sh`](scripts/end-process.sh) and its number, after you have read what it is. The script refuses processes that aren't of this project, and a rule stops commands that end others by a name or a computed list.

## Branches

- `main` holds the full game. It takes the Demo's place at ardenfall.compendiums.org with the release.
- `demo` holds the Demo's site that is live until then, first released as the tag `demo-release-2026-12-29`. It takes only corrections: a wrong fact, something broken, or new documents after a patch of the Demo. Only this branch may deploy the Demo's site.
- Make a correction that both need on `demo` first, then take it over with `git cherry-pick`. Never merge the branches, because `main` loses everything that is for the Demo alone.

## The game and the live site

- Run checks, builds and local previews without asking. Ask before anything that touches the game installation, a save or a live site: installing BepInEx, deploying the mod, starting the game, a probe that changes state, a push or a deployment.
- Base a claim about the game on the running game or a recording of the same build. Decompiled code shows how something works, not which values the game holds. `skill://live-extraction` covers exports and probes.
- Export from the accepted build of the main game or from the released Demo. The controller and `bun run snapshot:check` refuse everything else. The roadmap says what the public site may show from the Demo [before the game's release](ROADMAP.md#before-the-release-on-25-january-2027).
- The repository is private until the release of the game and becomes public then, with its history. It may hold facts, texts and names from the beta and the Alpha, because the studio lifted the NDA on 10 December 2026. Keep them off the public site and out of public posts and `glockyco/ardenfall-compendium-feedback` until the release, because the studio asks testers to avoid spoilers. Reports and scratch work go to `spikes/`, which Git ignores.

## Tests

- Before you add a test, name the fault that a reader would meet and see the test fail with it. Leave the test out when another one or the type check already fails.
- Test at the lowest level that shows the fault: a rule with invented rows, a text in the built file, and in a browser only what needs scripts, layout or a map.
- Take the expected value from the document, never from today's sentence. Take examples from invented documents, and use the Demo only for what holds on every page.
- Test a shared part once, not on each page or at each width that uses it.
- When a test fails, find out why before you change it. A time limit can hide a fault. When the test was wrong, repair its cause or delete it instead of adding an exception.

## Records

- What is left until the release stands in one list, [`full-game-only`](openspec/changes/full-game-only/tasks.md). Add what you find, tick what is done, and take the next task from the top.
- Merge no text for players that only its author has read ([`site-text`](.omp/skills/site-text/SKILL.md), "Let someone else read it").
- Write lists, plans, comments and commit messages as carefully as the pages of the site ([`site-text`](.omp/skills/site-text/SKILL.md), "Sound like a person"). Say what is wrong and for whom, so that someone who wasn't there understands it. When a task offers to hide or drop something, look for the cause first.
- Larger work gets a proposal and a task list in `openspec/changes/`, without specifications (`skill://openspec`). Test the behavior that has to stay, and explain a trap in the game's data in a comment beside the code that handles it.
- Don't write measured counts into guides or comments. They are wrong after the next game update.
- When an export has a shape that breaks a check, such as a row without a name or a reference to nothing, test that shape with invented values. The helpers in `pipeline/test/snapshot/support.ts` build small snapshots.
