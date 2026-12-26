import { rulesPage } from "#lib/full/rules.server.ts";

export const load = () => ({
  ...rulesPage(),
});
