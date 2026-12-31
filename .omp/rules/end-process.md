---
name: end-process
description: Interrupt commands that end processes by name or from a computed list.
condition: '(?:^|[;&|(\n]\s*|\b(?:sudo|exec|then|do|xargs(?:\s+-\S+)*)\s+)(?:pkill|killall)\b|\bxargs\b[^\n;|]*\bkill\b|(?:^|[;&|(\n]\s*|\b(?:then|do|sudo)\s+)kill\b(?!\s+-(?:0|l)\b)[^\n;|&]*[$`]'
scope: "tool:bash(*)"
interruptMode: always
---

A computed list once ended the programs and sessions of the person who uses this computer.

End a job of your own through its `proc://` id. For anything else, read what the process is with `ps -o pid,command -p <number>`, and then run `scripts/end-process.sh <number>` with the number written out. It refuses processes that aren't of this project. If it refuses, leave the process alone and report it.
