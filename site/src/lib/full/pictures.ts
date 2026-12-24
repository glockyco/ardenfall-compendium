import type { ItemDocument, Version } from "../../../../pipeline/src/publish/document.ts";

type Icon = NonNullable<ItemDocument["icon"]>;

/** The address of an icon in the colour that the game gives it. */
export const iconUrl = ({ sha256, tint }: Icon) =>
  `/pictures/${sha256.slice(0, 20)}-${(tint ?? "#ffffffff").slice(1)}.webp`;

/** The address of the picture in a book, in its own colours. */
export const bookPictureUrl = (sha256: string) => `/pictures/${sha256.slice(0, 20)}.webp`;

/** The colour of an icon for its page. The game stores it with an alpha value at the end. */
export const tintOf = (icon: Icon | null) => (icon?.tint ?? "#dfbfb0ff").slice(0, 7);

/** Each picture that a document shows, as its address and the hash of its source. */
export function* picturesOf(document: ItemDocument): Generator<[url: string, sha256: string]> {
  const icons = [document.icon, ...document.versions.map((version: Version) => version.icon)];
  for (const icon of icons) if (icon) yield [iconUrl(icon), icon.sha256];
  for (const { facts } of document.versions) {
    const sha256 = facts.book?.pictureSha256;
    if (sha256) yield [bookPictureUrl(sha256), sha256];
  }
}
