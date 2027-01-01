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

# A game that Steam starts gets Steam's environment, and a HOTREPL_PORT in there wins over the deployed configuration.
export HOTREPL_PORT=${HOTREPL_PORT:-18590}

if lsof -nP -iTCP:"$HOTREPL_PORT" -sTCP:LISTEN >/dev/null 2>&1; then
  echo "Port $HOTREPL_PORT is in use. Set another HOTREPL_PORT and HOTREPL_URL in .env." >&2
  exit 1
fi

display=(-batchmode)
if [ "${1:-}" = --window ]; then
  shift
  # The last argument is no setting of the game. By it, the controller tells this start from a game of the player.
  display=(-screen-fullscreen 0 -screen-width 1280 -screen-height 720 -ardenfall-compendium)
fi

log="$ARDENFALL_GAME_DIR/BepInEx/LogOutput.log"
rm -f "$log"
"$(dirname "${BASH_SOURCE[0]}")/start-game.sh" "$ARDENFALL_GAME_DIR" 1154960 "${display[@]}" "$@"

# On a busy Mac the start took longer than two minutes.
for _ in $(seq 1 720); do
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
echo "The game didn't reach its main menu within six minutes. Read $log." >&2
exit 1
