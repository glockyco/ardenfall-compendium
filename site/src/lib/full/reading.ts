/** So many letters of a text fit into a row of a list. */
const LONGEST = 110;
const plain = (text: string) => text.toLowerCase().replace(/[^\p{L}\d]+/gu, " ").trim(); // prettier-ignore

/**
 * How a book or a letter begins, without its title and the headings before the first sentence, so that a reader of a
 * list gets a taste of it. A poem has no sentences, so its first lines stand for it. Empty when only the title is left.
 */
export function beginningOf(name: string, pages: readonly string[]): string {
  const title = plain(name);
  const lines = pages
    .flatMap((page) => page.split("\n"))
    // The game marks slanted words with stars, and some titles run into the first sentence.
    .map((line) =>
      line
        .replace(/[*_]/g, "")
        .replace(
          new RegExp(`^${name.replace(/[^\p{L}\d]+/gu, "[^\\p{L}\\d]+")}(?=\\p{Lu}\\p{L})`, "iu"),
          "",
        )
        .trim(),
    ) // prettier-ignore
    .filter((line) => line !== "" && !(plain(line).includes(title) && line.length < 90));
  const first = lines.findIndex((line) => line.length > 60 || (line.length > 25 && /[.,!?]$/.test(line))); // prettier-ignore
  const isPoem = lines.length > 2 && lines.slice(0, 3).every((line) => line.length < 60 && /\s\S+\s/.test(line) && !/:/.test(line)); // prettier-ignore
  const text = isPoem ? lines.slice(0, 3).join(" / ") : (lines[first] ?? lines.join(" / "));
  const told = text.replaceAll('"', "'");
  if (told.length <= LONGEST) return told;
  const sentence = /^.{25,}?[.!?](?=\s)/u.exec(told)?.[0];
  if (sentence && sentence.length <= LONGEST) return sentence;
  return `${told.slice(0, LONGEST).replace(/[^\p{L}\d]*\s\S*$/u, "")} ...`;
}

/** A shorter line is one of a poem, a list or an address, and stays with the lines around it. */
const LINE = 70;
/** The paragraphs of a page with plain quotes. The game only breaks the line between two of them. */
export function paragraphsOf(page: string): string[] {
  const found: string[][] = [];
  let isOpen = false;
  const plainly = page.replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"');
  for (const line of plainly.split("\n").map((each) => each.trim())) {
    const isShort = line.length < LINE;
    if (line !== "" && isShort && isOpen) found.at(-1)!.push(line);
    else if (line !== "") found.push([line]);
    isOpen = line !== "" && isShort;
  }
  return found.map((lines) => lines.join("\n"));
}

/** Who wrote a book, as the lines below its title say it. */
function authorOf(pages: readonly string[]): string | null {
  const lines = pages.join("\n").split("\n").slice(0, 6).map((line) => line.trim()); // prettier-ignore
  const after = lines.indexOf("by");
  if (after >= 0) return lines[after + 1] ?? null;
  return lines.flatMap((line) => /(?:^Memoirs of|, by) (.+?)\.?$/.exec(line)?.[1] ?? [])[0] ?? null;
}
interface Read {
  name: string;
  pages: readonly string[];
}
/** Whether two books belong together: one author, or one that is about the other, such as a commentary on a report. */
export function isRelated(a: Read, b: Read): boolean {
  const author = authorOf(a.pages);
  if (author !== null && author === authorOf(b.pages)) return true;
  const [some, others] = [a, b].map(({ name }) => new Set(plain(name).split(" "))) as [Set<string>, Set<string>]; // prettier-ignore
  return (
    Math.min(some.size, others.size) > 3 && (some.isSubsetOf(others) || others.isSubsetOf(some))
  );
}
