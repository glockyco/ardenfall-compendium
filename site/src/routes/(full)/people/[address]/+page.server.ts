import { people } from "#lib/full/documents.server.ts";
import { names } from "#lib/full/documents.server.ts";
import { personAt } from "#lib/full/people.server.ts";
import { talkAt } from "#lib/full/talk.server.ts";

export const entries = () => [...people.keys()].map((address) => ({ address }));

export const load = ({ params: { address } }: { params: { address: string } }) => ({
  ...personAt(address),
  names,
  talk: talkAt(address),
});
