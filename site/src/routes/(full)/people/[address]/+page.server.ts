import { notable } from "#lib/full/cast.server.ts";
import { names } from "#lib/full/documents.server.ts";
import { personAt } from "#lib/full/people.server.ts";

export const entries = () => [...notable.keys()].map((address) => ({ address }));

export const load = ({ params: { address } }: { params: { address: string } }) => ({
  ...personAt(address),
  names,
  credit: "Pictures, icons and map are from the game.",
});
