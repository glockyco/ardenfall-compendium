import { menuParts } from "#lib/full/menu.server.ts";
import { previewOf } from "#lib/full/previews.server.ts";

const menu = menuParts();
export const load = ({ url }: { url: URL }) => ({ menu, preview: previewOf(url.pathname) });
