#!/usr/bin/env bash
# Publishes the Demo again and fails when a document differs from the one in `site/demo`. Tests with invented rows can't
# show what a change does to the real pages.
#
# When a difference is meant, take the new documents as `.omp/skills/site-release/SKILL.md` describes and commit them
# with the change. Needs ARDENFALL_DEMO_SNAPSHOT and ARDENFALL_DEMO_MAP, which only a computer with an export has.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."

if [ -z "${ARDENFALL_DEMO_SNAPSHOT:-}" ] || [ -z "${ARDENFALL_DEMO_MAP:-}" ]; then
  echo "NOT COMPARED: ARDENFALL_DEMO_SNAPSHOT and ARDENFALL_DEMO_MAP name no export of the Demo. See .env.example." >&2
  exit 0
fi
output="$(mktemp -d)"
trap 'rm -rf "$output"' EXIT
bun run pipeline/src/publish.ts public "$ARDENFALL_DEMO_SNAPSHOT" pipeline/plays pipeline/guides "$ARDENFALL_DEMO_MAP" "$output/demo"
# `take-demo` adds the pictures.
if ! diff -rq -x photos -x images "$output/demo" site/demo; then
  echo "These documents of the Demo are no longer what the pipeline publishes." >&2
  exit 1
fi
