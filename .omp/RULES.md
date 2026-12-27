# Sticky repository rules

[AGENTS.md](../AGENTS.md) covers setup, commands and approvals. These rules hold in every change.

- Commit with the hooks. Never use `--no-verify`. Fix what a hook reports. (`lefthook.yml` defines the hooks, and the rule `no-verify-commit` stops a command that skips them.)
- Change the source and regenerate. Never edit generated files, such as `contract/generated`, or built and deployed output by hand.
- Fail when data is missing. Report a diagnostic or stop the run, and never publish a stand-in value such as zero, an empty list or "absent" that the game didn't give. A false fact on a page is worse than a missing one.
- Make required data a required parameter. An optional input or a default value switches its check off without anyone noticing.
- Test behavior, not source text. Assert on a function's result, a built page or a running process. A test that searches a `.svelte`, `.ts` or configuration file passes while the page renders nothing. (The rule `source-text-test` stops most of these when they are written.)
- Write a test only for a fault that would harm someone: a wrong fact, a page or control that doesn't work, a leak from the beta, lost work. Name that harm first. If nobody would notice the fault, or another test or a type already catches it, write no test. A test has to fail for its fault, stay green when the code changes but the behavior doesn't, and never depend on how fast the computer is.
- When a test fails without a fault in the product, ask whether it should exist before you repair it. Delete it if it protects nothing, rather than making it cleverer.
- Pick what a test or smoke looks at by its state, such as "an item without an icon", never by the id or name of a row. The check has to hold for the next export too, where the row may be gone.
- Before you call a visible change done, open it in a browser at phone and desktop width. Prerendered HTML hides errors that appear once the page's script runs.
- Put temporary files into a folder of your own from `mktemp -d`, never under a short name directly in `/tmp`, and delete nothing there that you didn't create. Several agents work on this machine at once.
