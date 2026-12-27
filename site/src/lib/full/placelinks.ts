import { isDemo } from "#lib/build.ts";
import { islandsPath } from "#lib/guide/islands.ts";

/** The page of a place. In the Demo, something on a floating island has its part of the page about the islands. */
export function placePath({ name, address }: { name: string; address: string }): string {
  const side = /^Floating island (\w+) of /.exec(name)?.[1];
  return isDemo && side ? `${islandsPath}#${side}` : `/places/${address}`;
}
