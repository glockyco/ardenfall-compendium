// Serves a finished site on this computer with the headers, redirects and the 404 page that it has on Cloudflare.
//
//   node scripts/serve.ts --port <port> [--config <wrangler.toml>] [--assets <folder>] [--password <password>]
//
// This is what `wrangler dev` runs too, but that command always watches the folder. It then holds each file open, and
// macOS starts no further process for a program with more than 10,240 open files, which the site has passed.
import { parseArgs } from "node:util";
import { unstable_startWorker as startWorker } from "wrangler";

const { port, config, assets, password } = parseArgs({
  options: {
    port: { type: "string" },
    config: { type: "string", default: "wrangler.toml" },
    assets: { type: "string" },
    password: { type: "string" },
  },
}).values;
if (!port) throw new Error("serve needs a --port");

const worker = await startWorker({
  config,
  ...(assets ? { assets } : {}),
  ...(password ? { bindings: { PASSWORD: { type: "plain_text", value: password } } } : {}),
  dev: {
    watch: false,
    remote: false,
    inspector: false,
    server: { hostname: "127.0.0.1", port: Number(port) },
  },
});
await worker.ready;
console.warn(`The site is at ${(await worker.url).origin}`);

for (const signal of ["SIGINT", "SIGTERM"] as const)
  process.once(signal, () => void worker.dispose().finally(() => process.exit()));
