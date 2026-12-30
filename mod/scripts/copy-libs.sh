#!/usr/bin/env bash
# Copies game DLLs and the HotRepl.Core compile reference into mod/libs/, or into another folder.
# Usage: copy-libs.sh [ardenfall-managed-dir] [hotrepl-core-output-dir] [destination]
set -euo pipefail

SRC=${1:-"$HOME/Library/Application Support/CrossOver/Bottles/Steam/drive_c/Program Files (x86)/Steam/steamapps/common/Ardenfall/Ardenfall_Data/Managed"}
HOTREPL_OUT=${2:-"$HOME/Projects/HotRepl/src/HotRepl.Core/bin/Debug/netstandard2.1"}
DEST=${3:-"$(dirname "$0")/../libs"}

required_managed_dlls=(
  Assembly-CSharp.dll
  UnityEngine.dll
  UnityEngine.CoreModule.dll
  UnityEngine.IMGUIModule.dll
  UnityEngine.ImageConversionModule.dll
  UnityEngine.PhysicsModule.dll
  UnityEngine.ParticleSystemModule.dll
  UnityEngine.UIModule.dll
  UnityEngine.UI.dll
  # The pictures set up a camera, keep people moving and mute the game.
  UnityEngine.AnimationModule.dll
  UnityEngine.AudioModule.dll
  UnityEngine.ScreenCaptureModule.dll
  Unity.RenderPipelines.Core.Runtime.dll
  Unity.RenderPipelines.Universal.Runtime.dll
  Sirenix.OdinInspector.Attributes.dll
  Sirenix.Serialization.dll
  Sirenix.Serialization.Config.dll
  FlowCanvas.dll
  NodeCanvas.dll
  ParadoxNotion.dll
  # The game loads its own copy, and a method that only a newer version has fails at run time.
  Newtonsoft.Json.dll
  # ItemSpawner derives from MonoBehaviourGizmos, which lives here.
  ALINE.dll
)

# What draws the trees, of which each game has its own version, under its own name. And how the eyes get used to the
# light, which the Demo doesn't have.
for dll in "$SRC"/GPUInstancer*.dll "$SRC"/OccaSoftware.AutoExposure.Runtime.dll; do
  [[ ! -e "$dll" ]] || required_managed_dlls+=("$(basename "$dll")")
done

missing=0
for dll in "${required_managed_dlls[@]}"; do
  if [[ ! -f "$SRC/$dll" ]]; then
    printf 'missing Ardenfall managed DLL: %s\n' "$SRC/$dll" >&2
    missing=1
  fi
done

if [[ ! -f "$HOTREPL_OUT/HotRepl.Core.dll" ]]; then
  printf 'missing HotRepl.Core.dll: %s\n' "$HOTREPL_OUT/HotRepl.Core.dll" >&2
  missing=1
fi


if [[ "$missing" -ne 0 ]]; then
  exit 1
fi

mkdir -p "$DEST"
for dll in "${required_managed_dlls[@]}"; do
  cp "$SRC/$dll" "$DEST/$dll"
done
cp "$HOTREPL_OUT/HotRepl.Core.dll" "$DEST/HotRepl.Core.dll"

copied=0
for dll in "$DEST"/*.dll; do
  [[ -e "$dll" ]] || continue
  copied=$((copied + 1))
done
printf 'copied %s dlls to %s\n' "$copied" "$DEST"
