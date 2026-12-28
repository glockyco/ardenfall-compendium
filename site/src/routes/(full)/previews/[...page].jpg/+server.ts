import { isIndexed } from "#lib/build.ts";
import { indexed } from "#lib/full/indexed.server.ts";
import { drawPreview, previewOf } from "#lib/full/previews.server.ts";

/** Only a public site has previews, because nobody can share a page behind a password. */
export const prerender = isIndexed;
// No page shows these pictures, so the build can't find them by itself.
export const entries = () =>
  indexed.filter((path) => previewOf(path)).map((path) => ({ page: path.slice(1) }));

export const GET = async ({ params: { page } }: { params: { page: string } }) =>
  new Response(new Uint8Array(await drawPreview(`/${page}`)), {
    headers: { "Content-Type": "image/jpeg" },
  });
