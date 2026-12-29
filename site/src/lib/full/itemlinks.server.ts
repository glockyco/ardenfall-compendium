import type { ItemDocument, Link, Version } from "../../../../pipeline/src/publish/document.ts";
import { itemAt } from "./documents.server.ts";
import { easiestVersion, idOf } from "./sources.ts";

/** The page of an item, opened at one of its versions. */
export const versionUrl = (
  { address, versions }: Pick<ItemDocument, "address" | "versions">,
  version: Pick<Version, "label" | "name">,
) => `/items/${address}${versions.length > 1 ? `#${idOf(version)}` : ""}`;

/** The same for a row about one version. The page begins with the easiest one by itself, so it opens at its top for that. */
export const rowUrl = (item: ItemDocument, version: Version) =>
  version === easiestVersion(item) ? `/items/${item.address}` : versionUrl(item, version);

/** The page of a named item. The name of one version opens the page at it. */
export function itemUrl({ name, address }: { name: string; address: string }): string;
export function itemUrl(link: Link): string | undefined;
export function itemUrl({ name, address }: Link): string | undefined {
  if (address === null) return undefined;
  const item = itemAt(address);
  const [version, ...others] = item.versions.filter((each) => each.name === name);
  // The page itself can open at a surer version than the one with its name.
  const isNamed = name !== item.name || (easiestVersion(item) ?? item.versions[0]) !== version;
  return version && others.length === 0 && isNamed
    ? versionUrl(item, version)
    : `/items/${address}`;
}
