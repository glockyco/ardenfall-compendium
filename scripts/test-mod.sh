#!/usr/bin/env bash
# Tests both mods. Each compiles against the files of its game, which only a computer with that game has.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."

test_mod() {
  local game="$1" libraries="$2" project="$3"
  if [ -f "$libraries/Assembly-CSharp.dll" ]; then
    dotnet test "$project" --nologo -v q
  else
    echo "NOT TESTED: the mod for $game, because $libraries holds no files of the game." >&2
  fi
}

test_mod "the main game" mod/libs mod-tests/ArdenfallCompendium.Tests.csproj
test_mod "the Demo" mod/libs-demo mod/demo/tests/ArdenfallCompendium.Demo.Tests.csproj
