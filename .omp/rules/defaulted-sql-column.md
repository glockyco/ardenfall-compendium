---
name: defaulted-sql-column
description: Interrupt defaulted SQL columns that invent unmeasured values.
condition: ['(?i)\bNOT\s+NULL\s+DEFAULT\b']
globs: ["pipeline/src/sql/**/*.{ts,sql}"]
scope: "tool"
interruptMode: always
---

Measure a value before you add a `NOT NULL DEFAULT` column.
Store measured provenance or reference data, and fail when it is missing instead of inventing a default.
An invented default hides missing extraction data.
