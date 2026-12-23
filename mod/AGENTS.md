# Mod guide

The BepInEx 5 plugin reads the running game and writes a snapshot. [`contract/src`](../contract/src) describes every row of that snapshot once, as C# records. `src/Reading/` holds the readers that fill them, one folder per part of the game, with shared code in `Core`. `src/Control/` holds the commands an export calls.

## Read the game

- To add a value, add a member to the contract record, run `dotnet run --project contract/generate -- contract/generated` from the repository root and read the value. Members are `required`, so the mod doesn't compile until you do. When the game no longer has a value, remove the member. Never fill in a zero, an empty list or a constant so that the code compiles.
- Null means that the game sets nothing. A value the mod can't read is a `Problem`. `ReadingRun.Row` reports a read that throws and leaves the row out.
- Record values only. Labels, defaults and sentences belong to the pipeline.
- Never change game data. Some of the game's getters store what they return, such as `CharacterData.CharName`, which invents a name, and `NPCRecord.SpawnPoint`. Read the field behind them.
- Use the game's own identity: `AssetIdentity` for an asset, the record's id for a record and the saved GUID for an object in a scene. Never build an id from a display name, a position or a place in the hierarchy.
- `GuidComponent.GuidString` is not always the saved GUID. When an object has none, the game makes a new one each time the scene loads and sets the private flag `generatedRuntimeGUID`. Report such an object instead of using that id.
- Refer only to the game's own things. The contract has no kind for engine objects such as meshes and fonts, and `ReadingRun.Ref` reports them as problems. Write a sprite with `ReadingRun.Icon`.
- When you leave out something a player could care about, say so and why in a comment beside the reader of that type.
- `mod-tests` runs on .NET 10 without Unity. Keep logic worth testing away from Unity calls, behind an interface that a test can fake.

## Write the snapshot

Write into a staging folder and rename it when every file is there. Whatever reads the export must never see half of it.

## Build with HotRepl

- `bun run hotrepl:setup` builds HotRepl, copies the game's and HotRepl's assemblies into `mod/libs/`, builds the mod and deploys both. It writes into the game installation, so ask first. To build without deploying, run `hotrepl:build`, `mod:copy-libs` and `mod:build`.
- `mod/libs/` is for compiling only and stays out of Git. The game loads plugins from its `BepInEx/plugins/`, where `hotrepl:deploy` puts every DLL from `HOTREPL_BEPINEX_OUT`.
- Register commands in `CompendiumCommandRegistry`, which hands them to HotRepl's `GlobalControlCommandRegistry`.
- Keep the project on `netstandard2.1`, like the HotRepl build it compiles against.

## Capture the map

A capture photographs each cell of a map's grid from above, one square image per cell. It runs inside an export, and the pipeline reads it from that snapshot, so every snapshot that needs a map needs its own capture. One export captures one map. `CellCapture.cs` explains the light, the camera and the layers.

1. Make the newest save one that stands outdoors on the map, in clear weather. The export clicks Continue, and the capture fails unless the game has that map loaded. The capture sets its own sun and the time, but not the weather.
2. Read `gridOffset` and `gridSize` of the map from `ArdenfallGame.instance.worldData.maps`. The range runs from the offset to offset plus size minus 1 on both axes. The pipeline refuses anything less than the whole grid. Never take the range from the geometry, because a cell scene holds distant objects far outside its own cell.
3. Export with the range and a resolution in pixels per game unit:

   ```sh
   bun run hotrepl:export --capture-map overworld \
     --capture-min-x <n> --capture-min-y <n> --capture-max-x <n> --capture-max-y <n> \
     --capture-pixels-per-unit 3.4133
   ```

   With cells of 150 units, 3.4133 gives 512 pixels per cell, enough for coasts, roads and building outlines. 6.8267 gives 1024 and also shows crates and single rocks. The number of files stays the same, because each image becomes one tile. The limit is 4096 pixels per cell.

4. Read the `map.capture` line. The export stops when a cell is missing or the game wasn't put back as it was. "Captured 0" usually means that another map was loaded. A smaller number than requested means that a cell took over two minutes to load or failed to render. The whole capture has five minutes (`jobMs` in `export-orchestrator.ts`).
5. Build the site and look at the map at three zoom levels. Check that markers sit on the right ground, that the sea has no hard edges along the coast and that no cell is blank. Nothing else notices a blank or flat image.

- Cells without a scene of their own (`authored: false`) show the game's distant terrain, which can be a single flat color.
- After a game update, compare the layer names in `CellCapture.cs` with the game's. The capture stops when a named layer is gone, but not when the ground or the water has moved to a layer it leaves out.
- North is up: the top of an image is positive z. World x becomes map x and world z becomes map y, without a change of sign.
- If you change something else in the game for a capture, restore it and add it to the `Restored` check.
- Two captures of one build with the same inputs cover the same cells, but most images differ in their bytes. Compare the recorded inputs, not the hashes.
