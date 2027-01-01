import { previewOf } from "#lib/full/previews.server.ts";
import preview from "#lib/assets/preview.jpg";
import { MOST } from "#lib/guess.ts";
import { guessName, guessPath, origin, siteName } from "#lib/site.ts";

export const prerender = true;
// The address is only ever in a message, so the build can't find these pages by itself.
export const entries = () =>
  Array.from({ length: MOST + 1 }, (_, points) => ({ points: `${points}` }));

/**
 * What a chat app reads, and nothing else. It names neither a canonical address nor `og:url`, because some apps would
 * link to that one, and the round would be lost. `replace` keeps the page out of the way back in the browser.
 */
export function GET({ params: { points } }: { params: { points: string } }) {
  // Nobody can beat a full score.
  const question = Number(points) === MOST ? "Can you do it too?" : "Can you beat it?";
  const title = `Your friend got ${points} of ${MOST} points. ${question}`;
  const text = "Guess where the same five pictures of Ardenfall were taken.";
  const page = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${title}</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<meta name="description" content="${text}">
<meta name="theme-color" content="#18070a">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${siteName}">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${text}">
<meta property="og:image" content="${origin}${previewOf(guessPath)?.src ?? preview}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${guessName}">
<meta name="twitter:card" content="summary_large_image">
<script>
const round = new URLSearchParams(location.search).get("round");
location.replace("${guessPath}" + (round ? "?" + new URLSearchParams({ round, points: "${points}" }) : ""));
</script>
<style>body { margin: 2rem; background: #220c10; color: #fff1dd; font: 1.25rem sans-serif } a { color: inherit }</style>
</head>
<body><a href="${guessPath}">${guessName}</a></body>
</html>
`;
  return new Response(page, { headers: { "Content-Type": "text/html" } });
}
