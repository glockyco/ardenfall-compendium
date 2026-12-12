## MODIFIED Requirements

### Requirement: Pipeline and site guidance show a generated read-model cutover pair

The subsystem guides MUST contain one wrong example and one right example for a generated presentation or read-model cutover. The wrong example MUST leave the old public path or duplicate producer in place. The right example MUST remove the old public path and name the current producer. The pair MUST link to source files in the repository.

#### Scenario: A maintainer checks the read-model cutover example

- **WHEN** a maintainer reads the generated read-model guidance
- **THEN** the guide contains both wrong and right versions of the same cutover
- **AND** the right version shows the old public path removed
- **AND** the pair links to the current producer and consumer

#### Scenario: A guide contains only a sketch

- **WHEN** a read-model example links to neither a producer nor a consumer
- **THEN** review identifies that the example does not show where the contract lives

### Requirement: Site guidance shows component intake as a consumed shared component

The site guide MUST contain one wrong example and one right example for taking a new component into the site. The wrong example MUST add repeated route-local markup or an untyped visual shortcut. The right example MUST show a consumed component with typed props, token-backed styling, and accessibility notes. The pair MUST link to a real component and route file.

#### Scenario: A maintainer checks the component-intake example

- **WHEN** a maintainer reads the component-intake guidance
- **THEN** the guide contains paired wrong and right versions
- **AND** the right version shows a component used by a route
- **AND** the pair links to the component and the route that consumes it

#### Scenario: A component example is not consumed

- **WHEN** the right component example has no route consumer or file citation
- **THEN** review identifies that the example does not show a component used by a route

### Requirement: Guidance automation checks only objective integrity

The guidance integrity check MUST validate local Markdown links. It MUST NOT require specific headings, prose, or example phrasing. Review MUST check examples against their cited owners.

#### Scenario: A cited owner moves or is removed

- **WHEN** an example links to a repository path that does not exist
- **THEN** the link check fails and names the missing destination

#### Scenario: An example preserves required keywords but teaches the wrong behavior

- **WHEN** an example links to an existing owner but contradicts its implementation
- **THEN** a passing link check does not make the example valid
- **AND** direct review against the linked owner is required
