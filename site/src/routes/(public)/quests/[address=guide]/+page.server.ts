import { linkedGuide } from "#lib/guide/names.server.ts";

// The addresses that the guide links to stay on the server, because only the site of the Demo has all of them.
export const load = () => ({ guide: linkedGuide });
