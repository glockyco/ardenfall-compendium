import { tipPages, tipsOf } from "#lib/full/tips.server.ts";

export const prerender = true;
// Only a script asks for these, so the build can't find them by itself.
export const entries = () => tipPages.map((page) => ({ page }));

export const GET = ({ params: { page } }: { params: { page: string } }) =>
  Response.json(tipsOf(page));
