#!/usr/bin/env bash
# Copies the DLLs of the installed Demo into mod/libs-demo/, for compiling only.
# Usage: scripts/with-env.sh mod/demo/copy-libs.sh
set -euo pipefail

: "${ARDENFALL_GAME_DIR:?set ARDENFALL_GAME_DIR}" "${HOTREPL_CORE_OUT:?}" "${HOTREPL_BEPINEX_OUT:?}"
here="$(cd "$(dirname "$0")" && pwd)"
managed="${ARDENFALL_DEMO_DIR:-$(dirname "$ARDENFALL_GAME_DIR")/Ardenfall Demo}/Ardenfall_Data/Managed"

# The Demo has no Newtonsoft.Json of its own and loads the one that HotRepl brings.
sources="$(mktemp -d)"
trap 'rm -rf "$sources"' EXIT
cp "$managed"/*.dll "$sources"
cp "$HOTREPL_BEPINEX_OUT/Newtonsoft.Json.dll" "$sources"
"$here/../scripts/copy-libs.sh" "$sources" "$HOTREPL_CORE_OUT" "$here/../libs-demo"
