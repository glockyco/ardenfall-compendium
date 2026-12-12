# agent-instructions Specification

## Purpose

Defines the home of each kind of instruction to an agent. Defines which instructions a test enforces. Defines the treatment of an instruction that decays or appears twice.

## Requirements

### Requirement: One home per kind of statement

Each instruction SHALL have one home selected by its kind. A requirement SHALL NOT appear in two homes because copies drift apart and `omp` can drop an always-apply duplicate of loaded context, losing its sticky copy.

#### Scenario: A requirement appears twice

- **WHEN** a hard repository requirement is copied into the planning context
- **THEN** review keeps the requirement in `.omp/RULES.md` and replaces the copy with a pointer to repository guidance

### Requirement: Repository requirements remain sticky

`.omp/RULES.md` SHALL hold hard repository requirements so they stay in force through a long session.

#### Scenario: A session needs a repository requirement

- WHEN an agent works through a long session
- THEN hard repository requirements remain in the sticky `.omp/RULES.md` file

### Requirement: Orientation lives in repository guidance

`AGENTS.md` and subsystem guides SHALL hold orientation and the definition of verified work. Package manifests SHALL identify callable check scripts and the CI workflow SHALL identify which checks run. Guidance SHALL direct agents to those sources rather than duplicate the check inventory.

#### Scenario: An agent needs repository orientation

- **WHEN** an agent plans verification
- **THEN** repository guidance explains when fixture checks suffice, when live verification is required, and why mod tests run locally
- **AND** the agent can find check commands and their CI coverage in the package manifests and workflow

### Requirement: Working style lives in user rules

User-level rules SHALL hold working style that applies to every repository.

#### Scenario: Working style applies across repositories

- WHEN an instruction defines working style
- THEN its home is the user-level rules

### Requirement: Planning context points to repository guidance

`openspec/config.yaml` SHALL hold planning-time artifact rules and a pointer to `AGENTS.md`.

#### Scenario: A planning artifact needs repository context

- **WHEN** an agent reads the planning context of a change
- **THEN** the agent receives the planning-time artifact rules and a pointer to `AGENTS.md`
- **AND** the agent receives no second copy of a requirement from `.omp/RULES.md`

### Requirement: A rule catches a named anti-pattern in the tool arguments

An anti-pattern that already cost a cycle becomes a rule. The rule matches the tool arguments that introduce the anti-pattern.

A rule MUST interrupt only when the work wastes a cycle or disables a guard. Every other rule reports and does not interrupt. A rule that fires often on correct work teaches an agent to ignore the mechanism.

#### Scenario: A commit bypasses the hooks

- **WHEN** a tool call runs a commit with `--no-verify`
- **THEN** the rule interrupts before the call runs

#### Scenario: A test asserts on source text

- **WHEN** a tool call writes a test or a smoke that reads a `.svelte`, `.ts`, or config file and asserts on its content
- **THEN** the rule interrupts and names the behaviour that the assertion must judge
- **AND** the rule permits a check on source when the check states that it tests a policy about code

#### Scenario: A column supplies a value that no export measured

- **WHEN** a tool call adds a `NOT NULL DEFAULT` column under `pipeline/src/sql/`
- **THEN** the rule interrupts, because a defaulted provenance or reference states an unmeasured fact

#### Scenario: Work reintroduces a retired contract

- **WHEN** a tool call reintroduces a name that this repository removed, such as a legacy route table or the `Unnamed character` placeholder
- **THEN** the rule reports and names the change that removed the name

### Requirement: An instruction states the decision that it settles

An instruction earns its place in two ways. The instruction changes a decision, and a reader can check the outcome. An instruction that every reader already believes MUST NOT enter the guidance. Nobody can check such an instruction, and it takes the place of one that a reader can check.

#### Scenario: A complete fix and a partial fix are both available

- **WHEN** work can take a complete fix or a smaller compromise
- **THEN** the instructions require the complete fix, whatever its size
- **AND** the instructions require a recorded change instead of the compromise when the complete fix cannot land and pass verification

#### Scenario: Work finds a nearby defect of the same class

- **WHEN** work in a file reveals another defect of the class under repair
- **THEN** the instructions require a fix or a record for that defect
- **AND** the instructions require a search for further instances before the commit

### Requirement: Guide links resolve locally

The repository SHALL check local Markdown links in the root and subsystem agent guides, agent rules, and the current documentation they link to. The check SHALL run offline in CI and be available through a package script.

#### Scenario: An agent follows a link to a missing source or heading

- **WHEN** a checked document links to a local file or heading that does not exist
- **THEN** the check fails and reports the source document and missing destination

#### Scenario: An agent reads guidance with an external link or example command

- **WHEN** guidance contains an external URL, a skill URI, or a path shown as code instead of a link
- **THEN** the check makes no network request and does not require that reference to resolve locally
