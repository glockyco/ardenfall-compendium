#!/usr/bin/env bash
# Ends processes of this project with everything that they started, and refuses all others. Agents work on a computer
# where other programs and sessions run, and a wrong list once closed them.
#
#   scripts/end-process.sh <number ...>
#
# A process belongs to the project when the session that calls this started it, or when it runs in a folder of the
# project. Nothing ends when one of the numbers is refused.
set -euo pipefail

[ $# -gt 0 ] || { echo "usage: end-process.sh <number ...>" >&2; exit 2; }
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && git rev-parse --path-format=absolute --git-common-dir)"
root="${root%/.git}"
parent() { ps -o ppid= -p "$1" 2>/dev/null | tr -d ' '; }

# Everything above this script, up to the session. None of it may end.
above=" "
session=""
for ((at = $$; at > 1; at = $(parent "$at"))); do
  above+="$at "
  case "$(ps -o comm= -p "$at")" in */omp | omp) session="$at" ;; esac
done

belongs() {
  local at folder
  if [ -n "$session" ]; then
    for ((at = $(parent "$1"); at > 1; at = $(parent "$at"))); do [ "$at" = "$session" ] && return 0; done
  fi
  folder="$(/usr/sbin/lsof -a -p "$1" -d cwd -Fn 2>/dev/null | sed -n 's/^n//p')"
  case "$folder/" in "$root/"* | "$HOME/.cache/ardenfall-"*) return 0 ;; esac
  return 1
}
tree() {
  local child
  for child in $(/usr/bin/pgrep -P "$1" || true); do tree "$child"; done
  echo "$1"
}

all=()
for number in "$@"; do
  [[ "$number" =~ ^[0-9]+$ ]] && [ "$number" -gt 1 ] || { echo "$number is no process number. Nothing was ended." >&2; exit 2; }
  ps -p "$number" >/dev/null || { echo "$number has already ended." >&2; continue; }
  [[ "$above" != *" $number "* ]] || { echo "$number runs this script. Nothing was ended." >&2; exit 1; }
  belongs "$number" || { echo "$number isn't of this project: $(ps -o command= -p "$number" | cut -c1-120). Nothing was ended." >&2; exit 1; }
  while read -r one; do all+=("$one"); done < <(tree "$number")
done
[ ${#all[@]} -gt 0 ] || exit 0
ps -o pid=,command= -p "$(IFS=,; echo "${all[*]}")" | cut -c1-140
kill "${all[@]}" 2>/dev/null || true
