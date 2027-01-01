---
name: site-release
description: Take new documents and pictures into the Ardenfall website, deploy it, roll a bad version back or publish the preview behind a password.
---

# Release the website

Ask before a deployment or a rollback, because both replace the live site. Ask before the preview too.

## Take new documents

1. Publish them with [`publish.ts`](../../../pipeline/src/publish.ts), as the [pipeline guide](../../../pipeline/AGENTS.md#publish-the-pages) describes.
2. Make the pictures of the menu: `bun run --cwd site menu-pictures scripts/menu.json <photos> <documents> <images>`.
3. Put both into `site/game-data`: `bun run --cwd site take <documents> <images> <photos>`. The images are those of the snapshot, and the photos the chosen pictures of the same version, with a folder for each kind of page. The command makes the pictures as small as the site shows them, builds the site once and leaves out what no page shows. It stops when a picture is missing that the site had before.
4. Read the sentences of all spells once. A line of the game that [`spelltext.ts`](../../../site/src/lib/full/spelltext.ts) doesn't know stays as the game has it.
5. Commit `site/game-data` alone, once for a group of merged branches, as the [site guide](../../../site/AGENTS.md#facts-and-documents) says.

## Deploy

1. Wait until `CI Success` has passed for the newest commit of `main` on GitHub.
2. Read every sentence pattern that the last release didn't have, as `skill://site-text` describes under "Let someone else read it": `bun run --cwd site patterns <build> <build of the last release>`.
3. Run `bun run --cwd site deploy --dry-run`, which does everything except publishing. It names what would stop the real one.
4. Ask, then run it without `--dry-run`. GitHub builds and uploads the site, and the command waits for it. Afterwards it compares every file at the address with the checksums of the files that GitHub uploaded.

## Roll back

The summary of the workflow run has the command that brings back the version before it. `deploy` prints the address of the run. `bunx wrangler deployments list --config live/wrangler.toml` in `site/` shows the versions with the commit of each, the newest last. `bunx wrangler rollback <version> --config live/wrangler.toml --message <reason>` brings one back. Then repair the fault in a new commit.

## Publish the preview of the full game

The preview at `ardenfall-preview.compendiums.org` shows the full game to people who know one shared password. [`worker.ts`](../../../site/preview/worker.ts) asks for it before every file.

1. Set the password once, in `site/`: `bunx wrangler secret put PASSWORD --config preview/wrangler.toml`. Agree when it offers to create the Worker. Take a long random password from a password manager, because anyone who finds the address can try to guess it. Leave the typing to the person whose password it is, and never put it into a file or a chat.
2. Wait until `CI Success` has passed for the newest commit of `main` on GitHub.
3. Ask, then run `bun run --cwd site deploy:preview`. GitHub builds the site, tries every file without the password and uploads it. At the end the command asks for every file at the address without the password. `--direct` publishes another commit from your computer, and `--dry-run` tries that without publishing.

A new password, set the same way, closes the preview for everyone who had the old one. `bunx wrangler delete --config preview/wrangler.toml` takes the preview down.
