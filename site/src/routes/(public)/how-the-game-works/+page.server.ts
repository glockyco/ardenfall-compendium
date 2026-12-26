import { rulesPage } from "#lib/full/rules.server.ts";

export const load = () => ({
  ...rulesPage(),
  credit: "The pictures are screenshots from the Demo.",
});
