---
name: site-release
description: Take new documents of the Demo into the Ardenfall website, check it for traces of the full game, deploy it or roll a bad version back.
---

# Release the website

Ask before a deployment or a rollback, because both replace the live site.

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
