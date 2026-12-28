#!/usr/bin/env bash
# Starts a game in its CrossOver bottle, in the background and without sound. Every script that starts one uses this.
#
#   scripts/start-game.sh <game folder> <Steam app id> [arguments of the game ...]
#
# The overrides hold for this start only, so a game that the player starts keeps its sound. BepInEx needs the
# `winhttp.dll` beside the game, and without `winecoreaudio.drv` there is no device to play on.
set -euo pipefail

game_dir=${1:?name the folder of the game}
app=${2:?name the Steam app id}
shift 2
bottle=${game_dir%%/drive_c/*}
bottle=${bottle##*/}

# With an app id in its environment the game doesn't ask Steam to start it again.
export SteamAppId="$app" SteamGameId="$app"
nohup /Applications/CrossOver.app/Contents/SharedSupport/CrossOver/bin/wine --bottle "$bottle" \
  --dll "winhttp=n,b;winecoreaudio.drv=d" \
  --workdir "$game_dir" "$game_dir/Ardenfall.exe" "$@" >/dev/null 2>&1 &
