## ADDED Requirements

### Requirement: Guide links resolve locally

The repository SHALL check local Markdown links in the root and subsystem agent guides, agent rules, and the current documentation they link to. The check SHALL run offline in CI and be available through a package script.

#### Scenario: An agent follows a link to a missing source or heading

- **WHEN** a checked document links to a local file or heading that does not exist
- **THEN** the check fails and reports the source document and missing destination

#### Scenario: An agent reads guidance with an external link or example command

- **WHEN** guidance contains an external URL, a skill URI, or a path shown as code instead of a link
- **THEN** the check makes no network request and does not require that reference to resolve locally

## MODIFIED Requirements

### Requirement: One home per kind of statement

Each instruction SHALL have one home selected by its kind. A requirement SHALL NOT appear in two homes because copies drift apart and `omp` can drop an always-apply duplicate of loaded context, losing its sticky copy.

#### Scenario: A requirement appears twice

- **WHEN** a hard repository requirement is copied into the planning context
- **THEN** review keeps the requirement in `.omp/RULES.md` and replaces the copy with a pointer to repository guidance

### Requirement: Orientation lives in repository guidance

`AGENTS.md` and subsystem guides SHALL hold orientation and the definition of verified work. Package manifests SHALL identify callable check scripts and the CI workflow SHALL identify which checks run. Guidance SHALL direct agents to those sources rather than duplicate the check inventory.

#### Scenario: An agent needs repository orientation

- **WHEN** an agent plans verification
- **THEN** repository guidance explains when fixture checks suffice, when live verification is required, and why mod tests run locally
- **AND** the agent can find check commands and their CI coverage in the package manifests and workflow

## REMOVED Requirements

### Requirement: A test compares a written command against the command it names

**Reason:** The test pins check phrasing and relies on a hard-coded list of externally supplied skills rather than testing their behavior.

**Migration:** Read package manifests and CI for check names. Use the local link check for navigable repository references.
