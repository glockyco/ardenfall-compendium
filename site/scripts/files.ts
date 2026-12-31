import { readdir } from "node:fs/promises";
import { join } from "node:path";

/** An address that no site has. It answers with the 404 page. */
export const missing = "/an-address-without-a-page";

/** The address at which Cloudflare serves a file of a build. */
export const addressOf = (file: string) =>
  file === "/404.html" ? missing : file.replace(/\/index\.html$/, "/").replace(/\.html$/, "");

/** Every file that Cloudflare serves from a build, such as `/map.html`. */
export async function filesOf(build: string): Promise<string[]> {
  return (await readdir(build, { recursive: true, withFileTypes: true }))
    .filter((entry) => entry.isFile() && entry.name !== "_headers")
    .map((entry) => join(entry.parentPath, entry.name).slice(build.length));
}

/** What a check finds wrong with the files. It returns an empty text for a file that is right. */
export async function problemsOf(
  files: readonly string[],
  check: (file: string) => Promise<string>,
): Promise<string[]> {
  const wrong: string[] = [];
  // A few at a time, because the site has more files than one computer can ask for at once.
  const waiting = [...files];
  const ask = async () => {
    for (let file = waiting.pop(); file; file = waiting.pop())
      wrong.push(
        await check(file).catch((error: unknown) => `${file} can't be read: ${String(error)}`),
      );
  };
  await Promise.all(Array.from({ length: 24 }, ask));
  return wrong.filter(Boolean);
}
