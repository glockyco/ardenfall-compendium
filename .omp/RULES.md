# Sticky repository rules

[AGENTS.md](../AGENTS.md) covers setup, commands and approvals. These rules hold in every change.

- Commit with the hooks. Never use `--no-verify`. Fix what a hook reports. (`lefthook.yml` defines the hooks, and the rule `no-verify-commit` stops a command that skips them.)
- Change the source and regenerate. Never edit generated files, such as `contract/generated` and `pipeline/dist`, or staged and deployed output by hand.
- Fail when data is missing. Report a diagnostic or stop the run, and never publish a stand-in value such as zero, an empty list or "absent" that the game didn't give. A false fact on a page is worse than a missing one.
- Make required data a required parameter. An optional input or a default value switches its check off without anyone noticing.
- Test behavior, not source text. Assert on a function's result, a built page or a running process. A test that searches a `.svelte`, `.ts` or configuration file passes while the page renders nothing. (The rule `source-text-test` stops most of these when they are written.)
- Pick what a test or smoke looks at by its state, such as "an item without an icon", never by a fixture's id or name. The same check has to run against the fixture and a real export, which share states but not names.
- Before you call a visible change done, open it in a browser with data from a real export. Prerendered HTML hides errors that appear once the page's script runs, and the fixture lacks shapes that real data has.
