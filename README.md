# Ardenfall Compendium

Ardenfall Compendium is a map and reference for players of Ardenfall by Spellcast Studios, with facts taken from the game's own data. [`ROADMAP.md`](ROADMAP.md) says what is public now and what comes next. This is a fan project that Spellcast Studios does not make or endorse.

[Open the compendium](https://ardenfall.compendiums.org/) · [Steam guide](https://steamcommunity.com/sharedfiles/filedetails/?id=3865831848)

## Setup

The website and the pipeline need Bun and Node. The contract and the mod need the .NET SDK. [`flake.nix`](flake.nix) provides all of them.

[`bunfig.toml`](bunfig.toml) delays newly released dependencies before Bun can resolve them, so fresh releases have time to settle.

On a supported Nix system:

```sh
nix develop
bun install --frozen-lockfile
```

Without Nix, install the required tools and run the same dependency command. The live extraction scripts also need Bash.

### Run the website

```sh
bun run dev
```

The website needs neither the game nor an export. To check it as CI does, make both builds before you run its tests, because the tests read the finished files and open them in a browser. Install the browsers once:

```sh
(cd site && bunx playwright install)
bun run --cwd site check
bun run --cwd site build
bun run --cwd site build:test
bun run --cwd site test:built
bun run --cwd site test
```

## Export and check the game's data

```mermaid
flowchart LR
  contract["C# contract"] -->|describes| snapshot
  game["Ardenfall with BepInEx and HotRepl"] -->|"mod, driven by the controller"| snapshot["JSON snapshot"]
  snapshot -->|"pipeline checks it"| documents["Documents of each page"]
  documents -->|"site is built from them"| website["Website"]
```

The mod reads the running game and writes a snapshot in the shape that [`contract/src`](contract/src) defines. The pipeline then decides whether the snapshot can be trusted and writes the documents that the website is built from. `site/game-data` holds those of the current website with their pictures.

An export needs a local installation of the main game, BepInEx, the .NET SDK and a [HotRepl](https://github.com/glockyco/HotRepl) checkout. Copy the configuration template and fill in your paths:

```sh
cp .env.example .env
```

Then follow the [live-extraction procedure](.omp/skills/live-extraction/SKILL.md). It covers installing BepInEx, deploying the mod, exporting with `bun run hotrepl:export` and capturing a map with `bun run hotrepl:capture`. The setup writes into the game installation. Keep the HotRepl connection on loopback, because anyone who can reach it can run code on your machine.

Check a new snapshot against the last accepted one:

```sh
bun run snapshot:check <snapshot folder> --previous <last accepted folder>
```

Use `--first` instead of `--previous` when there is no accepted snapshot yet. The command refuses another build of the game and fails on every finding that has no recorded reason. The [procedure for a new snapshot](.omp/skills/snapshot-update/SKILL.md) explains what to do with a finding.

Keep game assemblies and snapshots out of Git. The pictures that the website shows are in `site/game-data`, and `take` puts them there.

## Publish the website

`bun run --cwd site deploy` replaces the public website with a build from `site/game-data`. GitHub builds and uploads it in the workflow [`deploy.yml`](.github/workflows/deploy.yml). It takes only the newest commit of `main` on GitHub, after its checks have passed. The command needs the GitHub CLI with a login, `gh auth login`. Add `--dry-run` to see what it would do. When GitHub doesn't work, `--direct` builds and uploads from your computer, which also needs `bunx wrangler login` in `site/`. `deploy:preview` does the same for the preview behind a password.

Until 25 January, the Demo's site is live at this address. It is published from the branch `demo` with that branch's own script, and not through the workflow.

The workflow reads the secret `CLOUDFLARE_API_TOKEN` and the variable `CLOUDFLARE_ACCOUNT_ID` from the GitHub environment `cloudflare`, which only `main` may use. The token may only edit the Workers `ardenfall-compendium-site` and `ardenfall-compendium-preview`. The password of the preview is a secret at Cloudflare and never reaches GitHub. The [procedure for a release](.omp/skills/site-release/SKILL.md) has the steps.

## Change the project

[`AGENTS.md`](AGENTS.md) lists the commands, the approvals and the guide of each part:

- [`contract/`](contract/) defines the exported data as C# records and generates its JSON Schema and TypeScript types.
- [`mod/`](mod/) reads the game, and [`controller/`](controller/) deploys the mod and drives an export.
- [`pipeline/`](pipeline/) checks a snapshot, works out what a player can reach, writes the documents of every page and turns a map capture into tiles.
- [`site/`](site/) holds the website.

## License

The code is licensed under the [MIT License](LICENSE). The license does not cover Ardenfall's game data, text, names, or images, which belong to Spellcast Studios.
