---
name: site-release
description: Take new documents of the Demo into the Ardenfall website, check it for traces of the full game, deploy it, roll a bad version back or publish the preview of the full game behind a password.
---

# Release the website

Ask before a deployment or a rollback, because both replace the live site. Ask before the preview too.

## Take new documents of the Demo

1. Publish them with [`publish.ts`](../../../pipeline/src/publish.ts) as `public`, as the [pipeline guide](../../../pipeline/AGENTS.md#publish-the-pages) describes.
2. Make the pictures of the menu: `bun run --cwd site menu-pictures scripts/menu-demo.json <photos> <documents> <images> <captures>`. The recipe of the full game stays out of Git, because it names what only that has.
3. Put both into `site/demo`: `bun run --cwd site take-demo <documents> <images> <photos>`.
4. Name the export and the capture in `.env`, as `.env.example` describes, so that the hook before a push compares with the right ones.
5. Read the sentences of all spells once. A line of the game that [`spelltext.ts`](../../../site/src/lib/full/spelltext.ts) doesn't know stays as the game has it.

The pictures in `demo/photos/quests` come from `bun run --cwd site pictures <captures-dir> <studio-dir> quests`. The script says what the two folders must hold.

## Deploy

1. Publish the newest snapshot of the beta as `protected`. The check for traces can only find names that these documents hold, so they need every kind of page.
2. Wait until `CI Success` has passed for the newest commit of `main` on GitHub.
3. Read every sentence pattern that the last release didn't have, as `skill://site-text` describes under "Let someone else read it": `bun run --cwd site patterns <build> <build of the last release>`.
4. Run `bun run --cwd site deploy <documents of the beta> --dry-run`, which does everything except publishing.
5. Ask, then run it without `--dry-run`.

When the check names a trace of the beta, find out how it got into `demo` or a text and remove it there. Never deploy past the check. `bun run --cwd site leaks <documents of the beta>` runs it alone.

## Roll back

`bunx wrangler deployments list` in `site/` shows the versions with the commit of each, the newest last. `bunx wrangler rollback <version> --message <reason>` brings one back. Then repair the fault in a new commit.

## Publish the preview of the full game

The preview at `ardenfall-preview.compendiums.org` shows the full game to people who know one shared password. [`worker.ts`](../../../site/preview/worker.ts) asks for it before every file.

1. Set the password once, in `site/`: `bunx wrangler secret put PASSWORD --config preview/wrangler.toml`. Agree when it offers to create the Worker. Take a long random password from a password manager, because anyone who finds the address can try to guess it. Leave the typing to the person whose password it is, and never put it into a file or a chat.
2. Run `bun run --cwd site deploy:preview <snapshot> <capture of the map> <photos> --dry-run` on a clean commit. The snapshot is the newest accepted export of the full game, and the map has to be from the same version. The photos are the chosen pictures of the full game, with a folder for each kind of page.
3. Ask, then run it without `--dry-run`. At the end it asks for every file at the address without the password.

A new password, set the same way, closes the preview for everyone who had the old one. `bunx wrangler delete --config preview/wrangler.toml` takes the preview down.
