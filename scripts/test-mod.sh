#!/usr/bin/env bash
# Tests the mod. It compiles against the files of the game, which only a computer with the game has.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."

if [ ! -f mod/libs/Assembly-CSharp.dll ]; then
  echo "NOT TESTED: the mod, because mod/libs holds no files of the game." >&2
  exit 0
fi
dotnet test mod-tests/ArdenfallCompendium.Tests.csproj --nologo -v q
