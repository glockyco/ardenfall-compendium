// Looks in the public site for whatever only the closed beta has: names, pages and pictures that its
// documents hold and the documents of the public site don't.
//
//   bun run --cwd site leaks <documents of the beta> [build]
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { releaseOf } from "./release.ts";

const site = join(import.meta.dirname, "..");

async function textsIn(folder: string, endings: string[]) {
  const files = await readdir(folder, { recursive: true, withFileTypes: true });
  return Promise.all(
    files
      .filter((file) => file.isFile() && endings.some((ending) => file.name.endsWith(ending)))
      .map(async (file) => {
        const path = join(file.parentPath, file.name);
        return { path: path.slice(folder.length), text: await readFile(path, "utf8") };
      }),
  );
}

/** The names, the quests, the addresses and the pictures in a folder of documents. */
async function traces(documents: string) {
  const names = new Set<string>();
  const addresses = new Set<string>();
  const pictures = new Set<string>();
  const visit = (value: unknown, kind: string): void => {
    if (Array.isArray(value)) return value.forEach((each) => visit(each, kind));
    if (!value || typeof value !== "object") return;
    for (const [key, each] of Object.entries(value)) {
      if (typeof each !== "string") visit(each, kind);
      else if (/^(?:name|quest|merchant|who)$/.test(key)) names.add(each);
      else if (/sha256$/i.test(key)) pictures.add(each.slice(0, 20));
    }
  };
  for (const kind of ["items", "places", "people", "creatures", "spells"])
    for (const { path, text } of await textsIn(join(documents, kind), [".json"])) {
      visit(JSON.parse(text), kind);
      addresses.add(`/${kind}${path.replace(/\.json$/, "")}`);
    }
  for (const { text } of await textsIn(documents, ["places.json"])) visit(JSON.parse(text), "");
  return { names, addresses, pictures };
}

/** Text as a reader sees it, without the signs that HTML and JSON put in place of others. */
const plain = (text: string) =>
  text.replaceAll("&amp;", "&").replaceAll("&#39;", "'").replaceAll("&quot;", '"').replaceAll("\\u003C", "<"); // prettier-ignore
const isWord = (letter: string | undefined) => letter !== undefined && /[\p{L}\d]/u.test(letter);
function holds(text: string, name: string): boolean {
  for (let at = text.indexOf(name); at >= 0; at = text.indexOf(name, at + 1))
    if (!isWord(text[at - 1]) && !isWord(text[at + name.length])) return true;
  return false;
}

export async function leaks(build: string, beta: string, shown: string): Promise<string[]> {
  if (releaseOf(beta).audience !== "protected")
    throw new Error(`${beta} holds the documents of a public site, so it can't show a leak`);
  const [theirs, ours] = await Promise.all([traces(beta), traces(shown)]);
  // Whatever the public documents, home or the guide say is public.
  const source = (await textsIn(join(site, "src"), [".ts", ".svelte"])).filter(({ path }) =>
    /^\/(?:lib\/guide|lib\/site\.ts|routes\/\(public\))/.test(path),
  );
  const known = plain(
    [...(await textsIn(shown, [".json"])), ...source].map(({ text }) => text).join("\n"),
  );
  const only = [...theirs.names].filter((name) => !holds(known, name));
  const found: string[] = [];
  for (const path of (await readdir(build, { recursive: true })).map((file) => `/${file}`)) {
    for (const picture of theirs.pictures)
      if (!ours.pictures.has(picture) && path.includes(picture)) found.push(`${path} is a picture`);
    const page = path.replace(/^\/photos/, "").replace(/(?:\.html|\/(?:all\.html|__data\.json|[\w-]+\.avif))$/, ""); // prettier-ignore
    if (theirs.addresses.has(page) && !ours.addresses.has(page))
      found.push(`${path} is about something that only the beta has`);
  }
  for (const { path, text } of await textsIn(build, [
    ".html",
    ".js",
    ".json",
    ".css",
    ".xml",
    "_redirects",
  ])) {
    // prettier-ignore
    const said = plain(text);
    // A name of one plain word, such as "Water", can be part of a program.
    const names = path.endsWith(".js") ? only.filter((name) => name.includes(" ")) : only;
    for (const name of names) if (holds(said, name)) found.push(`${path} names ${name}`);
    for (const [link] of said.matchAll(/\/(?:items|places|people|creatures|spells)\/[a-z0-9-]+/g))
      if (theirs.addresses.has(link) && !ours.addresses.has(link))
        found.push(`${path} leads to ${link}`);
  }
  return [...new Set(found)];
}

if (import.meta.main) {
  const [beta, build = join(site, "build")] = process.argv.slice(2);
  if (!beta) throw new Error("usage: leaks <documents of the beta> [build]");
  const found = await leaks(build, beta, join(site, "demo"));
  if (found.length > 0) {
    console.error(found.slice(0, 40).join("\n"));
    console.error(`${found.length} traces of the beta`);
    process.exit(1);
  }
  console.warn("The build names and shows nothing that only the beta has.");
}
