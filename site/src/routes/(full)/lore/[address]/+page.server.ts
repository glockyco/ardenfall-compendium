import { loreAt, questions, subjectAt, subjects } from "#lib/full/lore.server.ts";

export const entries = () => [...questions.keys(), ...subjects.keys()].map((address) => ({ address })); // prettier-ignore

export const load = ({ params: { address } }: { params: { address: string } }) =>
  subjects.has(address)
    ? { subject: subjectAt(address), question: null }
    : { subject: null, question: loreAt(address) };
