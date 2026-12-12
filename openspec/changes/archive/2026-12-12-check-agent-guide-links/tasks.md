## 1. Repository guidance checks

- [x] 1.1 Remove the wording and decision-pair assertions and their unused helpers. Run the tooling and artifact-staging tests to verify that rule triggers and release guards still work.
- [x] 1.2 Point readers to manifests and CI instead of duplicating the check inventory. Preserve fixture and live verification boundaries, the local mod gate, and the decision examples with links to their cited sources.
- [x] 1.3 Add the pinned offline link check to the package scripts and CI. Run it on the guides, then verify a broken local reference in a scratch copy yields a diagnostic and nonzero exit.

## 2. Integration verification

- [x] 2.1 Run the applicable repository checks and validate the OpenSpec change.

## Workflow follow-up

- Publish by pull request and merge only after CI passes. Archive the completed change according to repository practice.
