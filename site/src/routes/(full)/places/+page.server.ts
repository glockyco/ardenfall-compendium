import { closedRows } from "#lib/full/closedplaces.server.ts";
import { placeShelves } from "#lib/full/placelist.server.ts";

export const load = () => ({ shelves: placeShelves(), closed: closedRows() });
