# Mod guide

The BepInEx 5 plugin reads the running game and writes a snapshot. [`contract/src`](../contract/src) describes every row of that snapshot once, as C# records. `src/Reading/` holds the readers that fill them, one folder per part of the game, with shared code in `Core`. `src/Export/` runs them step by step and publishes the result. `src/Control/` holds the commands that the controller calls. `demo/` builds the same exporter for the released Demo. For maps, photos and models, read [`game-pictures`](../.omp/skills/game-pictures/SKILL.md).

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
- A type that a player can use or hit belongs in `UsableComponents`, as read or as left out with the reason. Leave it out of both lists while no scene has held one, so that the export reports the first.
- `ThingReader` writes a `Thing` for every component of a type in these lists, also for the types that are left out, because a class with one harmless object today can have one with a reward tomorrow. `LeftOut` carries the reason to the publisher. Write the reason so that it is true of every object of the type. When it depends on the object, read the type without a reason, and somebody decides about each one.
- A spell or an enchantment with an effect of a class that `SpellActions` doesn't know ends the export, because its page would be wrong without a sign of it. Read the class, or name it in `OnlyNamed` when its name says all.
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
- Another mod can change any value. The check `otherMods` refuses to export while one is active, of BepInEx or of the game's own system.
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
