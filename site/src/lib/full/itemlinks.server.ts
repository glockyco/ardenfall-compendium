import type { ItemDocument, Link, Version } from "../../../../pipeline/src/publish/document.ts";
import { itemAt } from "./documents.server.ts";
import { idOf } from "./sources.ts";

/** The page of an item, opened at one of its versions. */
export const versionUrl = (
  { address, versions }: Pick<ItemDocument, "address" | "versions">,
  version: Pick<Version, "label" | "name">,
) => `/items/${address}${versions.length > 1 ? `#${idOf(version)}` : ""}`;

/** The page of a named item. The name of one version opens the page at it. */
export function itemUrl({ name, address }: { name: string; address: string }): string;
export function itemUrl(link: Link): string | undefined;
export function itemUrl({ name, address }: Link): string | undefined {
  if (address === null) return undefined;
  const item = itemAt(address);
  const [version, ...others] =
    name === item.name ? [] : item.versions.filter((each) => each.name === name);
  return version && others.length === 0 ? versionUrl(item, version) : `/items/${address}`;
}
