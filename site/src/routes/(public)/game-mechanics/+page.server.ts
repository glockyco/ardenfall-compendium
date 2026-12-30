import { rulesPage } from "#lib/full/rulespage.server.ts";
import { picture } from "#lib/pictures.ts";

export const load = () => {
  const { effects: _, ...page } = rulesPage;
  return { ...page, scene: { ...picture("rules"), width: 1920, height: 1080 } };
};
