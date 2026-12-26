# Mod guide

The BepInEx 5 plugin reads the running game and writes a snapshot. [`contract/src`](../contract/src) describes every row of that snapshot once, as C# records. `src/Reading/` holds the readers that fill them, one folder per part of the game, with shared code in `Core`. `src/Export/` runs them step by step and publishes the result. `src/Control/` holds the commands that the controller calls. `demo/` builds the same exporter for the released Demo.

## Read the game

- To add a value, add a member to the contract record, run `dotnet run --project contract/generate -- contract/generated` from the repository root and read the value. Members are `required`, so the mod doesn't compile until you do. When the game no longer has a value, or no object sets it, remove the member and watch the field with `ReadingRun.LeftOut`. It reports the first build that sets the field again. Never fill in a zero, an empty list or a constant so that the code compiles.
- Null means that the game sets nothing. A value the mod can't read is a `Problem`. `ReadingRun.Row` reports a read that throws and leaves the row out.
- A reference that the snapshot carries must have its row. When the game names a person, quest or scene object that doesn't exist, report `UnresolvedReference` with the owner and do what the game does without it. `ReadingRun.Person` gives null for a person who is gone. In a graph, throw `UnresolvedException`. A check then answers no and a step does nothing, as in the game's own nodes.
- When a row that exists is missing, fix its reader instead of dropping the reference.
- Before you describe a roll by its chances, read which seed the game gives `ItemListRequester`. Only -1 stands for a new roll. With any other seed, export the result by asking the game with that seed, as `Carried` does.
- Record values only. Labels, defaults and sentences belong to the pipeline.
- Never change game data. Some of the game's getters store what they return, such as `CharacterData.CharName`, which invents a name, and `NPCRecord.SpawnPoint`. Read the field behind them.
- Use the game's own identity: `AssetIdentity` for an asset, the record's id for a record and the saved GUID for an object in a scene. Never build an id from a display name or a place in the hierarchy. Only a scene object without a saved GUID gets an id from its cell, component and position, with `HasSavedId` false, because leaving out a plant that a player finds would be a false fact too. Several objects of one type can share a spot, such as the variants of a building, and then the id also carries a count. Such an id repeats between exports of one build. Don't rely on it across builds, because a moved object gets another one.
- `GuidComponent.GuidString` is not always the saved GUID. When an object has none, the game makes a new one each time the scene loads and sets the private flag `generatedRuntimeGUID`. `CellScene.IdOf` tells the two apart. Never use `GuidString` directly.
- A new component type can act on a player who walks in, or turn rows on and off, without anything that marks it. `GameCode` reads the code of every type in the scenes and reports one that neither `EntryComponents` nor `SwitchReader` knows. Read it, or leave it out there with the reason.
- `PresentAtStart` says how the author saved an object. A quest can turn it on or off as soon as the area loads. `Switch` says which rows that concerns and when.
- Refer only to the game's own things. The contract has no kind for engine objects such as meshes and fonts, and `ReadingRun.Ref` reports them as problems. Write a sprite with `ReadingRun.Icon`.
- When you leave out something a player could care about, say so and why in a comment beside the reader of that type. A component that no object uses to place anything belongs in `PlacingComponents.Idle` with a test that tells when one does.
- `mod-tests` runs on .NET 10 without Unity. Keep logic worth testing away from Unity calls, behind an interface that a test can fake.

## Write the snapshot

The export runs in the main menu and reads no save. [`export-orchestrator.ts`](../controller/src/export-orchestrator.ts) drives it: `export.begin`, `export.read` for each member, `export.walk` over the cell scenes, `export.read` for what lies in the world scene, `export.crossings` over the cell scenes again, `export.finish`.

- To add a kind, add its member to `Snapshot`, its reader and one line in `SnapshotMembers`. When the Demo lacks it, the reader and the line go into `src/Main/`. A test compares that list with the contract. What a scene reader finds goes into the list of `SceneRows` with the member's name.
- In the menu `ArdenfallGame.instance`, `PlayerCharacter.instance` and most `WorldSingleton`s don't exist, and asking a `WorldSingleton` for its `Instance` creates an empty one. Use `GameWorld` for maps, cells and records.
- The game runs on one thread, and HotRepl answers between frames. Yield each row as soon as you have it, so that the export can spread the work over frames. The printed `longestHoldMs` says how long a step kept the game from drawing.
- Each step writes one file when it is complete, and that file says that the step is done. `export.finish` checks that none is missing, joins them in a staging folder and renames it. Whatever reads the export must never see half of it.
- Quests and crime regions come from assets and name scene objects by GUID. `SceneLinks` puts in the position that the walk through the cells found, because the one in the asset is where the object stood when the author chose it.
- `Crossings` tests jumps with the player's capsule. `CrossingFinder` searches the ground for spots before the walk, `CrossingTest` moves the capsule through one cell at a time, and the publisher joins the cells. A new source of solid things that the cell scenes don't hold, such as the trees of a map scene, belongs into the test, or a way looks free that isn't. When the test fails, the rest is published with a `Problem`, and `--resume` repeats only the test.
- `GraphEntryAreas` adds the places that quests and dialogues watch to the entry areas of the scenes. It runs in `export.finish`, because a graph can name a place of another quest.
- Read a scene inside `SceneVisit.Open`, before the first `Start`. Later the scene has moved and spawned things.
- To compare the facts with the game, add a question to `src/Export/Answers/`. Ask only what changes nothing: no equipping, no opening of windows, no picking up. Draw random numbers inside `Asking.Drawing`.
- Two exports of one build are equal apart from the time in `build.json`. When a value differs, it comes from something the game made up at load, and that is a defect of its reader.

## Export the Demo

The released Demo is an older game with other rules, and the public site shows it until the full game is out. `demo/ArdenfallCompendium.Demo.csproj` compiles `src/` without `src/Main/` against the Demo's assemblies.

- `src/Main/` holds what only the current game has. `demo/` holds the Demo's side of it under the same class names: a `partial` class for a part of a reader, and `ThisGame` for a single member. When a change in `src/` stops one of the two projects from compiling, move the part that differs into these two places. Never use `#if`.
- Before you share a reader, compare the code of the game's class in both games. A field can keep its name and work in another way.
- A member that the Demo cannot fill is a `Gap` in `demo/Gaps.cs`. Its file stays empty, or the member is null in every row, and a reader of the snapshot refuses it. Mark a contract member that is null for no other reason with `NullOnlyForGap`, and the check of the current game's snapshot fails when it is null there.
- Where the Demo works by other rules, `demo/Values/` exports results instead of rules into the folder `demo` of the snapshot. `demo/Records.cs` describes them and says what to delete when the full game is out. After a change there, run `dotnet run --project mod/demo/generate -- mod/demo/generated`.
- `scripts/with-env.sh mod/demo/copy-libs.sh` fills `mod/libs-demo/` from the installed Demo.
- After a change in `src/`, build both projects and run `dotnet test` on `mod-tests/ArdenfallCompendium.Tests.csproj` and `mod/demo/tests/ArdenfallCompendium.Demo.Tests.csproj`. The second runs the shared tests against the Demo's classes. Tests that only the current game can pass lie in `mod-tests/Main/`.
- Each mod refuses every game but its own by product, assembly and, for the Demo, version.

## Build with HotRepl

- `bun run hotrepl:setup` builds HotRepl, copies the game's and HotRepl's assemblies into `mod/libs/`, builds the mod and deploys both. It writes into the game installation, so ask first. To build without deploying, run `hotrepl:build`, `mod:copy-libs` and `mod:build`.
- `mod/libs/` is for compiling only and stays out of Git. The game loads plugins from its `BepInEx/plugins/`, where `hotrepl:deploy` puts every DLL from `HOTREPL_BEPINEX_OUT`.
- Register commands in `CompendiumCommandRegistry`, which hands them to HotRepl's `GlobalControlCommandRegistry`.
- Keep the project on `netstandard2.1`, like the HotRepl build it compiles against.

## Capture the map

`map.capture` draws one cell of a map's grid straight from above, once with its water and once without. It works in the new game that `photos.enter` starts, so no save is read or changed. The controller goes through the cells of a plan and writes the pictures and their record, `map.json`, to `snapshots/maps/<demo|main>/<run>/`. [`demo.json`](../controller/maps/demo.json) is the Demo's plan. A plan for the full game never goes into Git.

1. Start the game with `-ardenfall-photos <folder>`, as for pictures.
2. Try one cell, look at it, and then draw the rest into the same folder:

   ```sh
   bun run hotrepl:capture --plan controller/maps/demo.json --only=-3.-8 --into first --no-quit
   ```

3. Look at the pictures side by side. Check that north is on top, that neighbours have the same light, and that `water` in the log names the material of the sea.

- `cells` in a plan are west, east, south and north of the area, by the numbers of the grid. The cell 0.0 begins at the origin.
- `weather` is the name of an asset, or `clear` for the clear weather where the game starts. All cells get the weather of the first, because each region has its own.
- The map shows no trees and no grass, because they hide the paths below them.
- `hide` leaves out objects by a part of their name, such as an arch or the roof of a cave. `within` names the area that holds the middle of the object, as west, east, south and north in metres. Something by which players find their way, such as a great root, gets `"landmark": true`, and the map draws it as a line with a breath of colour.
- A cell without a scene of its own has `"ground": "distant"` and shows the game's distant terrain, which can be a single flat colour. An empty one gets no picture.
- The light of a picture may not depend on the place of the camera. `PhotoSession.Map.cs` switches off the effects that do. If neighbours differ after a game update, look there for a new effect first.
- `MapCell.cs` explains the camera. The water doesn't draw without perspective, so each cell consists of small parts from far above.

## Take pictures

`photos.enter` starts a new game from the menu, and `photos.take` takes one picture in it without a window. The controller reads a list of shots, judges each picture and keeps a record. [`demo.json`](../controller/photos/demo.json) is the Demo's list. A list for the full game never goes into Git, because it names places of the closed beta.

1. Start the game with `-ardenfall-photos <folder>`, a path as the game names it. Without the argument `photos.enter` refuses, because the new game would save beside the player's saves. With it, saves go to that folder, and settings, achievements and analytics stay untouched (`PhotoGuard.cs`).
2. To find views, add an entry to `scouts` with a point and the angles, distances and heights to try, and run it:

   ```sh
   bun run controller/src/cli.ts photos --url <ws-url> --output snapshots --plugins <dir> \
     --list controller/photos/demo.json --scout --only pass
   ```

   The views go to `snapshots/photos/<demo|main>/<run>/`, with contact sheets of 24.

3. Copy `position` and `look` of a good view from its entry in `photos.json` into `shots` and take it large with `--take`. `around` instead of `position` sets the camera around a character, wherever that has walked.
4. Look at each picture. The judging finds pictures that are dark, flat, still loading, or whose subject is outside or hidden. For a character it counts pixels, so it notices grass and leaves. For a place it only knows what has a collider.
5. `controller place --public --photos <run> --models <run> --chosen controller/photos/demo-chosen.json --to <documents>/photos` puts pictures where the site looks for them, and makes each one small enough for the budget of its kind in `place.ts`. Models know their pages, and the chosen file says which shot stands where. A folder takes the pictures of one build only, and `--public` refuses any other than a public one. `--clips <folder>` adds filmed spells from the `clips.json` in it (`clips.ts`). `--same <file>` names the spells whose clips from the Demo may stand in the full game too, because the files of both games show the same look.
6. `controller pick --from <run> --to <dir> <name>` copies single pictures at full size, such as for home. It takes only pictures of a public build that have no problem and are unchanged since the game took them.

- `weather` is the name of an asset, or `clear` for the clear weather of the region that the camera is in.
- `brighten` is the most stops by which a picture gets brighter when the character in it is hard to see, or the whole place without one. With a character it stops where the rest of the picture would turn too bright.
- `haze` is the share of the game's haze that stays. The haze also lifts dark rocks out of black, so a picture with less of it needs another hour or more `exposure`.
- `"head": true` in a subject frames the head and the chest from the pose the person has. Of several `angles` around someone, the mod takes the one with the freest view and the emptiest background. Without a `distance` the subject fills the picture.
- Someone whom no camera draws keeps an old pose, because the engine skips the bones. Before you read where a head or a hand is, set the animators to `AlwaysAnimate`.
- After a change of the hour people walk to their place. A portrait waits up to a minute until the person stands still within `radius` of `point`. Take both from the routines in the snapshot.
- `samples` smooths edges with the mean of several pictures, because one picture at twice the size needs four times the memory.
- The game keeps some memory of what it has shown. The controller logs its footprint after each picture, and `--stop-above <GB>` ends the run with exit code 75 so that a new start can go on with `--into`.
- The game loads the world around the camera. The player stays hidden where the game started, so people behave as if nobody were near.
- Batch mode draws no camera by itself. `PhotoCamera` draws from a step after `LateUpdate`, because the game queues its trees there.
- `controller shots --snapshot <folder> --plays pipeline/plays --protected --look <look.json> --to <list.json>` writes a list with every place, creature and person that has a page. Places come as scouts with eight sides each, people where they are at the hour of the list. Someone whose routine lies far from where they start is looked for at the start, because the game loads them there. The look file holds the `defaults` and `scoutDefaults` of the list.
- `--into <run>` goes on with a run and takes only the pictures that are missing or whose shot has changed.
- After a visit to the caves the game draws everything outside almost white. The controller therefore takes the map of the start first and asks for a new start before it would go back.
- `hide` leaves out objects by a part of their name. The Demo's harbor has a bank of green mist, `green-fog_fog`.

### Draw models alone

`photos.render` draws one person, creature or item alone and transparent. It works in the main menu, without a world, so the game stays small and one start is enough for all of them.

```sh
bun run controller/src/cli.ts models --url <ws-url> --output snapshots --plugins <dir> \
  --snapshot <snapshot folder> --plays pipeline/plays --public
```

- Everyone and everything with a page comes from the snapshot. `--protected` is for a snapshot of the closed beta. The pictures go to `snapshots/models/<demo|main>/<run>/<person|character|item|race>/<id>.png`, with the ids of the snapshot, and `models.json` beside them names the build, the model, the clothes and the pages of each.
- The mod builds the avatar as the game's character screen does (`Studio.cs`), with the face and the clothes that the game gives this person, and holds the first idle movement of the animator.
- `--kind race` draws the playable races: six women and six men of each, adults in the clothes of the start. The creation screen's own dice pick the face, and the number at the end of the id fixes the throw. They have no page of their own, so choose one by hand. `--only "Gnome woman 2"` draws one of them again.
- `--angle` and `--above` move the camera for the whole run, in degrees as in `SETUP`. Use them with `--only` for something that its usual side hides, such as a creature below its load.
- People look at the camera with open eyes. `EyeMovement` begins with eyes that point to the two sides and needs some frames to its focus, so `Gaze.cs` lets it arrive at once and takes away its random movements. The check reports eyes that look apart, and those of a bust that miss the focus. `gaze` in `SETUP` moves the focus beside the camera.
- An item shows the model that lies in the world, or the one of the inventory. Armor without either is worn by a person of whom only the armor is drawn. `ModelStance.cs` picks the view from the size of the model. An item without a model fails with `noModel` and keeps its icon.
- Items and creatures with the same meshes and materials share one file. A model that more than two item pages share, or eight for what is worn or held, is a stand-in, such as the one scroll for all scrolls. Books keep a model that only books share. `place` leaves it out, and these items keep their icons. It counts within the runs it gets, so give it a run with all items. Runs of single subjects can come before it, newest first, and their good pictures replace the older ones.
- The game's shaders write no usable transparency. The mod draws each model on black and on white, and `matte.ts` gets the transparency from the difference.
- `lift` in `SETUP` brightens the dark colours on the host, because the pictures stand on the dark page of the site. The check measures how far the outline stands out from that page.
- The light and the angles are in `SETUP` in `models.ts`. A change needs no new build of the mod, but a new run folder.
