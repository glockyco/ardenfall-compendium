import { loreAt, questions } from "#lib/full/lore.server.ts";

export const entries = () => [...questions.keys()].map((address) => ({ address }));

export const load = ({ params: { address } }: { params: { address: string } }) => loreAt(address);
