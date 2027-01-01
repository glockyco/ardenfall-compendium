import { readdir } from "node:fs/promises";
import { join, resolve } from "node:path";

/** An address that no site has. It answers with the 404 page. */
export const missing = "/an-address-without-a-page";

/** The address at which Cloudflare serves a file of a build. */
export const addressOf = (file: string) =>
  file === "/404.html" ? missing : file.replace(/\/index\.html$/, "/").replace(/\.html$/, "");

/** Every file that Cloudflare serves from a build, such as `/map.html`. */
export async function filesOf(build: string): Promise<string[]> {
  return (
    (await readdir(build, { recursive: true, withFileTypes: true }))
      // Cloudflare reads these and answers with none of them.
      .filter((entry) => entry.isFile() && !/^_(?:headers|redirects)$/.test(entry.name))
      .map((entry) => join(entry.parentPath, entry.name).slice(build.length))
  );
}

export const hashOf = (bytes: Uint8Array | string) =>
  new Bun.CryptoHasher("sha256").update(bytes).digest("hex");

/** The checksum of every file that Cloudflare serves from a build. */
export async function hashesOf(build: string): Promise<Record<string, string>> {
  const hashes: Record<string, string> = {};
  for (const file of await filesOf(build))
    hashes[file] = hashOf(await Bun.file(build + file).bytes());
  return hashes;
}

/** The files with which a check finds something wrong, each with what it says. It returns an empty text for a right one. */
export async function problemsOf(
  files: readonly string[],
  check: (file: string) => Promise<string>,
): Promise<Map<string, string>> {
  const wrong = new Map<string, string>();
  // A few at a time, because the site has more files than one computer can ask for at once.
  const left = files.values();
  const ask = async () => {
    for (const file of left) {
      const problem = await check(file).catch((error: unknown) => `${file} can't be read: ${String(error)}`); // prettier-ignore
      if (problem) wrong.set(file, problem);
    }
  };
  await Promise.all(Array.from({ length: 24 }, ask));
  return wrong;
}

// The workflow that publishes the site keeps these, so that `deploy` can compare the live site with what was uploaded.
if (import.meta.main) {
  const [build] = Bun.argv.slice(2);
  if (!build) throw new Error("usage: files <build>");
  process.stdout.write(JSON.stringify(await hashesOf(resolve(build))));
}
