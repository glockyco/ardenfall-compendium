import { placeDocuments } from "#lib/full/documents.server.ts";
import { partsOf, placeAt, titleOf } from "#lib/full/places.server.ts";

/** Everything in a place, one step away from its page. */
export const csr = false;
export const entries = () =>
  [...placeDocuments.values()]
    .filter((place) => partsOf(place).length > 0)
    .map(({ address }) => ({ address }));

export function load({ params: { address } }: { params: { address: string } }) {
  const place = placeAt(address);
  // The rows show marks instead of pictures.
  const parts = partsOf(place).map((part) => ({
    ...part,
    rows: part.rows.map(({ picture: _, ...row }) => row),
  }));
  return { address, name: titleOf(place), parts };
}
