import { galleryAddresses, pictureAt } from "#lib/full/gallery.server.ts";

export const prerender = galleryAddresses.length > 0;
export const entries = () => galleryAddresses.map((address) => ({ address }));

export const load = ({ params: { address } }: { params: { address: string } }) =>
  pictureAt(address);
