import { rulesPage } from "#lib/full/gamerules.server.ts";
import { picture } from "#lib/pictures.ts";

export const load = () => ({
  ...rulesPage,
  scene: { ...picture("rules"), width: 1920, height: 1080 },
});
