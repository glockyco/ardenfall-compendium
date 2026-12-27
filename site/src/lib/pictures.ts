// The pictures that scripts/pictures.ts writes, by name and width.
const files = import.meta.glob<string>("./assets/*-*.avif", {
  eager: true,
  query: "?url",
  import: "default",
});

const widths = new Map<string, [width: number, url: string][]>();
for (const [path, url] of Object.entries(files)) {
  const [, name, width] = /([a-z0-9-]+)-(\d+)\.avif$/.exec(path) ?? [];
  if (name && width) widths.set(name, [...(widths.get(name) ?? []), [Number(width), url]]);
}

/** The `srcset` of a picture and its largest file, which stands in where a browser takes one. */
export function picture(name: string) {
  const all = widths.get(name)?.sort(([a], [b]) => a - b);
  const last = all?.at(-1);
  if (!all || !last) throw new Error(`there is no picture "${name}"`);
  return { src: last[1], srcset: all.map(([width, url]) => `${url} ${width}w`).join(", ") };
}

/** The picture of whoever makes the site. */
export { default as authorPicture } from "./assets/wow-much.webp?url";

const marks = import.meta.glob<string>("./assets/compendium-*.webp", {
  eager: true,
  query: "?url",
  import: "default",
});
/** The mark of another compendium, by its address. */
export const compendiumMark = (href: string) =>
  marks[`./assets/compendium-${new URL(href).hostname.split(".")[0]}.webp`];
