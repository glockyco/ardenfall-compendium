---
name: live-extraction
description: This skill guides live Ardenfall extraction with HotRepl. Use it for `hotrepl:setup`, `hotrepl:launch`, `hotrepl:export`, `hotrepl:capture`, live snapshots, HotRepl probes, `HOTREPL_PORT`, or `HOTREPL_URL` changes.
---

# Live extraction

Ask before you install, deploy, start the game or run a probe that changes its state.

## Export a snapshot

1. Fill in `.env` from [`.env.example`](../../../.env.example). Give `ARDENFALL_SNAPSHOT_OUT` a path on the host. A path such as `C:\...` puts the snapshots into the Wine prefix.
2. Run `bun run bepinex:install` once per game installation. In a CrossOver bottle it also sets the `winhttp` override. Without that override the game starts normally and loads no plugins.
3. Run `bun run hotrepl:setup` to build and deploy the mod. Repeat it after each change to the mod, then restart the game. An export refuses a game whose loaded plugin differs from the deployed file.
4. Run `bun run game:keep`. Steam deletes a version when it installs the next one, and the copy in `games/` of the output folder keeps its files. The command says how large the copy is, leaves out BepInEx, and refuses when the disk would get too full. `--measure` only names the numbers.
5. Start Steam in the bottle and run `bun run hotrepl:launch`. It starts the game in batch mode, without a window, and returns when the main menu is ready. Never start the game through Steam for an export, because it then opens fullscreen over whatever the person is doing and can take over the `HOTREPL_PORT` of another game.
6. Run `bun run hotrepl:export` and leave the game in its main menu. The export loads no save. It reads the game, goes through every cell scene, publishes the snapshot under `snapshots/` in the output folder, checks it against the contract and quits the game. `--no-quit` leaves the game running for another export. Ctrl+C ends the export and closes the game. Above 16 GB of memory it closes the game too, and `--max-memory <GB>` sets another limit.
7. Read the printed phases and what the snapshot reports as unread or unresolved. [`export-orchestrator.ts`](../../../controller/src/export-orchestrator.ts) holds the steps and time limits. [`game-pictures`](../game-pictures/SKILL.md#capture-the-map) explains `bun run hotrepl:capture`, which draws a map from above.
8. Run `bun run snapshot:check <snapshot folder> --previous <last accepted folder>`, or `--first` when none is accepted yet. [`snapshot-update`](../snapshot-update/SKILL.md#judge-a-snapshot) explains what to do with a finding.
9. Run `bun run hotrepl:remove` when you need no further export. It takes the mod and HotRepl out of the game again, so that a normal start doesn't load them.

An export made before a change to the extraction code says nothing about the changed code. Export again.

When it fails:

- `unfinishedExport`: the controller or the game went away during the last export. Add `--resume` to go on with the steps that are missing, or `--discard-unfinished` to start over. Only the same game and mod can resume. The same goes for a snapshot whose folder ends in `-without-crossings`: the test of the crossings failed, and `--resume` repeats only that.
- "The connection to the game is lost", "Stopped by" or a message about memory: the game is closed, and the finished steps are on disk. Start the game again and add `--resume`. The same commands for pictures go on with `--into <folder name>`.
- `otherMods`: other mods are active, and the message names them. Turn them off in the game's own menu or take them out of `BepInEx/plugins/`, then restart the game.
- `unknownEffects`: a spell or an enchantment has an effect of a class that the mod can't read. Read the class in `mod/src/Reading/Items/SpellActions.cs`.
- `untouchedWorld`: this session has loaded a world, and the game keeps its records after it returns to the menu. Restart the game.
- "is not the accepted build": the game was updated, or the wrong one runs. After an intended update, copy the assemblies, rebuild the mod and set the fingerprint that the message prints in [`identity.ts`](../../../pipeline/src/snapshot/identity.ts).
- The snapshot breaks the contract: it was moved to `rejected/` in the output folder, and the message names the rows.
- "the mod can't export from it": the launch script prints each check that failed and leaves the game running. Repair the cause and start the game again.
- The game doesn't reach its main menu: read `BepInEx/LogOutput.log` in the game folder, and `Steam/logs/console_log.txt` in the bottle. Steam runs one game per account, so a game on another computer can be in the way. Ask before you disconnect it.
- Another game answers: two games on one port give no error, and the one that opened it first gets the connection. Give this game its own `HOTREPL_PORT` and matching `HOTREPL_URL` in `.env`, then deploy again. Each deploy rewrites `hotrepl.bepinex.cfg`, so don't edit that file.
- The mod doesn't compile after a game update: decompile the new build and find what replaced each missing member. Remove a value that is gone from the contract. Never fill it with a constant.

Leave `HOTREPL_BIND_HOST` at `127.0.0.1`. Anyone who can reach the port can run code on this machine.

## Protect the save

The game saves by itself on a timer and after loading screens, so whatever a probe does to the character ends up on disk.

- Before a probe that moves, hurts or changes anything, copy the `Saves` folder in the game's `Application.persistentDataPath`, or play a throwaway character. Reading needs no copy.
- Don't quit while the game is saving. An autosave first renames the old file to a backup and then writes the new one, so quitting in between leaves no current save. Wait until the file stops changing.
- Don't unload a scene and teleport to another map in one step. The map then never loads. Unload, check, then teleport.
- Keep invulnerability on until the character stands on the ground. A teleport finishes later than the call, and the fall can kill.

## Probe a running game

Use the HotRepl CLI: `hotrepl info`, `hotrepl eval '<C#>'`, `hotrepl describe <command>`, `hotrepl run <command> '<json>'` and `hotrepl watch '<C#>'`. Don't use the MCP server. Scripts use `@hotrepl/sdk`. A new client disconnects the current one, so don't probe during an export.

- Check who answers first with `hotrepl eval 'UnityEngine.Application.productName'`.
- Load the world with `compendium.continueFromMenu` before you read `worldData` or records. It returns at once, so repeat `compendium.preflight` until `world.ready` is true. An export needs a restart afterwards.
- Send one statement per `eval`. A submission with a local variable and several calls can fail with error `CS0584`, although each call works alone.
- Pick what you probe by its state. Ask which loaded scene holds the component instead of naming a scene, because the game loads and unloads scenes around the player.
- Print the whole result and compare its rows with a count. Never cut it with `head` or `tail`, because missing rows look like missing content.
- An empty result proves nothing until the same probe finds a case that has the value.
- Restore every flag you set and read it back before you finish.

The `operator.*` commands change the session and report the state they leave: `status`, `setInvulnerable`, `recoverFromDeath`, `teleport`, `setPhotoMode` and `setTimescale`. Invulnerability only keeps health at 1 or above and doesn't stop a scripted death. A teleport is refused when no ground is loaded under the target. Photo mode pauses the game until you leave it. At the end, turn photo mode off and check that `operator.status` lists nothing under `changed`.

## Test a rule by playing

A test plays a stretch of the game with a throwaway character to prove what a page says. Look first whether the code or an earlier log already answers the question. Then keep one game open and work in it, because a start for each attempt spends most of its time on loading and shows one mistake at a time.

- Look at the real objects, dialogue options and states with probes before you write the script against them. Run it, repair it and run it again in the same game.
- Check what a test needs before it begins: the person is there, the container isn't empty, the reply is offered, the area is loaded. If something is missing, take another person or container that fits, or report "not testable". That isn't a failure of the rule.
- Log each statement on its own as proven, contradicted or not tested, at the moment it is settled. A later step that breaks must not take the result with it.
- Read a value directly before and after the one step that should change it. Leave out steps that change it as well, such as another reply in the same conversation.
- A result that contradicts the page is a finding, not a failed test. Correct the page.
- Run one case first, and the others of its kind only when it gets through.
- After two failures at the same point, stop changing the script. Look at the live objects or at the code.

## Read what a scene places

The snapshot already holds items, containers, plants, character spawners and dialogue from every cell scene. For a component the mod doesn't read, stay in the main menu, where no save is loaded, and go through the scenes:

1. Get each path with `SceneUtility.GetScenePathByBuildIndex(i)` for `i` below `SceneManager.sceneCountInBuildSettings`. Cell scenes start with `cell_`.
2. Load one with `SceneManager.LoadSceneAsync(i, LoadSceneMode.Additive)` and wait until it is loaded.
3. Read `Resources.FindObjectsOfTypeAll<T>()` and keep objects whose `gameObject.scene.buildIndex` is `i`. The rest are prefabs and other scenes.
4. Unload it with `SceneManager.UnloadSceneAsync(i)` before the next. At the end `SceneManager.sceneCount` is 1.

## Capture the screen

Take a picture when the question is what a player sees. A game in batch mode draws no screen, so start it with `bun run hotrepl:launch --window` for this. It opens a small window and hides it.

- Call `UnityEngine.ScreenCapture.CaptureScreenshot` with an absolute path below `Z:\`, which Wine maps to the host's root, such as this checkout's `spikes/captures/`. It returns before the file exists and reports no error, so check that the file is there and not empty.
- Open a screen with `PlayerCharacter.instance.GameUI.OpenLayer(...)` and a layer of `GameGUIManager`, such as `pausePanel` or `levelUpLayer`, not with simulated input. Shops, training, travel, lockpicking and brewing have opening methods of their own that need real data. Return with `OpenLayer(hudLayer, true)`.

## Settle a question about the game

- Decompile the build with `bun run decompile:game --game-version <version>`. It reads the assembly in `mod/libs/` and writes to `.decompiled/`, so run `bun run mod:copy-libs` after a game update.
- Decompiled code proves how something works. A value comes from the running game. Reading `data.unity3d` offline only guesses at fields, because the build carries no type information for scripts.
- Ask one question per probe and keep probes and results in `spikes/`. Put the reason that code depends on in a comment beside that code. Never commit decompiled code, raw game data or snapshots.
