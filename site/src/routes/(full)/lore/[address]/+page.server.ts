import { loreAt, questions } from "#lib/full/lore.server.ts";

export const prerender = questions.size > 0;
export const entries = () => [...questions.keys()].map((address) => ({ address }));

export const load = ({ params: { address } }: { params: { address: string } }) => loreAt(address);
