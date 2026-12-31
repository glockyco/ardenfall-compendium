#!/usr/bin/env bash
# Generates the files of the contract again, and fails when they differ from the committed ones.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."

dotnet run --project contract/generate -- contract/generated
git diff --exit-code -- contract/generated
