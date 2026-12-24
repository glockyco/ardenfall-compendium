// Compares a finished site with the documents that it was allowed to show. Every page, name, number, picture
// and spot has to come from one of them, and every part has to be there. It reads the files that a visitor
// gets, so it also finds what the code of the site got wrong.
//
// Each run also plants an invented item in a copy of every kind of file and fails when it isn't found there.
//
//   bun run --cwd site compare <documents or "none"> [build]
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { isDeepStrictEqual } from "node:util";
import type {
  ItemDocument,
  PlaceDocument,
  PlacesDocument,
} from "../../pipeline/src/publish/document.ts";
import type { WorldMap } from "../../pipeline/src/map/world.ts";
import { kinds } from "../src/lib/full/kinds.ts";
import type { MarkRow } from "../src/lib/full/marks.ts";
import { picturesOf } from "../src/lib/full/pictures.ts";
import type { SearchIndex } from "../src/lib/full/search.ts";
import { odds } from "../src/lib/full/sources.ts";
import { origin, pages } from "../src/lib/site.ts";

const site = join(import.meta.dirname, "..");
const read = async (path: string) => JSON.parse(await readFile(path, "utf8")) as unknown;
const hash = (data: Uint8Array) => createHash("sha256").update(data).digest("hex");

async function under(folder: string) {
  const files = await readdir(folder, { recursive: true, withFileTypes: true });
  return files
    .filter((file) => file.isFile())
    .map((file) => join(file.parentPath, file.name).slice(folder.length + 1));
}

const wordsIn = (text: string) =>
  (text.match(/\p{L}[\p{L}\p{M}'\u2019]*/gu) ?? []).map((word) => word.toLowerCase());
const numbersIn = (text: string) =>
  (text.match(/\d[\d,]*(?:\.\d+)?/g) ?? []).map((number) => number.replaceAll(",", ""));

/** The words, numbers and spots that a part of the site may show. */
class Known {
  readonly texts = new Set<string>();
  readonly words = new Set<string>();
  readonly numbers = new Set<string>();
  readonly spots = new Set<string>();

  text(text: string) {
    this.texts.add(text);
    for (const word of wordsIn(text)) this.words.add(word);
    for (const number of numbersIn(text)) this.numbers.add(number);
  }
  /** Everything in a document, with the few numbers that the site works out from it. */
  document(value: unknown): this {
    if (typeof value === "string") this.text(value);
    else if (typeof value === "number") this.number(value);
    else if (Array.isArray(value)) {
      this.number(value.length);
      for (const each of value) this.document(each);
    } else if (value && typeof value === "object") {
      const { map, x, z, count, amount } = value as Record<string, unknown>;
      if (typeof map === "string") this.spots.add(`${x as number},${z as number}`);
      if (typeof count === "number" && amount && typeof amount === "object")
        for (const each of Object.values(amount)) this.number(count * (each as number));
      for (const each of Object.values(value)) this.document(each);
    }
    return this;
  }
  number(value: number) {
    this.numbers.add(`${Math.abs(value)}`);
    // A share stands on the site as "44%" or "1 in 26".
    if (value > 0 && value < 1)
      for (const number of numbersIn(odds(value))) this.numbers.add(number);
  }
  /** What a text shows that isn't known here. */
  strange(text: string, more: readonly Known[] = []): string[] {
    const all = [this, ...more];
    return [
      ...wordsIn(text).filter((word) => !all.some(({ words }) => words.has(word))),
      ...numbersIn(text).filter((number) => !all.some(({ numbers }) => numbers.has(number))),
    ];
  }
}

/** What a visitor can read in a page, also in the attributes that a screen reader says. */
function shownIn(html: string): string {
  const entity: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'" };
  const said = [...html.matchAll(/\s(?:alt|title|aria-label|content|placeholder)="([^"]*)"/g)]
    .map(([, text]) => text!)
    .filter((text) => !/^(?:https?:|width=|#)|^\d+$/.test(text));
  const body = html
    .replace(/<(script|style)\b[\s\S]*?<\/\1>/g, " ")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<\/?(?:b|i|em|strong)\b[^>]*>/g, "")
    .replace(/<[^>]*>/g, " ");
  return [body, ...said].join(" ").replace(/&(amp|lt|gt|quot|#39);/g, (_, name) => entity[name]!);
}

/** SvelteKit writes data as a flat list, in which a number points to another entry. */
function* spotsIn(data: unknown): Generator<string> {
  for (const node of (data as { nodes: ({ data?: unknown[] } | null)[] }).nodes) {
    const flat = node?.data ?? [];
    for (const value of flat) {
      if (!value || typeof value !== "object" || Array.isArray(value)) continue;
      const { map, x, z } = value as Record<string, number>;
      if (map !== undefined && x !== undefined && z !== undefined && typeof flat[map] === "string")
        yield `${flat[x] as number},${flat[z] as number}`;
    }
  }
}

type Look = (path: string, data: Uint8Array) => string[];
interface Expected {
  /** What is wrong with one file, whoever wrote it. */
  look: Look;
  /** The files that have to be there. */
  parts: string[];
}

export async function expectedOf(documents: string | "none"): Promise<Expected> {
  const own = new Known();
  const guide = new Known();
  for (const path of await under(join(site, "src"))) {
    if (!/\.(?:ts|svelte)$/.test(path)) continue;
    const isFull = /^(?:lib\/full|routes\/\(full\))\//.test(path);
    if (isFull && documents === "none") continue;
    const text = await readFile(join(site, "src", path), "utf8");
    for (const word of wordsIn(text)) own.words.add(word);
    if (/^(?:lib\/guide|lib\/site\.ts|routes\/\(public\))/.test(path)) guide.text(text);
  }
  const assets = new Set<string>();
  for (const folder of ["src/lib/assets", "src/lib/fonts"])
    for (const path of await under(join(site, folder)))
      assets.add(hash(await readFile(join(site, folder, path))));

  const items = new Map<string, ItemDocument>();
  const all = new Known();
  const each = new Map<string, Known>();
  const places = { index: { outdoors: [], interiors: [] } as PlacesDocument };
  const tiles = new Map<string, string>();
  if (documents !== "none") {
    for (const file of await readdir(join(documents, "items"))) {
      const document = (await read(join(documents, "items", file))) as ItemDocument;
      items.set(document.address, document);
      each.set(document.address, new Known().document(document));
      all.document(document);
    }
    for (const file of await readdir(join(documents, "places")))
      all.document((await read(join(documents, "places", file))) as PlaceDocument);
    places.index = (await read(join(documents, "places.json"))) as PlacesDocument;
    all.document(places.index);
    const { tiles: names } = (await read(join(documents, "map.json"))) as WorldMap;
    for (const tile of names)
      tiles.set(`tiles/${tile}.webp`, hash(await readFile(join(documents, "map", `${tile}.webp`))));
  }
  const names = new Set(
    [...items.values()].flatMap(({ name, addition, alsoCalled, versions }) => [
      name,
      `${name} (${addition})`,
      ...alsoCalled,
      ...versions.map((version) => version.name),
    ]),
  );
  for (const { name } of [...places.index.outdoors, ...places.index.interiors]) names.add(name);
  const pictures = new Set(
    [...items.values()].flatMap((item) => [...picturesOf(item)].map(([url]) => url.slice(1))),
  );
  const isItem = (address: string) => items.has(address);
  const placeNames = new Set(
    [...places.index.outdoors, ...places.index.interiors].map(({ address }) => address),
  );
  const hasMap = tiles.size > 0;
  const ground = [...tiles.keys()].map((path) => path.slice(6, -5)).toSorted();

  /** The parts of the site that hold no data and need no document. */
  const plain =
    /^(?:_headers|_app\/version\.json|_app\/immutable\/.*\.(?:js|css|map)|favicon\.ico|(?:apple-touch-icon|icon-\d+)\.png|manifest\.webmanifest|robots\.txt)$/;

  function pageAt(path: string): { known: Known[] } | undefined {
    if (/^(?:404|index|quests\/[a-z-]+)(?:\.html|\/__data\.json)$/.test(path))
      return { known: [guide] };
    if (path === "items.html" || path === "items/__data.json")
      return items.size > 0 ? { known: [all, counts] } : undefined;
    if (/^map(?:\.html|\/__data\.json)$/.test(path))
      return hasMap ? { known: [all, counts] } : undefined;
    const kind = /^items\/kinds\/([a-z]+)(?:\.html|\/__data\.json)$/.exec(path)?.[1];
    if (kind)
      return kinds.some(({ id }) => id === kind) && items.size > 0
        ? { known: [all, counts] }
        : undefined;
    const address = /^items\/([a-z0-9-]+)(?:\/all)?(?:\.html|\/__data\.json)$/.exec(path)?.[1];
    return address && isItem(address) ? { known: [each.get(address)!, tally(address)] } : undefined;
  }
  /** How many items, versions and sources there are, which the site says in several places. */
  const counts = new Known();
  for (let count = 0; count <= items.size; count++) counts.numbers.add(`${count}`);
  function tally(address: string): Known {
    const known = new Known();
    // The rows of a table and the numbers of its pins count up to the number of sources.
    const most = Math.max(...items.get(address)!.versions.map(({ sources }) => sources.length));
    for (let count = 0; count <= most; count++) known.numbers.add(`${count}`);
    return known;
  }

  function links(text: string): string[] {
    const found: string[] = [];
    for (const [, address] of text.matchAll(/\/items\/(?!kinds\b)([a-z0-9-]+)/g))
      if (!isItem(address!)) found.push(`leads to /items/${address}`);
    for (const [, address] of text.matchAll(/\/map\?item=([a-z0-9-]+)/g))
      if (!isItem(address!)) found.push(`leads to the map of ${address}`);
    for (const [, address] of text.matchAll(/\/map\?mark=(?:places|interiors)\/([a-z0-9-]+)/g))
      if (!placeNames.has(address!)) found.push(`leads to the place ${address}`);
    for (const [, picture] of text.matchAll(/\/(pictures\/[\w-]+\.webp)/g))
      if (!pictures.has(picture!)) found.push(`shows /${picture}`);
    for (const [, tile] of text.matchAll(/\/(tiles\/[-\d/]+\.webp)/g))
      if (!tiles.has(tile!)) found.push(`shows /${tile}`);
    return found;
  }

  const look: Look = (path, data) => {
    if (path.startsWith("pictures/"))
      return pictures.has(path) ? [] : ["is a picture of nothing here"];
    if (path.startsWith("tiles/"))
      return tiles.get(path) === hash(data) ? [] : ["isn't the tile of the documents"];
    if (/^_app\/immutable\/assets\/.*\.(?:webp|avif|jpg|png|svg|woff2)$/.test(path))
      return assets.has(hash(data)) ? [] : ["is a file that src/lib doesn't hold"];
    const text = new TextDecoder().decode(data);
    if (plain.test(path)) return links(text);
    if (path === "sitemap.xml")
      return [...text.matchAll(/<loc>([^<]*)<\/loc>/g)].flatMap(([, url]) =>
        (pages as readonly string[]).some((page) => `${origin}${page}` === url)
          ? []
          : [`lists ${url}`],
      );

    const strange = (known: Known[], ...shown: string[]) =>
      own.strange(shown.join(" | "), known).map((word) => `says ${word}`);
    if (path === "search.json" && items.size > 0) {
      const { kinds: types, icons, entries } = JSON.parse(text) as SearchIndex;
      return [
        ...links([...icons, ...entries.map(([url]) => url ?? "")].join(" ")),
        ...strange([all], ...types, ...entries.map(([, , , , place]) => place)),
        ...entries
          .flatMap(([, name, , , , others]) => [name, ...others.map(([other]) => other)])
          .filter((name) => !names.has(name))
          .map((name) => `finds ${name}`),
        ...[...items.keys()]
          .filter((address) => !entries.some(([url]) => url === `/items/${address}`))
          .map((address) => `doesn't find ${address}`),
      ];
    }
    if (path === "map/map.json" && hasMap)
      return isDeepStrictEqual((JSON.parse(text) as WorldMap).tiles.toSorted(), ground)
        ? []
        : ["differs from the document"];
    if (path === "map/names.json" && hasMap)
      return (JSON.parse(text) as string[])
        .filter((name) => !names.has(name))
        .map((name) => `names ${name}`);
    const way = /^map\/items\/([a-z0-9-]+)\.json$/.exec(path)?.[1];
    if (way && isItem(way)) {
      const { name, rows } = JSON.parse(text) as { name: string; rows: MarkRow[] };
      const known = [each.get(way)!, tally(way)];
      return [
        ...strange(known, name),
        ...rows.flatMap((row) => [
          ...strange(known, row.name, row.where, ...row.lines, row.unconfirmed ?? ""),
          ...row.spots
            .filter((spot) => !each.get(way)!.spots.has(spot.join(",")))
            .map((spot) => `marks the spot ${spot.join(", ")}`),
        ]),
      ];
    }
    if (path === "map/marks.json" && hasMap)
      return (JSON.parse(text) as MarkRow[]).flatMap((row) => [
        ...links(row.href ?? ""),
        ...strange([all, counts], row.where, ...row.lines, row.unconfirmed ?? ""),
        ...(all.texts.has(row.name) || all.texts.has(row.name.replace(/ \([^)]*\)$/, ""))
          ? []
          : [`marks ${row.name}`]),
        ...row.spots
          .filter((spot) => !all.spots.has(spot.join(",")))
          .map((spot) => `marks the spot ${spot.join(", ")}`),
      ]);
    const address = /^items\/([a-z0-9-]+)\/sources\.json$/.exec(path)?.[1];
    if (address && isItem(address)) {
      const sources = items.get(address)!.versions.map((version) => version.sources);
      return isDeepStrictEqual(JSON.parse(text), sources) ? [] : ["differs from the document"];
    }

    const page = pageAt(path);
    if (!page) return ["is no part of the site"];
    if (path.endsWith(".json"))
      return [
        ...links(text),
        ...[...spotsIn(JSON.parse(text))]
          .filter((spot) => !all.spots.has(spot))
          .map((spot) => `holds the spot ${spot}`),
      ];
    const preview = /property="og:image" content="([^"]*)"/.exec(text)?.[1];
    return [
      ...links(text),
      ...strange(page.known, shownIn(text)),
      ...(preview &&
      !/^https:\/\/[^/]+\/_app\/immutable\/assets\/preview\.[\w-]+\.jpg$/.test(preview)
        ? [`has the preview picture ${preview}`]
        : []),
    ];
  };

  const parts = ["index.html", "404.html", "sitemap.xml", "robots.txt", "_headers"];
  parts.push(...pages.filter((page) => page !== "/").map((page) => `${page.slice(1)}.html`));
  if (items.size > 0) {
    parts.push("items.html", "search.json", ...pictures);
    for (const address of items.keys()) parts.push(`items/${address}.html`);
    for (const { id } of kinds) parts.push(`items/kinds/${id}.html`);
  }
  if (hasMap) {
    parts.push("map.html", "map/marks.json", "map/names.json", "map/map.json", ...tiles.keys());
    for (const address of items.keys()) parts.push(`map/items/${address}.json`);
  }
  return { look, parts };
}

const planted = {
  name: "Vorpelglim Quastersnood",
  address: "vorpelglim-quastersnood",
  picture: "pictures/feedfacefeedfacefeed-ffffffff.webp",
  spot: [31415.5, -27182.5] as [number, number],
  number: "987654",
};

/** Files with an invented item, one for each way in which it could get into the site. */
async function plants(files: ReadonlySet<string>, load: (path: string) => Promise<Uint8Array>) {
  const made: [surface: string, path: string, data: Uint8Array][] = [];
  const add = (surface: string, path: string, text: string) =>
    made.push([surface, path, new TextEncoder().encode(text)]);
  const page = async (surface: string, path: string, html: string) => {
    const text = new TextDecoder().decode(await load(path));
    if (!text.includes("</main>")) throw new Error(`${path} has no end to plant something before`);
    add(surface, path, text.replace("</main>", `${html}</main>`));
  };
  const first = (pattern: RegExp) => [...files].filter((path) => pattern.test(path)).sort()[0];

  add("a page", `items/${planted.address}.html`, "<main></main>");
  add("a picture", planted.picture, "");
  add("a tile", "tiles/9/9/9.webp", "");
  add("a preview picture", "_app/immutable/assets/preview.feedface.jpg", planted.name);
  add(
    "the sitemap",
    "sitemap.xml",
    `<urlset><url><loc>${origin}/items/${planted.address}</loc></url></urlset>`,
  );
  await page("a name", "index.html", `<p>${planted.name}</p>`);
  await page("a link", "index.html", `<a href="/items/${planted.address}">more</a>`);
  await page("a number", "index.html", `<p>${planted.number}</p>`);
  const item = first(/^items\/(?!kinds)[^/]+\.html$/);
  if (!item) return made;

  await page("a name on an item page", item, `<p>${planted.name}</p>`);
  await page("a number on an item page", item, `<p>${planted.number}</p>`);
  await page("a list", first(/^items\/kinds\/.*\.html$/)!, `<td>${planted.name}</td>`);
  const parse = async (path: string) =>
    JSON.parse(new TextDecoder().decode(await load(path))) as unknown;
  const index = (await parse("search.json")) as SearchIndex;
  const entry: SearchIndex["entries"][number] = [null, planted.name, 0, -1, "", []];
  add(
    "the search",
    "search.json",
    JSON.stringify({ ...index, entries: [...index.entries, entry] }),
  );
  const rows = (await parse("map/marks.json")) as MarkRow[];
  const mark = { ...rows[0]!, name: planted.name };
  add("a mark", "map/marks.json", JSON.stringify([...rows, mark]));
  const moved = { ...rows[0]!, spots: [planted.spot] };
  add("a spot", "map/marks.json", JSON.stringify([...rows, moved]));
  const way = first(/^map\/items\/.*\.json$/)!;
  const ways = (await parse(way)) as { name: string; rows: MarkRow[] };
  const row = { kind: "finds", name: planted.name, where: "", lines: [], spots: [] };
  add("the ways to an item", way, JSON.stringify({ ...ways, rows: [...ways.rows, row] }));
  const sources = first(/^items\/[^/]+\/sources\.json$/);
  if (sources)
    add("a source", sources, JSON.stringify([...((await parse(sources)) as unknown[]), []]));
  const nodes = [{ type: "data", data: [{ map: 1, x: 2, z: 3 }, "world", ...planted.spot] }];
  add(
    "the data of a page",
    item.replace(".html", "/__data.json"),
    JSON.stringify({ type: "data", nodes }),
  );
  return made;
}

/** Everything in a build that no document explains, and everything that is missing. */
export async function compare(build: string, documents: string | "none"): Promise<string[]> {
  if (documents !== "none" && !existsSync(join(documents, "items")))
    throw new Error(`${documents} holds no folder "items"`);
  const { look, parts } = await expectedOf(documents);
  const files = new Set(await under(build));
  const load = (path: string) => readFile(join(build, path));
  const found = parts.filter((path) => !files.has(path)).map((path) => `${path} wasn't built`);
  for (const path of files)
    for (const fault of new Set(look(path, await load(path)))) found.push(`${path} ${fault}`);
  if (found.length > 0) return found;
  // A check that finds nothing has to show that it would have found something.
  for (const [surface, path, data] of await plants(files, load))
    if (look(path, data).length === 0) found.push(`An invented item in ${surface} wasn't noticed`);
  return found;
}

if (import.meta.main) {
  const [documents, build = join(site, "build")] = process.argv.slice(2);
  if (!documents) throw new Error('usage: compare <documents or "none"> [build]');
  const found = await compare(build, documents);
  if (found.length > 0) {
    console.error(found.slice(0, 60).join("\n"));
    console.error(`${found.length} differences from the documents`);
    process.exit(1);
  }
  console.warn("Everything on the site comes from the documents, and every part is there.");
}
