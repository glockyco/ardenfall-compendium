import { galleryAddresses, galleryPage } from "#lib/full/gallery.server.ts";

// Without pictures for it there is no such page.
export const prerender = galleryAddresses.length > 0;
export const load = galleryPage;
