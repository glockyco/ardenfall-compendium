import { itemAt } from "#lib/full/documents.server.ts";
import { entries } from "../sources.json/+server.ts";

/** Every source on one page, for a reader without scripts. The item page opens the list in place. */
export { entries };
export const csr = false;

export const load = ({ params: { address } }: { params: { address: string } }) => {
  const { name, versions } = itemAt(address);
  return { address, name, versions: versions.map((v) => ({ name: v.name, label: v.label, sources: v.sources })) }; // prettier-ignore
};
