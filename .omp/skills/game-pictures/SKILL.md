---
name: game-pictures
description: Take pictures of the running Ardenfall for the website, such as maps from above, photos of places, people and creatures, and models drawn alone. Use for `hotrepl:capture`, `controller photos`, `controller models` and the shot lists.
---

# Pictures from the game

Ask before you start the game. `skill://live-extraction` covers installing and deploying the mod.

## Capture the map

`map.capture` draws one cell of a map's grid straight from above, once with its water and once without. It works in the new game that `photos.enter` starts, so no save is read or changed. The controller goes through the cells of a plan and writes the pictures and their record, `map.json`, to `snapshots/maps/<demo|main>/<run>/`. [`demo.json`](../../../controller/maps/demo.json) is the Demo's plan. A plan for the full game never goes into Git.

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

`photos.enter` starts a new game from the menu, and `photos.take` takes one picture in it without a window. The controller reads a list of shots, judges each picture and keeps a record. [`demo.json`](../../../controller/photos/demo.json) is the Demo's list. A list for the full game never goes into Git, because it names places of the closed beta.

1. Start the game with `-ardenfall-photos <folder>`, a path as the game names it. Without the argument `photos.enter` refuses, because the new game would save beside the player's saves. With it, saves go to that folder, and settings, achievements and analytics stay untouched (`PhotoGuard.cs`).
2. To find views, add an entry to `scouts` with a point and the angles, distances and heights to try, and run it:

   ```sh
   bun run controller/src/cli.ts photos --url <ws-url> --output snapshots --plugins <dir> \
     --list controller/photos/demo.json --scout --only pass
   ```

   The views go to `snapshots/photos/<demo|main>/<run>/`, with contact sheets of 24.

3. Copy `position` and `look` of a good view from its entry in `photos.json` into `shots` and take it large with `--take`. `around` instead of `position` sets the camera around a character, wherever that has walked.
4. Look at each picture. The judging finds pictures that are dark, flat, still loading, or whose subject is outside or hidden. For a character it counts pixels, so it notices grass and leaves. For a place it only knows what has a collider.
5. `controller place --public --photos <run> --models <run> --chosen controller/photos/demo-chosen.json --to <documents>/photos` puts pictures where the site looks for them, and makes each one small enough for the budget of its kind in `place.ts`. Models know their pages, and the chosen file says which shot stands where. [`main-chosen.json`](../../../controller/photos/main-chosen.json) is that file for the full game. An entry can name the `run` and a part to `cut` out. A folder takes the pictures of one build only, and `--public` refuses any other than a public one. `--clips <folder>` adds filmed spells from the `clips.json` in it (`clips.ts`). `--same <file>` names the spells whose clips from the Demo may stand in the full game too, because the files of both games show the same look.
6. `controller pick --from <run> --to <dir> <name>` copies single pictures at full size, such as for home. It takes only pictures of a public build that have no problem and are unchanged since the game took them.

- `weather` is the name of an asset, or `clear` for the clear weather of the place. The mod refuses a weather that a player never has there, because some areas have one of their own, such as a forest in constant fog. `weathers` in the record names the possible ones.
- The current game measures how bright a picture is and follows over some seconds. Its time stands still while a picture is taken, so `PhotoCamera.Adapted` lets that happen at once for each picture. Without it, the light of the first picture stays for all others. A white sky by day is no fault of the tool, because a player sees it too.
- `PhotoCamera.cs` copies the player's own camera, so that it keeps the game's distances and smoothing.
- A picture of the world is one shot of the game. Less haze, more light, a good hour and clear weather help to see what is there. Never join shots, calculate another light, enlarge a small shot or hide something that a player would look for.
- A picture of a place has one subject, whole and with some air around it. A tower needs its top and its foot.
- Take a tall subject from low down and a village or a landscape from above. From above, the camera also looks into the bright haze at the horizon, and the sky turns white.
- Put something near into the picture that leads to the subject, such as a path, a gate or a tree. It must not cover the subject or draw more attention.
- Try the hours from 8 to 17 for a place. Around 16 the light comes from the side and gives shape.
- Scout six to ten views around a place, compare them side by side at the size of a phone and keep the best. The judging finds technical faults and knows nothing about composition.
- The header of a person shows where to find them, because their face stands beside it. Take it from 9 m away outdoors or 5 m indoors, from the height of a player's eyes, and never look down by more than 12 degrees. From above, a header shows only the ground.
- `brighten` is the most stops by which a picture gets brighter when the character in it is hard to see, or the whole place without one. With a character it stops where the rest of the picture would turn too bright.
- `haze` is the share of the game's haze that stays. The haze also lifts dark rocks out of black, so a picture with less of it needs another hour or more `exposure`.
- `"head": true` in a subject frames the head and the chest from the pose the person has. Of several `angles` around someone, the mod takes the one with the freest view and the emptiest background. Without a `distance` the subject fills the picture.
- Someone whom no camera draws keeps an old pose, because the engine skips the bones. Before you read where a head or a hand is, set the animators to `AlwaysAnimate`.
- After a change of the hour people walk to their place. A portrait waits up to a minute until the person stands still within `radius` of `point`. Take both from the routines in the snapshot.
- `samples` smooths edges with the mean of several pictures, because one picture at twice the size needs four times the memory.
- The game keeps some memory of what it has shown. The controller logs its footprint after each picture, and `--stop-above <GB>` ends the run with exit code 75 so that a new start can go on with `--into`.
- The game loads the world around the camera. The player stays hidden where the game started, so people behave as if nobody were near.
- Batch mode draws no camera by itself. `PhotoCamera` draws from a step after `LateUpdate`, because the game queues its trees there.
- `controller shots --snapshot <folder> --plays pipeline/plays --look <look.json> --to <list.json>` writes a list with every place, creature and person that has a page. Places come as scouts with eight sides each, people where they are at the hour of the list. Someone whose routine lies far from where they start is looked for at the start, because the game loads them there. The look file holds the `defaults` and `scoutDefaults` of the list.
- `--into <run>` goes on with a run and takes only the pictures that are missing or whose shot has changed.
- The controller takes the map of the start first and asks for a new start before it would go back from the caves.
- `hide` leaves out objects by a part of their name. The Demo's harbor has a bank of green mist, `green-fog_fog`.

### Compare the pictures with a player's screen

After a change to the picture code or an update of the game, check that the tool sees what a player sees:

```sh
bun run controller/src/cli.ts compare --url <ws-url> --output snapshots --plugins <dir> --list <stands.json>
```

The game must run with `-ardenfall-photos` and `--window`, because batch mode has no screen. A stand names a point above the ground, the direction, the hours and, if not all, the weathers. The player really stands there and the engine copies its own screen. Then the tool takes a picture from the same eyes, without any help such as less haze. `comparison.json` holds the difference of each pair and `alike`, and a file `-pair.jpg` shows both, with the player's screen on the left. Look at the pairs too.

### Draw models alone

`photos.render` draws one person, creature or item alone and transparent. It works in the main menu, without a world, so the game stays small and one start is enough for all of them.

```sh
bun run controller/src/cli.ts models --url <ws-url> --output snapshots --plugins <dir> \
  --snapshot <snapshot folder> --plays pipeline/plays
```

- Everyone and everything with a page comes from the snapshot. The pictures go to `snapshots/models/<demo|main>/<run>/<person|character|item|race>/<id>.png`, with the ids of the snapshot, and `models.json` beside them names the build, the model, the clothes and the pages of each.
- The mod builds the avatar as the game's character screen does (`Studio.cs`), with the face and the clothes that the game gives this person, and holds the first idle movement of the animator.
- `--kind race` draws the playable races: six women and six men of each, adults in the clothes of the start. The creation screen's own dice pick the face, and the number at the end of the id fixes the throw. They have no page of their own, so choose one by hand. `--only "Gnome woman 2"` draws one of them again.
- `--angle` and `--above` move the camera for the whole run, in degrees as in `SETUP`. Use them with `--only` for something that its usual side hides, such as a creature below its load.
- People look at the camera with open eyes. `EyeMovement` begins with eyes that point to the two sides and needs some frames to its focus, so `Gaze.cs` lets it arrive at once and takes away its random movements. The check reports eyes that look apart, and those of a bust that miss the focus. `gaze` in `SETUP` moves the focus beside the camera.
- An item shows the model that lies in the world, or the one of the inventory. Armor without either is worn by a person of whom only the armor is drawn. `ModelStance.cs` picks the view from the size of the model. An item without a model fails with `noModel` and keeps its icon.
- Items and creatures with the same meshes and materials share one file. A model that more than two item pages share, or eight for what is worn or held, is a stand-in, such as the one scroll for all scrolls. Books keep a model that only books share. `place` leaves it out, and these items keep their icons. It counts within the runs it gets, so give it a run with all items. Runs of single subjects can come before it, newest first, and their good pictures replace the older ones.
- The game's shaders write no usable transparency. The mod draws each model on black and on white, and `matte.ts` gets the transparency from the difference.
- `lift` in `SETUP` brightens the dark colours on the host, because the pictures stand on the dark page of the site. The check measures how far the outline stands out from that page.
- The light and the angles are in `SETUP` in `models.ts`. A change needs no new build of the mod, but a new run folder.
