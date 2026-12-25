import { parseArgs } from "node:util";
import { removePlugins } from "./deploy";

const { plugins } = parseArgs({ options: { plugins: { type: "string" } } }).values;
if (plugins === undefined) throw new Error("--plugins is required");
const { left } = await removePlugins(plugins);
process.stdout.write(`${JSON.stringify({ status: "removed", left })}\n`);
