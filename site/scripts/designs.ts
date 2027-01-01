// Finds a part that looks different on two pages of one kind. Each page looks right by itself, so only a reader who comes
// from one to the other wonders why the creatures of a place are pictures here and a list there.

/** What each design begins with. The first link in the name after it leads to the thing. */
const designs = {
  cards: /<li [^>]*class="card[ "]/,
  rows: /<div class="head[ "]/,
};
const token = new RegExp(`(${Object.values(designs).map(({ source }) => source).join("|")})|<a [^>]*href="/([a-z]+)/[^"#?]+"|</(?:p|h[2-4])>`, "g"); // prettier-ignore

/** Every part whose heading stands on several pages of a kind and that shows the same kind of things in two designs. */
export function mixedDesigns(pages: ReadonlyMap<string, string>): string[] {
  const seen = new Map<string, Map<string, string>>();
  for (const [path, html] of pages) {
    const [folder, own] = path.split("/");
    const main =
      html
        .split("<main")[1]
        ?.split("</main>")[0]
        ?.replace(/<!--.*?-->/gs, "") ?? "";
    if (!own) continue;
    // A region sums up its places, so what it says of each takes a row.
    const page = /<p[^>]*>\s*(?:<span[^>]*>\s*)?Region\b/.test(main) ? "regions" : folder!;
    for (const part of main.split(/(?=<section class="h2)/).slice(1)) {
      const title = /<h2[^>]*>(.*?)<\/h2>/s
        .exec(part)?.[1]
        ?.replace(/<[^>]*>/g, "")
        .trim();
      let design: string | undefined;
      for (const [text, before, thing] of part.matchAll(token)) {
        if (before) design = Object.entries(designs).find(([, start]) => start.test(text))![0];
        else if (!thing) design = undefined;
        else if (design) {
          const key = `${page}: the ${thing} of "${title}"`;
          const shown = seen.get(key) ?? new Map<string, string>();
          if (!shown.has(design)) shown.set(design, path);
          seen.set(key, shown);
          design = undefined;
        }
      }
    }
  }
  return [...seen]
    .filter(([, shown]) => shown.size > 1)
    .map(([key, shown]) => `${key} are ${[...shown].map(([design, path]) => `${design} on ${path}`).join(" and ")}`); // prettier-ignore
}
