import { creatureList } from "#lib/full/castlists.server.ts";
import { creatureRow } from "#lib/full/creatures.server.ts";
import { creatures } from "#lib/full/documents.server.ts";

export const load = () => ({ ...creatureList(), rows: [...creatures.values()].map(creatureRow) });
