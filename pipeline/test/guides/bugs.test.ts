import { describe, expect, test } from "bun:test";
import { bugsToTry } from "../../src/guides/bugs.ts";
import { checkTexts } from "../../src/guides/check.ts";
import { publishedSite } from "../publish/support.ts";
import { item } from "../snapshot/support.ts";

// An oar breaks in the game. The site may only say so about a version in which somebody saw it.

const site = publishedSite({ items: [item("oar", { name: "Broken Oar" })] });
const version = site.items.context.loaded.snapshot.build.gameVersion;
interface Told {
  seen?: string;
  played?: string;
  settings?: string;
  help?: string;
  note?: string;
}
const text = ({
  seen = version,
  played = seen,
  settings = "",
  help = "Swim. <!-- C: nothing else helps -->",
  note = "items/broken-oar",
}: Told = {}) =>
  // prettier-ignore
  `# Oars break

<!-- seen: ${seen} -->
<!-- again: watch OarItem -->
<!-- picture: items/broken-oar -->
<!-- search: boat row -->
${settings}

An oar breaks at once. <!-- G: played in ${played} -->

- **Show where** <!-- folded --> It breaks at the mill. <!-- C: Oar.Break -->

## What to do

${help}

## How to see it

Row. <!-- G: played in ${played} -->

## Cause

It is thin. <!-- C: Oar.Break -->

## On other pages

- ${note}: This oar breaks. Swim instead. <!-- G: played in ${played} -->
`;
const check = (source: string, list = "- oars-break") => checkTexts({}, site, { bugs: { "list.md": list, "oars-break.md": source } }); // prettier-ignore

describe("the texts about known bugs", () => {
  test("tell what happens, what helps and what the other pages say", () => {
    const { bugs, problems } = check(text());
    expect(problems).toEqual([]);
    expect(bugs[0]).toMatchObject({
      id: "oars-break",
      secret: { title: "Show where" },
      notes: [{ page: "items/broken-oar", text: "This oar breaks. Swim instead." }],
      fixed: null,
    });
    expect(check(text({ help: "none" })).bugs[0]!.help).toEqual([]);
  });

  test("stop the publication when a page, a part or an entry of the list is missing", () => {
    expect(check(text({ note: "items/golden-oar" })).problems.join()).toContain("items/golden-oar");
    expect(check(text().replace("## Cause", "")).problems.join()).toContain("Cause");
    expect(check(text().replace("<!-- seen", "<!-- was")).problems).not.toEqual([]);
    expect(check(text(), "").problems.join()).toContain("oars-break.md");
    expect(check(text(), "- oars-break\n- nets-tear").problems.join()).toContain("nets-tear.md");
  });

  test("claim a bug only for a version in which somebody saw it", () => {
    expect(check(text({ played: "0.0.1" })).problems.join()).toContain(version);
    expect(check(text({ seen: "99.0" })).problems.join()).toContain("99.0");
    expect(check(text({ seen: "0.0.1" })).problems).toEqual([]);
  });

  test("leave the list one version after the bug was fixed", () => {
    const fixed = (one: string) =>
      check(text({ seen: "0.0.1", settings: `<!-- fixed: ${one} -->` }));
    expect(fixed(version).bugs[0]!.fixed).toBe(version);
    expect(fixed("0.0.2").problems.join()).toContain("remove the file");
  });

  test("name what to try again after an update", () => {
    const files = new Map([["bugs/oars-break.md", text()]]);
    expect(bugsToTry(files, version, [])).toEqual([]);
    expect(bugsToTry(files, "99.0", ["Ardenfall.OarItem"]).join()).toContain("has changed");
    expect(bugsToTry(files, "99.0", ["Ardenfall.NetItem"]).join()).toContain("is the same");
  });
});
