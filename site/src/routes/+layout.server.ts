import { menuParts } from "#lib/full/menu.server.ts";

const menu = menuParts();
export const load = () => ({ menu });
