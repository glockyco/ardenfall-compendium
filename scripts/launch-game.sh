#!/usr/bin/env bash
# Starts the main game in its CrossOver bottle for an export, in a small window that is then hidden.
# Further arguments go to the game, such as -batchmode. Steam has to be running in the same bottle.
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

log="$ARDENFALL_GAME_DIR/BepInEx/LogOutput.log"
rm -f "$log"
nohup "$wine" --bottle "$bottle" --workdir "$ARDENFALL_GAME_DIR" "$ARDENFALL_GAME_DIR/Ardenfall.exe" \
  -screen-fullscreen 0 -screen-width 640 -screen-height 360 "$@" >/dev/null 2>&1 &

# The window comes back whenever the game loads a scene at startup, so hide it until the menu is ready.
for _ in $(seq 1 240); do
  sleep 0.5
  osascript -e 'tell application "System Events" to set visible of (first process whose name is "Ardenfall.exe") to false' \
    >/dev/null 2>&1 || true
  if grep -q "main menu is ready" "$log" 2>/dev/null; then
    echo "The game is in its main menu and answers on port $HOTREPL_PORT."
    exit 0
  fi
done
echo "The game didn't reach its main menu within two minutes. Read $log." >&2
exit 1
