---
name: no-verify-commit
description: Prevent commits and pushes that bypass repository hooks.
condition: ['(?i)\bgit\b[\s\S]*\b(?:commit|push)\b[\s\S]*--no-verify\b']
globs: ["**/*"]
scope: "tool"
interruptMode: always
---

Run the commit or push with hooks enabled, and fix the hook failure instead of adding `--no-verify`.
Git hooks enforce repository checks that would otherwise be skipped, and the tests of the mod run nowhere else.
