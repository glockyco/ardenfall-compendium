// Looks in the public site for whatever only the unreleased game has: names, pages and pictures that its
// documents hold and the documents of the public site don't.
//
//   bun run --cwd site leaks <documents of the beta> [build]
import { readdir, readFile } from "node:fs/promises";
import { join, relative } from "node:path";
import { START_SPOT } from "../../pipeline/src/publish/at-place.ts";
import { ACCEPTED_BUILD } from "../../pipeline/src/snapshot/identity.ts";
import { pages } from "../src/lib/site.ts";
import { releaseOf } from "./release.ts";

const site = join(import.meta.dirname, "..");

async function textsIn(folder: string, endings: string[]) {
  const files = await readdir(folder, { recursive: true, withFileTypes: true });
  return Promise.all(
    files
      .filter((file) => file.isFile() && endings.some((ending) => file.name.endsWith(ending)))
      .map(async (file) => {
        const path = join(file.parentPath, file.name);
        return { path: `/${relative(folder, path)}`, text: await readFile(path, "utf8") };
      }),
  );
}

/** The folders of documents that have pages of their own. The beta has something in each. */
const kinds = ["items", "places", "people", "creatures", "spells", "factions", "quests"];
/** The keys of a document that hold what the game calls something. */
const naming = /^(?:name|quest|merchant|who|factions|groups|region|alsoCalled|title)$/;

/** The names, the addresses and the pictures in a folder of documents. */
async function traces(documents: string) {
  const names = new Set<string>();
  const addresses = new Set<string>();
  const pictures = new Set<string>();
  const visit = (value: unknown, key: string): void => {
    // The headings by which we sort the words and the enchantments are our own.
    if (key === "group") return;
    if (Array.isArray(value)) value.forEach((each) => visit(each, key));
    else if (value && typeof value === "object")
      for (const [inner, each] of Object.entries(value)) visit(each, inner);
    else if (typeof value !== "string" || !value) return;
    else if (naming.test(key)) names.add(value);
    else if (/sha256$/i.test(key)) pictures.add(value.slice(0, 20));
  };
  // Every document counts, so a new kind can't be forgotten here.
  for (const { path, text } of await textsIn(documents, [".json"])) {
    visit(JSON.parse(text), "");
    if (kinds.includes(path.split("/")[1]!)) addresses.add(path.replace(/\.json$/, ""));
  }
  return { names, addresses, pictures };
}

/** Text as a reader sees it, without the signs that HTML and JSON put in place of others. */
const plain = (text: string) =>
  text.replaceAll("&amp;", "&").replaceAll("&#39;", "'").replaceAll("&quot;", '"').replaceAll("\\u003C", "<"); // prettier-ignore
/** Our own words for a spot, which tell nothing: `Southwest of Westford` names only Westford. */
const starts = new Set<string>(Object.values(START_SPOT));
const placeIn = (name: string) =>
  name.replace(
    /^(?:Near|(?:Floating island )?(?:(?:north|south)(?:east|west)?|east|west) of) (?:the )?/i,
    "",
  );
const isWord = (letter: string | undefined) => letter !== undefined && /[\p{L}\d]/u.test(letter);
function holds(text: string, name: string): boolean {
  for (let at = text.indexOf(name); at >= 0; at = text.indexOf(name, at + 1))
    if (!isWord(text[at - 1]) && !isWord(text[at + name.length])) return true;
  return false;
}

/**
 * Names of the beta that our own text uses as ordinary words. The documents of the Demo don't hold them. A person has
 * to read each place where one stands before it comes into this list.
 */
const ordinary = [
  "Healing", // The title of a topic of the rules.
  "Merchant", // What the card of a village calls somebody who sells.
  "Trapdoor", // What the way down in the Underground Preservium is.
];

/** Every trace of the beta in a build. `words` are the names that our own text may use. */
export async function leaks(
  build: string,
  beta: string,
  shown: string,
  words: readonly string[],
): Promise<string[]> {
  const release = releaseOf(beta);
  if (release.audience !== "protected")
    throw new Error(`${beta} holds the documents of a public site, so it can't show a leak`);
  if (release.build !== ACCEPTED_BUILD)
    throw new Error(`${beta} comes from another build of the beta than the accepted one`);
  const [theirs, ours] = await Promise.all([traces(beta), traces(shown)]);
  for (const kind of kinds)
    if (![...theirs.addresses].some((address) => address.startsWith(`/${kind}/`)))
      throw new Error(
        `${beta} has no ${kind}, so a leak of one would go unseen. Publish it again.`,
      );
  for (const page of pages) ours.addresses.add(page);
  // Only what the public documents say is public. Our own text could name something from the beta by mistake.
  const known = plain((await textsIn(shown, [".json"])).map(({ text }) => text).join("\n"));
  const only = [...theirs.names].filter(
    (name) => !starts.has(name) && !holds(known, placeIn(name)),
  );
  const links = new RegExp(`/(?:${kinds.join("|")})/[a-z0-9-]+`, "g");
  const found: string[] = [];
  for (const path of (await readdir(build, { recursive: true })).map((file) => `/${file}`)) {
    for (const picture of theirs.pictures)
      if (!ours.pictures.has(picture) && path.includes(picture)) found.push(`${path} is a picture`);
    const page = path.replace(/^\/(?:photos|previews)/, "").replace(/(?:\.html|\.jpg|\/(?:all\.html|[\w-]+\.(?:avif|webm|mp4)))$/, ""); // prettier-ignore
    if (theirs.addresses.has(page) && !ours.addresses.has(page))
      found.push(`${path} is about something that only the beta has`);
  }
  for (const { path, text } of await textsIn(build, [".html", ".js", ".json", ".css", ".xml"])) {
    // prettier-ignore
    const said = plain(text);
    // A name of one plain word, such as "Water", can be part of a program.
    const names = path.endsWith(".js") ? only.filter((name) => name.includes(" ")) : only;
    for (const name of names) if (holds(said, name)) found.push(`${path} names ${name}`);
    for (const [link] of said.matchAll(links))
      if (theirs.addresses.has(link) && !ours.addresses.has(link))
        found.push(`${path} leads to ${link}`);
  }
  const isUsed = (word: string) => found.some((trace) => trace.endsWith(` names ${word}`));
  return [
    ...new Set(found.filter((trace) => !words.some((word) => trace.endsWith(` names ${word}`)))),
    ...words.filter((word) => !isUsed(word)).map((word) => `leaks.ts allows ${word}, which nothing uses`), // prettier-ignore
  ];
}

if (import.meta.main) {
  const [beta, build = join(site, "build")] = process.argv.slice(2);
  if (!beta) throw new Error("usage: leaks <documents of the beta> [build]");
  const found = await leaks(build, beta, join(site, "demo"), ordinary);
  if (found.length > 0) {
    console.error(found.slice(0, 40).join("\n"));
    console.error(`${found.length} traces of the beta`);
    process.exit(1);
  }
  console.warn("The build names and shows nothing that only the beta has.");
}
