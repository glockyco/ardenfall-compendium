// Lists what a build shows of the documents for the full compendium. The public build must show
// nothing of them.
//
//   bun run --cwd site leaks <documents> [build]
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import type { ItemDocument, PlacesDocument } from "../../pipeline/src/publish/document.ts";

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

export async function leaks(build: string, documents: string): Promise<string[]> {
  const folder = join(documents, "items");
  const items = await Promise.all(
    (await readdir(folder)).map(
      async (file) => JSON.parse(await readFile(join(folder, file), "utf8")) as ItemDocument,
    ),
  );
  const places = JSON.parse(
    await readFile(join(documents, "places.json"), "utf8"),
  ) as PlacesDocument;

  const names = new Set(
    [
      ...items.flatMap(({ name, versions }) => [name, ...versions.map((version) => version.name)]),
      ...[...places.outdoors, ...places.interiors].map(({ name }) => name),
      // One word, such as "Water", stands in any text.
    ].filter((name) => name.includes(" ")),
  );
  // The guide to the Demo names some of the same things. Its text is public.
  const written = (await textsIn(join(site, "src"), [".ts", ".svelte"]))
    .filter(({ path }) => path.startsWith("/lib/guide") || path.startsWith("/routes/(public)"))
    .map(({ text }) => text)
    .join("\n");
  for (const name of names) if (written.includes(name)) names.delete(name);

  const pictures = new Set(
    items.flatMap((item) =>
      [
        item.icon?.sha256,
        ...item.versions.flatMap(({ icon, facts }) => [icon?.sha256, facts.book?.pictureSha256]),
      ].flatMap((sha256) => (sha256 ? [sha256.slice(0, 20)] : [])),
    ),
  );
  const found: string[] = [];
  const paths = (await readdir(build, { recursive: true })).map((path) => `/${path}`);
  for (const path of paths) {
    if (/^\/(items|pictures)(\/|\.|$)/.test(path)) found.push(`${path} is a page or picture`);
    for (const picture of pictures) if (path.includes(picture)) found.push(`${path} is a picture`);
  }
  for (const { path, text } of await textsIn(build, [".html", ".js", ".json", ".css", ".xml"])) {
    for (const name of names) if (text.includes(name)) found.push(`${path} names ${name}`);
    for (const { address } of items)
      if (text.includes(`/items/${address}`)) found.push(`${path} links to ${address}`);
  }
  return found;
}

if (import.meta.main) {
  const [documents, build = join(site, "build")] = process.argv.slice(2);
  if (!documents) throw new Error("usage: leaks <documents> [build]");
  const found = await leaks(build, documents);
  if (found.length > 0) {
    console.error(found.slice(0, 40).join("\n"));
    console.error(`${found.length} traces of the documents`);
    process.exit(1);
  }
  console.warn("The build shows nothing of the documents.");
}
