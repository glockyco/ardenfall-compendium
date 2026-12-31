import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

/** What is wrong with `_redirects`, by which Cloudflare leads the addresses of an older site to the pages of this one. */
export async function strayRedirects(build: string): Promise<string[]> {
  const has = (address: string) => existsSync(join(build, `${address}.html`));
  const lines = (await readFile(join(build, "_redirects"), "utf8")).split("\n");
  return lines.flatMap((line) => {
    if (!line.startsWith("/")) return [];
    const [from = "", to = "", status = ""] = line.split(/\s+/);
    return [
      ...(has(from) ? [`_redirects leads away from ${from}, which has a page`] : []),
      ...(has(to) ? [] : [`_redirects leads ${from} to ${to}, which has no page`]),
      ...(status === "302" ? [] : [`_redirects leads ${from} away for good, and a browser would keep that`]), // prettier-ignore
    ];
  });
}
