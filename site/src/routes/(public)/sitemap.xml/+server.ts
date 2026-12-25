import { indexed } from "#lib/full/indexed.server.ts";
import { origin } from "#lib/site.ts";

export const prerender = true;

export const GET = () => {
  const urls = indexed.map((path) => `<url><loc>${origin}${path}</loc></url>`).join("");
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`,
    { headers: { "Content-Type": "application/xml" } },
  );
};
