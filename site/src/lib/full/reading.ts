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
