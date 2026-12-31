// Checks a finished site for faults that a reader would meet and that nothing else stops. SvelteKit already stops the
// build when a link of a page leads to no page or to no part of it, or when a picture of a page is missing. It doesn't
// see the addresses that only scripts read, and it doesn't know what the pages have to say.
//
//   bun run --cwd site compare <documents> [build]
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import type {
  CreatureDocument,
  ItemDocument,
  QuestDocument,
} from "../../pipeline/src/publish/document.ts";
import type { CastData } from "../src/lib/full/castlist.ts";
import type { Thing } from "../../pipeline/src/publish/things.ts";
import { type Inside, type MarkRow, slug } from "../src/lib/full/marks.ts";
import type { SearchIndex } from "../src/lib/full/search.ts";
import { guideUrl, reportUrl } from "../src/lib/site.ts";
import { isWithout, tipAt, tipIn, type Tips } from "../src/lib/full/tips.ts";
import { mixedDesigns } from "./designs.ts";
import { drops, pairs } from "./pairs.ts";
import { releaseOf } from "./release.ts";
import { senseless } from "./sense.ts";
import { untold } from "./things.ts";

const site = join(import.meta.dirname, "..");

async function under(folder: string) {
  const files = await readdir(folder, { recursive: true, withFileTypes: true });
  return files
    .filter((file) => file.isFile())
    .map((file) => join(file.parentPath, file.name).slice(folder.length + 1));
}

/** The kinds of documents that have a page each. */
const kinds = ["items", "places", "people", "creatures", "spells", "factions", "quests"];
/** The page of each document. The only faction of a game stands on the page of all factions. */
async function pagesFor(documents: string): Promise<string[]> {
  const pages = await Promise.all(
    kinds.map(async (kind) => {
      const files = (await readdir(join(documents, kind))).filter((file) => file.endsWith(".json"));
      if (kind === "factions" && files.length === 1) return ["factions.html"];
      return files.map((file) => `${kind}/${file.replace(".json", ".html")}`);
    }),
  );
  return pages.flat();
}

/** Every document of a kind. */
async function all<T>(documents: string, kind: string): Promise<T[]> {
  const files = await readdir(join(documents, kind));
  return Promise.all(files.map(async (file) => JSON.parse(await readFile(join(documents, kind, file), "utf8")) as T)); // prettier-ignore
}

/** What a page brings along in the script that starts it. */
function dataOf(html: string): unknown[] {
  const [, data = "[]"] = /^\s*data: (\[.*\]),$/m.exec(html) ?? [];
  // SvelteKit writes it as a program, because JSON can't hold everything.
  const nodes = new Function(`return ${data}`)() as ({ data: unknown } | null)[];
  return nodes.map((node) => node?.data);
}

/** Every address in some data. A picture in several widths has one for each. */
function* addressesIn(value: unknown): Generator<string> {
  if (typeof value === "string") {
    // A book can hold a line that starts with a slash.
    if (/^\/(?:[a-z\d]\S*)?(?:$| \d+w)/.test(value))
      for (const each of value.split(", ")) yield each.replace(/ \d+w$/, "");
  } else if (value && typeof value === "object")
    for (const each of Object.values(value)) yield* addressesIn(each);
}

/** The names by which an address can choose something on the map, on the world and in each interior. */
function markNames(world: readonly MarkRow[], insides: readonly Inside[]) {
  const namesOf = (rows: readonly MarkRow[]) =>
    new Set(rows.map(({ kind, id, name }) => `${kind}/${id ?? slug(name)}`));
  return {
    world: namesOf(world),
    inside: new Map(insides.map(({ address, rows }) => [address, namesOf(rows)])),
  };
}

/** Every page that a quest leads to and that doesn't name the quest. */
async function oneWay(
  files: ReadonlySet<string>,
  load: (path: string) => Promise<string>,
  documents: string,
): Promise<string[]> {
  const found: string[] = [];
  const isDemo = releaseOf(documents).game === "demo";
  for (const path of [...files].filter((each) => /^quests\/[^/]+\.html$/.test(each))) {
    const own = `/${path.slice(0, -5)}`;
    const main = (await load(path)).split("<main")[1]?.split("</main>")[0] ?? "";
    const pages = new Set(
      [...main.matchAll(/href="\/((?:places|people|creatures|items|quests)\/[a-z0-9-]+)[#"]/g)].map(
        ([, page]) => page!,
      ),
    );
    // A written text names other quests in passing, such as one that a player can do first.
    const { guide } = JSON.parse(await readFile(join(documents, `${path.slice(0, -5)}.json`), "utf8")) as QuestDocument; // prettier-ignore
    // The texts of the Demo tell all roles, and the other ones only those that need more words.
    const roles = new Set(isDemo ? guide?.roles.map((role) => role.page) : []);
    for (const page of pages) {
      if (guide !== null && page.startsWith("quests/")) continue;
      // Where the text tells the roles, everything else in it only stands along the way.
      if (roles.size > 0 && !roles.has(page)) continue;
      if (`/${page}` === own || !files.has(`${page}.html`)) continue;
      // Nearly every quest pays money, which would list them all.
      const item = page.startsWith("items/") ? (JSON.parse(await readFile(join(documents, `${page}.json`), "utf8")) as ItemDocument) : null; // prettier-ignore
      if (item?.type === "Money" || (await load(`${page}.html`)).includes(`href="${own}"`))
        continue;
      found.push(`${page}.html doesn't name the quest ${own}, which leads there`);
    }
  }
  return found;
}

/** Every link of a page for which `Tips.svelte` finds no card, although nothing says that it needs none. */
function withoutTip(path: string, html: string, data: ReadonlyMap<string, unknown>): string[] {
  const own = `/${path.replace(/(?:^index)?\.html$/, "")}`;
  return [...html.matchAll(/<a\b[^>]*>/g)].flatMap(([tag]) => {
    const [, href] = /\shref="(\/[^"]*)"/.exec(tag) ?? [];
    if (href === undefined) return [];
    const url = new URL(href.replaceAll("&amp;", "&"), "https://example.org");
    if (url.pathname === own) return [];
    const at = tipAt(url);
    const tips = at && (data.get(at.file.slice(1)) as Tips | undefined);
    return (tips && tipIn(tips, at.part)) || isWithout(url.pathname)
      ? []
      : [`${path} has no card for its link to ${href}`];
  });
}

/** Everything in a build that a reader would stumble over. */
export async function compare(build: string, documents: string): Promise<string[]> {
  const files = new Set(await under(build));
  const load = (path: string) => readFile(join(build, path), "utf8");
  const found = (await pagesFor(documents))
    .filter((page) => !files.has(page))
    .map((page) => `${page} wasn't built`);

  const pages = new Map<string, string>();
  for (const path of files) if (path.endsWith(".html")) pages.set(path, await load(path));
  const json = async (path: string) => JSON.parse(await load(path)) as unknown;
  const data = new Map<string, unknown>();
  for (const [path, html] of pages) data.set(path, dataOf(html));
  for (const path of files) if (path.endsWith(".json")) data.set(path, await json(path));
  // The search holds the parts of a page without the address of the page.
  const { entries } = data.get("search.json") as SearchIndex;
  data.set("search.json", [
    data.get("search.json"),
    entries.flatMap(([url, , , , , others]) => others.flatMap(([, part]) => (url && part ? `${url.replace(/#.*$/, "")}#${part}` : []))), // prettier-ignore
  ]);

  const [first] = (data.get("map.html") as { rows?: MarkRow[] }[]).flatMap((node) => node?.rows ? [node.rows] : []); // prettier-ignore
  const world = [...first!, ...(data.get("map/marks.json") as MarkRow[])];
  const insides = data.get("map/interiors.json") as Inside[];
  const marks = markNames(world, insides);
  const idsOf = new Map(
    [...pages].map(([path, html]) => [path, new Set([...html.matchAll(/\sid="([^"]+)"/g)].map(([, id]) => id!))]), // prettier-ignore
  );
  /** Whether an address leads to a file, to a part that it has and to something that the map can show. */
  function leads(address: string): boolean {
    const { pathname, searchParams, hash } = new URL(address, "https://example.org");
    const path = pathname === "/" ? "index.html" : decodeURIComponent(pathname.slice(1));
    const page = files.has(path) ? path : `${path}.html`;
    if (!files.has(page)) return false;
    if (hash && !idsOf.get(page)?.has(decodeURIComponent(hash.slice(1)))) return false;
    if (page !== "map.html") return true;
    const [item, inside] = [searchParams.get("item"), searchParams.get("inside")];
    if (item !== null && !files.has(`map/items/${item}.json`)) return false;
    const names = inside === null ? marks.world : marks.inside.get(inside);
    const chosen = searchParams.get("mark") ?? searchParams.get("find");
    return names !== undefined && (chosen === null || names.has(chosen));
  }
  const known = new Map<string, boolean>();
  for (const [path, value] of data) {
    // The links that stand on a page itself can ask for something on the map.
    const shown = [...(pages.get(path) ?? "").matchAll(/ href="(\/map\?[^"]*)"/g)].map(([, to]) => to!.replaceAll("&amp;", "&")); // prettier-ignore
    for (const address of new Set([...addressesIn(value), ...shown])) {
      const is = known.get(address) ?? leads(address);
      known.set(address, is);
      if (!is) found.push(`${path} leads to ${address}`);
    }
  }

  for (const [path, html] of pages) for (const fault of senseless(path, html)) found.push(`${path} ${fault}`); // prettier-ignore
  for (const [path, html] of pages) found.push(...withoutTip(path, html, data));
  // What someone reports about a site behind a password must not end up where everyone reads it.
  if (releaseOf(documents).audience === "protected")
    for (const [path, html] of pages)
      for (const url of [reportUrl, guideUrl])
        if (html.includes(url.replaceAll("&", "&amp;"))) found.push(`${path} leads to ${url}, which is public`); // prettier-ignore
  found.push(...drops(await all<ItemDocument>(documents, "items"), await all<CreatureDocument>(documents, "creatures"))); // prettier-ignore
  found.push(...mixedDesigns(pages));
  found.push(...(await oneWay(files, async (path) => pages.get(path)!, documents)));
  const [creatures] = (data.get("creatures.html") as Partial<CastData>[]).filter((node) => node?.shelves); // prettier-ignore
  found.push(...pairs(pages, creatures as CastData));
  // The full game gets this list with its next export.
  if (releaseOf(documents).game === "demo") {
    const things = JSON.parse(await readFile(join(documents, "things.json"), "utf8")) as Thing[];
    found.push(...untold(things, world, insides, pages));
  }
  return [...new Set(found)];
}

if (import.meta.main) {
  const [documents, build = join(site, "build")] = process.argv.slice(2);
  if (!documents) throw new Error("usage: compare <documents> [build]");
  const found = await compare(build, documents);
  if (found.length > 0) {
    console.error(found.slice(0, 60).join("\n"));
    console.error(`${found.length} faults that a reader would meet`);
    process.exit(1);
  }
  console.warn("Every address leads somewhere, and no page contradicts itself or another one.");
}
