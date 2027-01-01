import type { GalleryDocument } from "./document.ts";

/** A picture that someone chose for the gallery, as `gallery.json` lists it in the order of the page. */
export type ChosenPicture = Omit<GalleryDocument, "camera" | "middle" | "isOpening"> &
  Partial<Pick<GalleryDocument, "camera" | "middle" | "isOpening">>;

/** The gallery, and which of its pictures show something that has no page any more. */
export function publishGallery(
  chosen: readonly ChosenPicture[],
  /** Everything that has a page, such as `people/mirk`. */
  pages: ReadonlySet<string>,
): { documents: GalleryDocument[]; problems: string[] } {
  const problems = chosen.flatMap(({ address, region, shows }) =>
    [`places/${region}`, ...shows]
      .filter((page) => !pages.has(page))
      .map((page) => `gallery.json: ${address} names ${page}, which has no page`),
  );
  const documents = chosen.map((one) => ({
    ...one,
    camera: one.camera ?? null,
    middle: one.middle ?? 0.5,
    isOpening: one.isOpening ?? false,
  }));
  const opening = documents.filter(({ isOpening }) => isOpening).length;
  if (opening !== 1)
    problems.push(`gallery.json: ${opening} pictures open the page, and it has room for one`);
  return { documents, problems };
}
