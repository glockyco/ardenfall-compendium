## Why

Agents maintaining the compendium need guides they can clarify without failing tests for changing the wording. The current guide tests led an agent to rewrite instructions around fixed phrases instead of checking whether the guidance led to valid files or whether the underlying guard still worked.

## What Changes

- Use the package scripts and CI workflow as the check index. Keep the fixture, live-data, and local mod verification boundaries in the guide.
- Stop gating on script phrasing, skill names, repeated sentences, decision pair headings, or deployment wording.
- Keep the decision examples and make their source citations Markdown links. Check local links in the agent guides and their linked documents in CI, without reaching external services.
- Keep exercising rule triggers against bad and clean samples. Keep artifact staging tests as the enforcement of the release boundary.
- No game evidence is needed. The change does not affect extraction, entity descriptors, public routes, relationship predicates, or deployment behavior.

## Capabilities

### Modified Capabilities

- `agent-instructions`: Check whether links work rather than asserting on wording, with package scripts and CI owning the check index.
- `subsystem-guidance-examples`: Keep the examples as reviewable guidance and verify their citations as links.

## Impact

Affects contributor guides, repository checks, and CI. It does not change what players see or can do in the compendium.
