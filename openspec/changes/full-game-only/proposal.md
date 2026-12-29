# Proposal

## Why

A player of the full game should get pages that were written and tested for it. Until now every change had to work for two games at once: the code asks in many places which game it describes, the tests read the Demo's site, and one deployment could put the wrong state online.

After this change, `main` builds, tests and publishes only the full game. The Demo's site stays online from the branch `demo` until the release.

## What changes

- **Documents.** The published documents of the full game take the place of the Demo's in the site. The folder gets a name that fits.
- **Site.** The Demo guide, the texts that hold only for the Demo and every question about which game a page describes go. Game Mechanics is written again from the full game.
- **Tests.** The tests that read the Demo's site read the full one or invented documents.
- **Pipeline and controller.** The second game goes, with its reader, its accepted findings, its plays, its walkthroughs and its comparison script.
- **Mod.** The mod for the Demo and its tests go. What both mods share moves to the one that stays, where the split has no other reason.
- **Deployment.** `main` publishes to the preview address first, and to ardenfall.compendiums.org from the release on. The check for traces of the full game goes, because nothing has to be hidden any more.

## Out of scope

- The preview itself with its password, which the roadmap lists on its own.
- Redirects from addresses that only the Demo had. The release day decides them.

## Decisions

- **Delete instead of switching off.** The tag and the branch `demo` keep everything, so nothing stays on `main` in case someone needs it.
- **Protect the live site first.** `deploy` refuses on `main` while the documents of the site are the Demo's.
- **Go from the site to the mod.** The site shows first whether the full game has what the Demo's pages had. The reader for the Demo goes last, when nothing reads its export.
- **Rules that measured only the Demo lose their proof.** A value from a play of the Demo isn't taken over. It is played again in the full game or left out.
