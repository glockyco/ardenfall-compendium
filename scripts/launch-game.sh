#!/usr/bin/env bash
# Starts the main game in its CrossOver bottle for an export. In batch mode it opens no window and still has
# a graphics device, which the export needs to write the images. Don't add -nographics.
#
# With --window first it opens a small window instead and hides it, because the game draws no screen in batch
# mode. The mod keeps the window at that size against the player's saved fullscreen setting.
#
# Further arguments go to the game. Steam has to be running in the same bottle.
set -euo pipefail

: "${ARDENFALL_GAME_DIR:?set ARDENFALL_GAME_DIR}"
wine=/Applications/CrossOver.app/Contents/SharedSupport/CrossOver/bin/wine
bottle=${ARDENFALL_GAME_DIR%%/drive_c/*}
bottle=${bottle##*/}

# With an app id in its environment the game doesn't ask Steam to start it again. A game that Steam starts
# gets Steam's environment, and a HOTREPL_PORT in there wins over the deployed configuration.
export SteamAppId=1154960 SteamGameId=1154960
export HOTREPL_PORT=${HOTREPL_PORT:-18590}

if lsof -nP -iTCP:"$HOTREPL_PORT" -sTCP:LISTEN >/dev/null 2>&1; then
  echo "Port $HOTREPL_PORT is in use. Set another HOTREPL_PORT and HOTREPL_URL in .env." >&2
  exit 1
fi

display=(-batchmode)
if [ "${1:-}" = --window ]; then
  shift
  display=(-screen-fullscreen 0 -screen-width 1280 -screen-height 720)
fi

log="$ARDENFALL_GAME_DIR/BepInEx/LogOutput.log"
rm -f "$log"
nohup "$wine" --bottle "$bottle" --workdir "$ARDENFALL_GAME_DIR" "$ARDENFALL_GAME_DIR/Ardenfall.exe" \
  "${display[@]}" "$@" >/dev/null 2>&1 &

for _ in $(seq 1 240); do
  sleep 0.5
  if [ "${display[0]}" != -batchmode ]; then
    # The window comes back whenever the game loads a scene at startup.
    osascript -e 'tell application "System Events" to set visible of (first process whose name is "Ardenfall.exe") to false' \
      >/dev/null 2>&1 || true
  fi
  if grep -q "main menu is ready" "$log" 2>/dev/null; then
    echo "The game is in its main menu and answers on port $HOTREPL_PORT."
    exit 0
  fi
  if grep -q "\[readiness\] not ready" "$log" 2>/dev/null; then
    echo "The game runs, but the mod can't export from it. Failed checks:" >&2
    grep "\[readiness\] not ready" "$log" | sed 's/.*\[readiness\] not ready for an export, /  /' | tr -d '\r' >&2
    exit 1
  fi
done
echo "The game didn't reach its main menu within two minutes. Read $log." >&2
exit 1
