// Prints each sentence pattern of a finished site once, for someone who reads it before a release. Names, numbers and
// what stands in quotation marks are left open, so 800 rows about 800 chests are one pattern.
//
//   bun run --cwd site patterns <build> [earlier build]
//
// With an earlier build, it prints only the patterns that this one didn't have.
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { patternOf, textsOf } from "./texts.ts";

interface Pattern {
  readonly pages: Set<string>;
  /** The first text that has it, with its page. */
  readonly example: string;
}

async function patternsIn(build: string): Promise<Map<string, Pattern>> {
  const found = new Map<string, Pattern>();
  const files = await readdir(build, { recursive: true });
  for (const file of files.filter((path) => path.endsWith(".html")).sort()) {
    const page = `/${file.replace(/(?:(?:^|\/)index)?\.html$/, "")}`;
    for (const { text } of textsOf(await readFile(join(build, file), "utf8"))) {
      const pattern = patternOf(text);
      // A name or a number alone is no sentence.
      if (!/\p{Ll}{2}.* /u.test(pattern)) continue;
      const known = found.get(pattern);
      if (known === undefined)
        found.set(pattern, { pages: new Set([page]), example: `${page}  ${text}` });
      else known.pages.add(page);
    }
  }
  return found;
}

const [build, earlier, ...rest] = Bun.argv.slice(2);
if (!build || rest.length > 0) throw new Error("usage: patterns <build> [earlier build]");
const known = earlier === undefined ? null : await patternsIn(earlier);
const all = [...(await patternsIn(build))].filter(([pattern]) => known?.has(pattern) !== true);
for (const [pattern, { pages, example }] of all.sort((a, b) => b[1].pages.size - a[1].pages.size))
  process.stdout.write(`${pages.size}\t${pattern}\n\t${example}\n`);
process.stdout.write(`${all.length} ${known === null ? "" : "new "}patterns\n`);
