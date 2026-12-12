## Context

`tooling.test.ts` checks several guide phrases and extracts backticked paths from two subsystem guides. The actual rule-trigger cases and staging rejection tests exercise the guards directly.

## Goals / Non-Goals

- Keep CI and the package scripts as the command index. Keep guide-specific verification decisions in the guides.
- Fail on broken local links, including heading links, without network access or built output.
- Do not interpret skill URIs, command snippets, example headings, or prose as contracts. Do not audit historical change records.

## Decisions

- Use `remark-cli` with `remark-validate-links` as pinned Bun development dependencies. The checker parses Markdown links and reference definitions and understands cross-document headings. The CLI makes diagnostics fail the check. It requires no network after dependency installation.
- Check the tracked Markdown files used as current guidance, including root and subsystem guides, `.omp` rules and skills, and the README. Use Git to select the inputs rather than maintaining a second file list. Leave OpenSpec change records to their dedicated check.
- Turn example citations into relative Markdown links. Leave illustrative and generated paths as code rather than teaching the checker exceptions for them.
- Run the same package script locally and in the unconditional CI lint job so Markdown-only changes cannot skip it.

## Risks / Trade-offs

Local checking does not detect dead external URLs or decide whether an example correctly explains its source. Verify the latter in review. Changes to check commands no longer require a guide edit unless they change a verification decision.
